import { MAP_CONFIG } from './MapConfiguration';
import { mapToWorld } from './MapProjection';
import { drawExpandedMap, drawMinimap, type MapLot, type MapPoi, type MapWorldData } from './MapRenderer';
import type { NavPoint, NavigationStatus } from '../../navigation/NavigationTypes';

export interface MapCallbacks {
  readonly onDestinationSelected: (point: NavPoint) => void;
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
}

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
  private readonly world: MapWorldData;
  private readonly callbacks: MapCallbacks;
  private open = false;
  private pan = { x: 0, y: 0 };
  private zoom = 1;
  private dragging = false;
  private dragMoved = false;
  private dragStart: { x: number; y: number; panX: number; panY: number } | null = null;
  private selectedPoiId: string | null = null;
  private lastState: MapDynamicState | null = null;
  private interiorActive = false;
  /** One-shot message (e.g. clicking a pending lot) that survives per-frame updates. */
  private notice: string | null = null;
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
    this.renderPoiList();
    this.renderLotList();
    this.renderPendingList();
    this.bindEvents();
  }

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
    this.syncInteriorUi();
    this.renderExpanded();
  }

  public close(): void {
    if (!this.open) return;
    this.open = false;
    this.notice = null;
    this.expandedOverlay.classList.add('hidden');
    this.dragging = false;
    this.dragStart = null;
    this.callbacks.onMapOpenChange(false);
  }

  public update(state: MapDynamicState): void {
    this.lastState = state;
    drawMinimap(this.minimapCtx, this.world, state);
    const inside = Boolean(state.interiorName);
    if (inside !== this.interiorActive) {
      this.interiorActive = inside;
      if (inside) this.selectedPoiId = null;
      this.syncInteriorUi();
    }
    if (this.open) {
      this.updateInfo(state);
      this.renderExpanded();
    }
  }

  /** Enables/disables destination controls and refreshes the info panel. */
  private syncInteriorUi(): void {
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
      if (target.closest('[data-map-cancel]')) { this.callbacks.onCancelNavigation(); this.selectedPoiId = null; this.notice = null; this.renderPoiList(); this.renderLotList(); return; }
      const poiBtn = target.closest<HTMLElement>('[data-poi-id]');
      if (poiBtn) {
        if (this.interiorActive) {
          this.updateInfo(this.lastState ?? { playerX: 0, playerZ: 0, playerYaw: 0, destination: null, route: [], status: 'idle', interiorName: 'Interior' });
          return;
        }
        const id = poiBtn.dataset.poiId;
        const poi = this.pois.find((p) => p.id === id);
        if (poi) {
          this.selectedPoiId = poi.id;
          this.notice = null;
          this.renderPoiList();
          this.renderLotList();
          this.callbacks.onDestinationSelected({ x: poi.x, z: poi.z });
        }
        return;
      }
      const lotBtn = target.closest<HTMLElement>('[data-lot-id]');
      if (lotBtn) {
        if (this.interiorActive) {
          this.updateInfo(this.lastState ?? { playerX: 0, playerZ: 0, playerYaw: 0, destination: null, route: [], status: 'idle', interiorName: 'Interior' });
          return;
        }
        const id = lotBtn.dataset.lotId;
        const lot = this.lots.find((l) => l.id === id);
        if (!lot) return;
        this.selectedPoiId = lot.id;
        this.notice = null;
        if (lot.navigable && typeof lot.x === 'number' && typeof lot.z === 'number') {
          this.renderPoiList();
          this.renderLotList();
          this.callbacks.onDestinationSelected({ x: lot.x, z: lot.z });
        } else {
          // Pending lots have no coordinates: never start a route, keep the
          // explanation visible in the navigation panel until the next action.
          this.notice = `${lot.name}: posição pendente/não confirmada neste mapa. Sem rota automática.`;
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
      // Inside an interior there is no world position to route from.
      if (this.interiorActive) return;
      // Convert to world coords and set destination
      const rect = this.expandedCanvas.getBoundingClientRect();
      const sx = (e.clientX - rect.left) * (this.expandedCanvas.width / rect.width);
      const sy = (e.clientY - rect.top) * (this.expandedCanvas.height / rect.height);
      const world = mapToWorld(sx, sy, { worldSize: this.world.size, canvasSize: this.expandedCanvas.width, padding: 18 }, this.pan, this.zoom);
      // clamp to district
      const half = this.world.size / 2 - 1;
      const x = Math.max(-half, Math.min(half, world.x));
      const z = Math.max(-half, Math.min(half, world.z));
      this.selectedPoiId = null;
      this.notice = null;
      this.renderPoiList();
      this.renderLotList();
      this.callbacks.onDestinationSelected({ x, z });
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

  private renderPoiList(): void {
    const list = this.expandedOverlay.querySelector('[data-poi-list]') as HTMLDivElement;
    list.innerHTML = '';
    for (const poi of this.pois) {
      const btn = document.createElement('button');
      btn.type = 'button';
      const provenance = poi.provenance ?? 'approximate';
      btn.className = 'map-poi map-poi--row' + (poi.id === this.selectedPoiId ? ' selected' : '') + (this.interiorActive ? ' disabled' : '');
      btn.dataset.poiId = poi.id;
      btn.disabled = this.interiorActive;
      btn.title = this.interiorActive ? 'Indisponível dentro de interiores' : 'Definir destino';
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
    for (const lot of this.lots) {
      const btn = document.createElement('button');
      btn.type = 'button';
      const pending = !lot.navigable || typeof lot.x !== 'number';
      btn.className = 'map-poi map-lot' + (lot.id === this.selectedPoiId ? ' selected' : '') + (pending ? ' pending' : '') + (this.interiorActive ? ' disabled' : '');
      btn.dataset.lotId = lot.id;
      btn.disabled = this.interiorActive;
      btn.title = pending ? (lot.notes ?? 'Posição pendente') : this.interiorActive ? 'Indisponível dentro de interiores' : 'Definir destino';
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
    if (state.interiorName) {
      this.notice = null;
      this.infoEl.textContent = `Estás dentro de: ${state.interiorName}. A navegação exterior fica indisponível até saíres do edifício.`;
      return;
    }
    if (this.notice) {
      this.infoEl.textContent = this.notice;
      return;
    }
    if (!state.destination) {
      this.infoEl.textContent = 'Sem destino selecionado.';
      return;
    }
    const statusText = state.status === 'arrived' ? 'Chegaste ao destino.'
      : state.status === 'blocked' ? 'Destino inacessível para navegação pedonal.'
      : state.status === 'active' ? 'Rota calculada. Segue a linha azul no mapa.'
      : 'Destino selecionado.';
    const dist = Math.hypot(state.destination.x - state.playerX, state.destination.z - state.playerZ);
    this.infoEl.textContent = `${statusText} Distância aproximada: ${dist.toFixed(0)} m.`;
  }

  private renderExpanded(): void {
    if (!this.lastState) return;
    drawExpandedMap(this.expandedCtx, this.world, this.lastState, { pan: this.pan, zoom: this.zoom, selectedPoiId: this.selectedPoiId });
  }
}

function must2d(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D indisponível para o mapa.');
  return ctx;
}
