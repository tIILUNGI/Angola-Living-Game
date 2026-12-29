import { MAP_CONFIG } from './MapConfiguration';
import { mapToWorld, smoothAngle, worldToMap } from './MapProjection';
import { drawExpandedMap, drawMinimap, type MapLot, type MapPoi, type MapWorldData } from './MapRenderer';
import { formatMapNavigationInfo } from './MapInfo';
import type { NavPoint, NavigationStatus } from '../../navigation/NavigationTypes';
import {
  BUILDING_ACCESS_COLOR,
  BUILDING_ACCESS_LABEL,
  BUILDING_ACCESS_SHORT,
  type BuildingAccessEntry,
} from '../../buildings/access/BuildingAccessCatalog';

export interface MapCallbacks {
  /** `label` is the human-readable name of the chosen destination (POI, lot, access or map point). */
  readonly onDestinationSelected: (point: NavPoint, label: string) => void;
  readonly onCancelNavigation: () => void;
  readonly onMapOpenChange: (open: boolean) => void;
}

export interface MapDynamicState {
  readonly playerX: number;
  readonly playerZ: number;
  readonly playerYaw: number;
  readonly destination: NavPoint | null;
  readonly route: readonly NavPoint[];
  readonly status: NavigationStatus;
  /** Name of the interior currently loaded, or null while outdoors. */
  readonly interiorName?: string | null;
  /** True while the player stands on an elevated surface (no 2D route from there). */
  readonly elevated?: boolean;
  /** Remaining route length in metres (from the navigation controller). */
  readonly remainingDistance?: number;
  /** Human-readable destination name (from the navigation controller). */
  readonly destinationLabel?: string | null;
  /** True when a requested point was moved to the nearest walkable approach point. */
  readonly adjusted?: boolean;
}

const MINIMAP_ROTATION_SMOOTHING = 7; // 1/s, exponential smoothing (heading-up)

export const MAP_POINT_DESTINATION_LABEL = 'Ponto no mapa';

export class MapController {
  private readonly root: HTMLDivElement;
  private readonly minimapCanvas: HTMLCanvasElement;
  private readonly minimapCtx: CanvasRenderingContext2D;
  private readonly expandedOverlay: HTMLDivElement;
  private readonly expandedCanvas: HTMLCanvasElement;
  private readonly expandedCtx: CanvasRenderingContext2D;
  private readonly infoEl: HTMLDivElement;
  private readonly pois: readonly MapPoi[];
  private readonly lots: readonly MapLot[];
  private readonly accessEntries: readonly BuildingAccessEntry[];
  private readonly world: MapWorldData;
  private readonly callbacks: MapCallbacks;
  private open = false;
  private pan = { x: 0, y: 0 };
  private zoom = 1;
  private dragging = false;
  private dragMoved = false;
  private dragStart: { x: number; y: number; panX: number; panY: number } | null = null;
  private selectedPoiId: string | null = null;
  private selectedAccessId: string | null = null;
  private lastState: MapDynamicState | null = null;
  private interiorActive = false;
  private elevatedActive = false;
  /** One-shot message (e.g. clicking a pending lot) that survives per-frame updates. */
  private notice: string | null = null;
  private lastInfoText = '';
  private lastMinimapDrawAt = 0;
  private lastMinimapSignature = '';
  private lastExpandedSignature = '';
  private minimapRotation = 0;
  private minimapRotationInitialized = false;
  private lastUpdateAt = 0;
  private readonly onWindowMouseMove = (e: MouseEvent): void => {
    if (!this.dragging || !this.dragStart) return;
    const dx = e.clientX - this.dragStart.x;
    const dy = e.clientY - this.dragStart.y;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) this.dragMoved = true;
    this.pan = { x: this.dragStart.panX + dx, y: this.dragStart.panY + dy };
    this.renderExpanded();
  };
  private readonly onWindowMouseUp = (): void => {
    this.dragging = false;
    this.dragStart = null;
  };

  public constructor(container: HTMLElement, world: MapWorldData, callbacks: MapCallbacks) {
    this.world = world;
    this.pois = world.pois.filter((p) => p.navigable);
    this.lots = world.lots ?? [];
    this.accessEntries = world.accessEntries ?? [];
    this.callbacks = callbacks;

    this.root = document.createElement('div');
    this.root.className = 'game-map';

    this.minimapCanvas = document.createElement('canvas');
    this.minimapCanvas.className = 'minimap';
    this.minimapCanvas.width = MAP_CONFIG.minimapSize;
    this.minimapCanvas.height = MAP_CONFIG.minimapSize;
    this.minimapCanvas.title = 'Clique para abrir o mapa (M)';
    this.minimapCtx = must2d(this.minimapCanvas);

    this.expandedOverlay = document.createElement('div');
    this.expandedOverlay.className = 'map-expanded hidden';
    this.expandedOverlay.innerHTML = `
      <div class="map-expanded__panel" role="dialog" aria-label="Mapa do Prenda">
        <div class="map-expanded__header">
          <div>
            <div class="map-expanded__title">Mapa do Prenda</div>
            <div class="map-expanded__subtitle">Clica num ponto de interesse ou no mapa para definir destino</div>
          </div>
          <button class="map-btn map-btn--close" data-map-close type="button">Fechar</button>
        </div>
        <div class="map-expanded__body">
          <div class="map-expanded__canvas-wrap">
            <canvas class="map-expanded__canvas" width="${MAP_CONFIG.expandedSize}" height="${MAP_CONFIG.expandedSize}"></canvas>
            <div class="map-expanded__hint">Arrasta para mover · roda do rato para zoom</div>
          </div>
          <div class="map-expanded__sidebar">
            <div class="map-expanded__section-title">Acessos a edifícios</div>
            <div class="map-poi-list map-access-list" data-access-list></div>
            <div class="map-access-detail" data-access-detail>Seleciona um acesso para ver o nome e o tipo de acesso.</div>
            <div class="map-expanded__section-title">Pontos de interesse</div>
            <div class="map-poi-list" data-poi-list></div>
            <div class="map-expanded__section-title">Lotes (24)</div>
            <div class="map-poi-list map-lot-list" data-lot-list></div>
            <div class="map-expanded__section-title">Referências pendentes</div>
            <div class="map-poi-list map-pending-list" data-pending-list></div>
            <div class="map-expanded__section-title">Navegação</div>
            <div class="map-nav-info" data-nav-info>Sem destino selecionado.</div>
            <div class="map-expanded__actions">
              <button class="map-btn" data-map-cancel type="button">Cancelar navegação</button>
            </div>
            <div class="map-legend" data-map-legend></div>
          </div>
        </div>
      </div>`;
    this.expandedCanvas = this.expandedOverlay.querySelector('.map-expanded__canvas') as HTMLCanvasElement;
    this.expandedCtx = must2d(this.expandedCanvas);
    this.infoEl = this.expandedOverlay.querySelector('[data-nav-info]') as HTMLDivElement;

    this.root.appendChild(this.minimapCanvas);
    container.appendChild(this.root);
    container.appendChild(this.expandedOverlay);

    this.renderLegend();
    this.renderAccessList();
    this.renderPoiList();
    this.renderLotList();
    this.renderPendingList();
    this.bindEvents();
  }

  public setMinimapVisible(v: boolean): void { this.minimapCanvas.style.display = v ? '' : 'none'; }
  public get isOpen(): boolean {
    return this.open;
  }

  public toggle(): void {
    if (this.open) this.close(); else this.openMap();
  }

  public openMap(): void {
    if (this.open) return;
    this.open = true;
    this.expandedOverlay.classList.remove('hidden');
    this.callbacks.onMapOpenChange(true);
    this.syncBlockedUi();
    this.renderExpanded();
  }

  public close(): void {
    if (!this.open) { this.minimapCanvas.style.display = ''; return; }
    this.open = false;
    this.notice = null;
    this.expandedOverlay.classList.add('hidden');
    this.dragging = false;
    this.dragStart = null;
    this.callbacks.onMapOpenChange(false);
  }

  public update(state: MapDynamicState): void {
    this.lastState = state;
    const inside = Boolean(state.interiorName);
    const elevated = !inside && Boolean(state.elevated);
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const dt = this.lastUpdateAt > 0 ? Math.min(0.1, (now - this.lastUpdateAt) / 1000) : 0;
    this.lastUpdateAt = now;

    if (!this.minimapRotationInitialized) {
      this.minimapRotation = state.playerYaw;
      this.minimapRotationInitialized = true;
    } else {
      this.minimapRotation = smoothAngle(this.minimapRotation, state.playerYaw, MINIMAP_ROTATION_SMOOTHING, dt);
    }

    const renderState = { ...state, minimapRotation: this.minimapRotation };
    const minimapSig = [
      inside ? 'in' : 'out',
      Math.round(state.playerX * 2),
      Math.round(state.playerZ * 2),
      Math.round(this.minimapRotation * 60), // quantized smoothed heading (heading-up)
      state.destination ? `${state.destination.x.toFixed(1)},${state.destination.z.toFixed(1)}` : 'nodest',
      state.route.length,
      state.status,
    ].join('|');
    const minimapDue = now - this.lastMinimapDrawAt >= 120;
    // Redraw only when the visible state changed, throttled to ~8 Hz while moving.
    if (minimapSig !== this.lastMinimapSignature && minimapDue) {
      this.lastMinimapSignature = minimapSig;
      this.lastMinimapDrawAt = now;
      drawMinimap(this.minimapCtx, this.world, renderState);
    }

    if (inside !== this.interiorActive || elevated !== this.elevatedActive) {
      this.interiorActive = inside;
      this.elevatedActive = elevated;
      if (inside || elevated) {
        this.selectedPoiId = null;
        this.selectedAccessId = null;
        this.notice = null;
      }
      this.syncBlockedUi();
      this.lastExpandedSignature = '';
    }
    if (this.open) {
      this.updateInfo(state);
      const expandedSig = [
        inside ? 'in' : 'out',
        Math.round(state.playerX * 2),
        Math.round(state.playerZ * 2),
        Math.round(state.playerYaw * 20),
        state.destination ? `${state.destination.x.toFixed(1)},${state.destination.z.toFixed(1)}` : 'nodest',
        state.route.length,
        state.status,
        elevated ? 'elev' : '',
        this.zoom.toFixed(2),
        this.pan.x.toFixed(0),
        this.pan.y.toFixed(0),
        this.selectedPoiId ?? '',
        this.selectedAccessId ?? '',
        this.notice ?? '',
      ].join('|');
      if (expandedSig !== this.lastExpandedSignature) {
        this.lastExpandedSignature = expandedSig;
        this.renderExpanded();
      }
    }
  }

  /** True when destinations cannot be routed from the current context. */
  private isNavigationBlocked(): boolean {
    return this.interiorActive || this.elevatedActive;
  }

  /** Enables/disables destination controls and refreshes the info panel. */
  private syncBlockedUi(): void {
    this.renderAccessList();
    this.renderPoiList();
    this.renderLotList();
    if (this.lastState) this.updateInfo(this.lastState);
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('mousemove', this.onWindowMouseMove);
    window.removeEventListener('mouseup', this.onWindowMouseUp);
    this.root.remove();
    this.expandedOverlay.remove();
  }

  private bindEvents(): void {
    this.minimapCanvas.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.toggle();
    });

    this.expandedOverlay.addEventListener('click', (e) => {
      const target = e.target as HTMLElement;
      if (target.closest('[data-map-close]')) { this.close(); return; }
      if (target.closest('[data-map-cancel]')) { this.callbacks.onCancelNavigation(); this.selectedPoiId = null; this.selectedAccessId = null; this.notice = null; this.renderAccessList(); this.renderPoiList(); this.renderLotList(); if (this.lastState) this.updateInfo(this.lastState); return; }
      const accessBtn = target.closest<HTMLElement>('[data-access-id]');
      if (accessBtn) {
        if (this.isNavigationBlocked()) {
          this.notice = null;
          if (this.lastState) this.updateInfo(this.lastState);
          return;
        }
        const id = accessBtn.dataset.accessId;
        const entry = this.accessEntries.find((entryItem) => entryItem.id === id);
        if (entry) this.selectAccess(entry);
        return;
      }
      const poiBtn = target.closest<HTMLElement>('[data-poi-id]');
      if (poiBtn) {
        if (this.isNavigationBlocked()) {
          this.notice = null;
          if (this.lastState) this.updateInfo(this.lastState);
          return;
        }
        const id = poiBtn.dataset.poiId;
        const poi = this.pois.find((p) => p.id === id);
        if (poi) {
          this.selectedPoiId = poi.id;
          this.selectedAccessId = null;
          this.notice = null;
          this.renderAccessList();
          this.renderPoiList();
          this.renderLotList();
          this.callbacks.onDestinationSelected({ x: poi.x, z: poi.z }, poi.name);
        }
        return;
      }
      const lotBtn = target.closest<HTMLElement>('[data-lot-id]');
      if (lotBtn) {
        if (this.isNavigationBlocked()) {
          this.notice = null;
          if (this.lastState) this.updateInfo(this.lastState);
          return;
        }
        const id = lotBtn.dataset.lotId;
        const lot = this.lots.find((l) => l.id === id);
        if (!lot) return;
        this.selectedPoiId = lot.id;
        this.selectedAccessId = null;
        this.notice = null;
        if (lot.navigable && typeof lot.x === 'number' && typeof lot.z === 'number') {
          this.renderAccessList();
          this.renderPoiList();
          this.renderLotList();
          this.callbacks.onDestinationSelected({ x: lot.x, z: lot.z }, lot.name);
        } else {
          // Pending lots have no coordinates: never start a route, keep the
          // explanation visible in the navigation panel until the next action.
          this.notice = `${lot.name}: posição pendente/não confirmada neste mapa. Sem rota automática.`;
          this.renderAccessList();
          this.renderPoiList();
          this.renderLotList();
          if (this.lastState) this.updateInfo(this.lastState);
        }
      }
    });

    this.expandedCanvas.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      this.dragging = true;
      this.dragMoved = false;
      this.dragStart = { x: e.clientX, y: e.clientY, panX: this.pan.x, panY: this.pan.y };
    });
    window.addEventListener('mousemove', this.onWindowMouseMove);
    window.addEventListener('mouseup', this.onWindowMouseUp);

    this.expandedCanvas.addEventListener('click', (e) => {
      // If it was a drag, ignore.
      if (this.dragMoved) { this.dragMoved = false; return; }
      // Inside an interior or on an elevated surface there is no valid 2D route.
      if (this.isNavigationBlocked()) {
        if (this.lastState) this.updateInfo(this.lastState);
        return;
      }
      // Convert to world coords and set destination
      const rect = this.expandedCanvas.getBoundingClientRect();
      const sx = (e.clientX - rect.left) * (this.expandedCanvas.width / rect.width);
      const sy = (e.clientY - rect.top) * (this.expandedCanvas.height / rect.height);
      const proj = { worldSize: this.world.size, canvasSize: this.expandedCanvas.width, padding: 18 };
      // Clicking near an access marker selects it (shows name + access type)
      // instead of dropping a generic destination on top of it.
      const hitAccess = this.pickAccessAt(sx, sy, proj);
      if (hitAccess) {
        this.selectAccess(hitAccess);
        return;
      }
      const world = mapToWorld(sx, sy, proj, this.pan, this.zoom);
      // clamp to district
      const half = this.world.size / 2 - 1;
      const x = Math.max(-half, Math.min(half, world.x));
      const z = Math.max(-half, Math.min(half, world.z));
      this.selectedPoiId = null;
      this.selectedAccessId = null;
      this.notice = null;
      this.renderAccessList();
      this.renderPoiList();
      this.renderLotList();
      this.callbacks.onDestinationSelected({ x, z }, MAP_POINT_DESTINATION_LABEL);
    });

    this.expandedCanvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? MAP_CONFIG.zoomStep : -MAP_CONFIG.zoomStep;
      this.zoom = Math.max(MAP_CONFIG.minZoom, Math.min(MAP_CONFIG.maxZoom, this.zoom + delta));
      this.renderExpanded();
    }, { passive: false });

    window.addEventListener('keydown', this.onKeyDown);
  }

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    if (e.code === 'KeyM' && !e.ctrlKey && !e.altKey && !e.metaKey) {
      e.preventDefault();
      this.toggle();
      return;
    }
    if (e.code === 'Escape' && this.open) {
      e.preventDefault();
      this.close();
    }
  };

  private renderLegend(): void {
    const legend = this.expandedOverlay.querySelector('[data-map-legend]') as HTMLDivElement | null;
    if (!legend) return;
    legend.innerHTML = '';
    for (const entry of this.world.legend ?? []) {
      const item = document.createElement('span');
      item.className = 'map-legend__item';
      const swatch = document.createElement('span');
      swatch.className = 'map-legend__swatch';
      swatch.style.background = entry.color;
      item.appendChild(swatch);
      item.appendChild(document.createTextNode(entry.label));
      legend.appendChild(item);
    }
  }

  /** Selects an accessible entry: highlights it, shows name + access type and routes to its real anchor. */
  private selectAccess(entry: BuildingAccessEntry): void {
    this.selectedAccessId = entry.id;
    this.selectedPoiId = null;
    this.notice = null;
    this.renderAccessList();
    this.renderPoiList();
    this.renderLotList();
    if (entry.navigable && !this.isNavigationBlocked()) {
      this.callbacks.onDestinationSelected({ x: entry.x, z: entry.z }, entry.name);
    }
    if (this.lastState) this.updateInfo(this.lastState);
    if (this.open) this.renderExpanded();
  }

  private pickAccessAt(
    sx: number,
    sy: number,
    proj: { worldSize: number; canvasSize: number; padding: number },
  ): BuildingAccessEntry | null {
    let best: BuildingAccessEntry | null = null;
    let bestDist = 13;
    for (const entry of this.accessEntries) {
      const p = worldToMap(entry.x, entry.z, proj, this.pan, this.zoom);
      const d = Math.hypot(p.x - sx, p.y - sy);
      if (d <= bestDist) {
        bestDist = d;
        best = entry;
      }
    }
    return best;
  }

  private renderAccessList(): void {
    const list = this.expandedOverlay.querySelector('[data-access-list]') as HTMLDivElement | null;
    const detail = this.expandedOverlay.querySelector('[data-access-detail]') as HTMLDivElement | null;
    if (detail) {
      const selected = this.accessEntries.find((e) => e.id === this.selectedAccessId) ?? null;
      if (selected) {
        detail.innerHTML = '';
        detail.dataset.accessClass = selected.accessClass;
        const title = document.createElement('div');
        title.className = 'map-access-detail__title';
        title.textContent = selected.name;
        const type = document.createElement('div');
        type.className = 'map-access-detail__type';
        type.textContent = `${BUILDING_ACCESS_LABEL[selected.accessClass]} · ${BUILDING_ACCESS_SHORT[selected.accessClass]}`;
        type.style.color = BUILDING_ACCESS_COLOR[selected.accessClass];
        const desc = document.createElement('div');
        desc.className = 'map-access-detail__desc';
        desc.textContent = selected.detail;
        detail.appendChild(title);
        detail.appendChild(type);
        detail.appendChild(desc);
      } else {
        delete detail.dataset.accessClass;
        detail.textContent = 'Seleciona um acesso para ver o nome e o tipo de acesso.';
      }
    }
    if (!list) return;
    list.innerHTML = '';
    if (this.accessEntries.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'map-pending-item';
      empty.textContent = 'Sem acessos identificados.';
      list.appendChild(empty);
      return;
    }
    const blocked = this.isNavigationBlocked();
    for (const entry of this.accessEntries) {
      const btn = document.createElement('button');
      btn.type = 'button';
      const selected = entry.id === this.selectedAccessId;
      btn.className = `map-poi map-access map-access--${entry.accessClass}`
        + (selected ? ' selected' : '')
        + (blocked ? ' disabled' : '');
      btn.dataset.accessId = entry.id;
      btn.dataset.accessClass = entry.accessClass;
      btn.dataset.buildingId = entry.buildingId;
      btn.disabled = blocked;
      btn.title = this.interiorActive
        ? 'Indisponível dentro de interiores'
        : this.elevatedActive
          ? 'Desce ao nível da rua para definir destino'
          : `${entry.name} — ${BUILDING_ACCESS_LABEL[entry.accessClass]}`;
      btn.style.setProperty('--access-color', BUILDING_ACCESS_COLOR[entry.accessClass]);
      const label = document.createElement('span');
      label.className = 'map-access__name';
      label.textContent = entry.name;
      const badge = document.createElement('span');
      badge.className = 'map-access__badge';
      badge.textContent = BUILDING_ACCESS_SHORT[entry.accessClass];
      btn.appendChild(label);
      btn.appendChild(badge);
      list.appendChild(btn);
    }
  }

  private renderPoiList(): void {
    const list = this.expandedOverlay.querySelector('[data-poi-list]') as HTMLDivElement;
    list.innerHTML = '';
    const blocked = this.isNavigationBlocked();
    for (const poi of this.pois) {
      const btn = document.createElement('button');
      btn.type = 'button';
      const provenance = poi.provenance ?? 'approximate';
      btn.className = 'map-poi map-poi--row' + (poi.id === this.selectedPoiId ? ' selected' : '') + (blocked ? ' disabled' : '');
      btn.dataset.poiId = poi.id;
      btn.disabled = blocked;
      btn.title = this.interiorActive ? 'Indisponível dentro de interiores' : this.elevatedActive ? 'Desce ao nível da rua para definir destino' : 'Definir destino';
      const label = document.createElement('span');
      label.textContent = poi.name;
      const badge = document.createElement('span');
      badge.className = `map-lot__badge map-lot__badge--${provenance}`;
      badge.textContent = provenance === 'procedural-fill' ? 'proc.' : provenance === 'confirmed' ? 'conf.' : 'aprox.';
      btn.appendChild(label);
      btn.appendChild(badge);
      list.appendChild(btn);
    }
  }

  private renderLotList(): void {
    const list = this.expandedOverlay.querySelector('[data-lot-list]') as HTMLDivElement | null;
    if (!list) return;
    list.innerHTML = '';
    const blocked = this.isNavigationBlocked();
    for (const lot of this.lots) {
      const btn = document.createElement('button');
      btn.type = 'button';
      const pending = !lot.navigable || typeof lot.x !== 'number';
      btn.className = 'map-poi map-lot' + (lot.id === this.selectedPoiId ? ' selected' : '') + (pending ? ' pending' : '') + (blocked ? ' disabled' : '');
      btn.dataset.lotId = lot.id;
      btn.disabled = blocked;
      btn.title = pending
        ? (lot.notes ?? 'Posição pendente')
        : this.interiorActive
          ? 'Indisponível dentro de interiores'
          : this.elevatedActive
            ? 'Desce ao nível da rua para definir destino'
            : 'Definir destino';
      const label = document.createElement('span');
      label.textContent = lot.name;
      const badge = document.createElement('span');
      badge.className = 'map-lot__badge';
      badge.textContent = pending ? 'pendente' : 'aprox.';
      btn.appendChild(label);
      btn.appendChild(badge);
      list.appendChild(btn);
    }
  }

  private renderPendingList(): void {
    const list = this.expandedOverlay.querySelector('[data-pending-list]') as HTMLDivElement | null;
    if (!list) return;
    list.innerHTML = '';
    for (const ref of this.world.pendingReferences ?? []) {
      const item = document.createElement('div');
      item.className = 'map-pending-item';
      item.dataset.pendingRef = ref.id;
      const label = document.createElement('span');
      label.textContent = ref.name;
      const badge = document.createElement('span');
      badge.className = 'map-lot__badge';
      badge.textContent = 'pendente';
      item.appendChild(label);
      item.appendChild(badge);
      if (ref.notes) item.title = ref.notes;
      list.appendChild(item);
    }
  }

  private updateInfo(state: MapDynamicState): void {
    if (state.interiorName || state.elevated) {
      this.notice = null;
    }
    const selectedAccess = this.accessEntries.find((e) => e.id === this.selectedAccessId) ?? null;
    const accessLine = selectedAccess
      ? `${selectedAccess.name} — ${BUILDING_ACCESS_LABEL[selectedAccess.accessClass]}. ${selectedAccess.detail}.`
      : '';
    const text = formatMapNavigationInfo({
      interiorName: state.interiorName,
      elevated: state.elevated,
      notice: this.notice,
      accessLine,
      destination: state.destination,
      destinationLabel: state.destinationLabel,
      adjusted: state.adjusted,
      status: state.status,
      playerX: state.playerX,
      playerZ: state.playerZ,
      remainingDistance: state.remainingDistance,
    });
    if (text !== this.lastInfoText) {
      this.lastInfoText = text;
      this.infoEl.textContent = text;
    }
  }

  private renderExpanded(): void {
    if (!this.lastState) return;
    drawExpandedMap(this.expandedCtx, this.world, this.lastState, {
      pan: this.pan,
      zoom: this.zoom,
      selectedPoiId: this.selectedPoiId,
      selectedAccessId: this.selectedAccessId,
    });
  }
}

function must2d(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D indisponível para o mapa.');
  return ctx;
}
