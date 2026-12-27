import { MAP_CONFIG } from './MapConfiguration';
import { worldToMap, worldToMinimap, type MapPoint } from './MapProjection';
import type { NavPoint } from '../../navigation/NavigationTypes';

export interface MapAxisRoad {
  readonly axis: 'ns' | 'ew';
  readonly center: number;
  readonly width: number;
  readonly sidewalkWidth: number;
  readonly kind: 'main' | 'secondary';
}

export interface MapPolylineRoad {
  readonly points: readonly { readonly x: number; readonly z: number }[];
  readonly width: number;
  readonly sidewalkWidth: number;
  readonly kind: 'main' | 'secondary';
}

export type MapRoad = MapAxisRoad | MapPolylineRoad;

function isMapPolylineRoad(road: MapRoad): road is MapPolylineRoad {
  return Array.isArray((road as MapPolylineRoad).points);
}

export interface MapBuilding {
  readonly x: number;
  readonly z: number;
  readonly width: number;
  readonly depth: number;
  readonly facing: 'north' | 'south' | 'east' | 'west';
  readonly kind: string;
  readonly provenance?: string;
}

export interface MapPoi {
  readonly id: string;
  readonly name: string;
  readonly x: number;
  readonly z: number;
  readonly navigable: boolean;
  readonly kind?: string;
  readonly provenance?: string;
}

export interface MapPendingReference {
  readonly id: string;
  readonly name: string;
  readonly kind: string;
  readonly notes?: string;
}

export interface MapLegendEntry {
  readonly label: string;
  readonly color: string;
}

export interface MapLot {
  readonly id: string;
  readonly name: string;
  readonly kind: 'lote' | 'lote-sujo';
  readonly status: string;
  readonly x?: number;
  readonly z?: number;
  readonly navigable: boolean;
  readonly notes?: string;
}

export interface MapWorldData {
  readonly size: number;
  readonly roads: readonly MapRoad[];
  readonly buildings: readonly MapBuilding[];
  readonly plaza: { readonly minX: number; readonly maxX: number; readonly minZ: number; readonly maxZ: number };
  readonly pois: readonly MapPoi[];
  readonly lots: readonly MapLot[];
  readonly pendingReferences?: readonly MapPendingReference[];
  readonly legend?: readonly MapLegendEntry[];
}

export interface DynamicMapState {
  readonly playerX: number;
  readonly playerZ: number;
  readonly playerYaw: number;
  readonly destination: NavPoint | null;
  readonly route: readonly NavPoint[];
  /** Name of the interior currently loaded; when set the map hides world position/routes. */
  readonly interiorName?: string | null;
}

const C = MAP_CONFIG.colors;

function buildingRect(b: MapBuilding): { minX: number; maxX: number; minZ: number; maxZ: number } {
  const swap = b.facing === 'east' || b.facing === 'west';
  const hx = (swap ? b.depth : b.width) / 2;
  const hz = (swap ? b.width : b.depth) / 2;
  return { minX: b.x - hx, maxX: b.x + hx, minZ: b.z - hz, maxZ: b.z + hz };
}

export function drawExpandedMap(
  ctx: CanvasRenderingContext2D,
  world: MapWorldData,
  state: DynamicMapState,
  options: { pan: MapPoint; zoom: number; selectedPoiId?: string | null },
): void {
  const size = ctx.canvas.width;
  const proj = { worldSize: world.size, canvasSize: size, padding: 18 };
  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = '#1a211d';
  ctx.fillRect(0, 0, size, size);

  // grid
  ctx.strokeStyle = C.grid;
  ctx.lineWidth = 1;
  for (let m = -240; m <= 240; m += 40) {
    const a = worldToMap(m, -240, proj, options.pan, options.zoom);
    const b = worldToMap(m, 240, proj, options.pan, options.zoom);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    const c = worldToMap(-240, m, proj, options.pan, options.zoom);
    const d = worldToMap(240, m, proj, options.pan, options.zoom);
    ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.stroke();
  }

  // roads
  for (const road of world.roads) {
    if (isMapPolylineRoad(road)) {
      drawPolylineRoadWorld(ctx, road, proj, options.pan, options.zoom);
    } else {
      const half = road.width / 2 + road.sidewalkWidth;
      const rect = road.axis === 'ns'
        ? { minX: road.center - half, maxX: road.center + half, minZ: -240, maxZ: 240 }
        : { minX: -240, maxX: 240, minZ: road.center - half, maxZ: road.center + half };
      drawRectWorld(ctx, rect, proj, options.pan, options.zoom, C.sidewalk);
      const roadRect = road.axis === 'ns'
        ? { minX: road.center - road.width / 2, maxX: road.center + road.width / 2, minZ: -240, maxZ: 240 }
        : { minX: -240, maxX: 240, minZ: road.center - road.width / 2, maxZ: road.center + road.width / 2 };
      drawRectWorld(ctx, roadRect, proj, options.pan, options.zoom, road.kind === 'main' ? C.roadMain : C.road);
    }
  }

  // plaza
  drawRectWorld(ctx, world.plaza, proj, options.pan, options.zoom, C.plaza);

  // buildings
  for (const b of world.buildings) {
    const r = buildingRect(b);
    drawRectWorld(ctx, r, proj, options.pan, options.zoom, b.provenance === 'procedural-fill' ? C.buildingFill : C.building);
  }

  const interiorName = state.interiorName ?? null;

  // Route and destination only make sense outdoors; inside an interior the map
  // never draws a fake player position or a world route.
  if (!interiorName && state.route.length > 1) {
    ctx.strokeStyle = C.route;
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    state.route.forEach((p, i) => {
      const mp = worldToMap(p.x, p.z, proj, options.pan, options.zoom);
      if (i === 0) ctx.moveTo(mp.x, mp.y); else ctx.lineTo(mp.x, mp.y);
    });
    ctx.stroke();
  }

  if (!interiorName && state.destination) {
    const d = worldToMap(state.destination.x, state.destination.z, proj, options.pan, options.zoom);
    drawPin(ctx, d.x, d.y, C.destination);
  }

  // Lots (spatial only when coords exist)
  for (const lot of world.lots ?? []) {
    if (typeof lot.x !== 'number' || typeof lot.z !== 'number') continue;
    const p = worldToMap(lot.x, lot.z, proj, options.pan, options.zoom);
    const selected = options.selectedPoiId === lot.id;
    ctx.fillStyle = selected ? '#ffffff' : (lot.kind === 'lote-sujo' ? '#c47a5a' : '#d7c27a');
    ctx.beginPath();
    ctx.arc(p.x, p.y, selected ? 5 : 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = C.text;
    ctx.font = `${selected ? 'bold ' : ''}10px sans-serif`;
    ctx.fillText(lot.name, p.x + 7, p.y - 6);
  }

  // POIs
  for (const poi of world.pois) {
    const p = worldToMap(poi.x, poi.z, proj, options.pan, options.zoom);
    const selected = options.selectedPoiId === poi.id;
    ctx.fillStyle = selected ? '#ffffff' : provenanceColor(poi.provenance ?? 'approximate');
    ctx.beginPath();
    ctx.arc(p.x, p.y, selected ? 5 : 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = C.text;
    ctx.font = `${selected ? 'bold ' : ''}11px sans-serif`;
    ctx.fillText(poi.name, p.x + 7, p.y - 6);
  }

  // Player arrow (north-up map: rotate by yaw; +Z south maps to +y down).
  if (!interiorName) {
    const player = worldToMap(state.playerX, state.playerZ, proj, options.pan, options.zoom);
    drawPlayerArrow(ctx, player.x, player.y, Math.PI - state.playerYaw, 10);
  }

  // compass
  ctx.fillStyle = '#f5efe6';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('N', size - 20, 22);

  if (interiorName) {
    ctx.fillStyle = 'rgba(16, 22, 19, 0.86)';
    ctx.fillRect(14, 14, Math.min(size - 70, 360), 44);
    ctx.strokeStyle = 'rgba(245, 239, 230, 0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(14, 14, Math.min(size - 70, 360), 44);
    ctx.fillStyle = '#f5efe6';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(`Interior: ${interiorName}`, 26, 33);
    ctx.font = '11px sans-serif';
    ctx.fillStyle = '#c8c0b4';
    ctx.fillText('Navegação exterior indisponível dentro de interiores.', 26, 49);
  }
}

function provenanceColor(provenance: string): string {
  if (provenance === 'confirmed') return '#7fd18a';
  if (provenance === 'procedural-fill') return '#d99a5b';
  return C.poi;
}

export function drawMinimap(
  ctx: CanvasRenderingContext2D,
  world: MapWorldData,
  state: DynamicMapState,
): void {
  const size = ctx.canvas.width;
  const radius = size / 2;
  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.beginPath();
  ctx.arc(radius, radius, radius - 2, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = C.background;
  ctx.fillRect(0, 0, size, size);

  const interiorName = state.interiorName ?? null;
  if (interiorName) {
    drawInteriorMinimap(ctx, size, interiorName);
    return;
  }

  const transform = { centerX: state.playerX, centerZ: state.playerZ, rotation: state.playerYaw, zoom: 1 };
  const wr = MAP_CONFIG.minimapWorldRadius;

  // roads
  for (const road of world.roads) {
    if (isMapPolylineRoad(road)) {
      drawPolylineRoadMinimap(ctx, road, transform, size, wr);
    } else {
      const half = road.width / 2 + road.sidewalkWidth;
      const rect = road.axis === 'ns'
        ? { minX: road.center - half, maxX: road.center + half, minZ: -240, maxZ: 240 }
        : { minX: -240, maxX: 240, minZ: road.center - half, maxZ: road.center + half };
      drawRectMinimap(ctx, rect, transform, size, wr, C.sidewalk);
      const roadRect = road.axis === 'ns'
        ? { minX: road.center - road.width / 2, maxX: road.center + road.width / 2, minZ: -240, maxZ: 240 }
        : { minX: -240, maxX: 240, minZ: road.center - road.width / 2, maxZ: road.center + road.width / 2 };
      drawRectMinimap(ctx, roadRect, transform, size, wr, road.kind === 'main' ? C.roadMain : C.road);
    }
  }

  drawRectMinimap(ctx, world.plaza, transform, size, wr, C.plaza);

  for (const b of world.buildings) {
    drawRectMinimap(ctx, buildingRect(b), transform, size, wr, b.provenance === 'procedural-fill' ? '#6f625a' : C.building);
  }

  // route
  if (state.route.length > 1) {
    ctx.strokeStyle = C.route;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    state.route.forEach((p, i) => {
      const mp = worldToMinimap(p.x, p.z, transform, size, wr);
      if (i === 0) ctx.moveTo(mp.x, mp.y); else ctx.lineTo(mp.x, mp.y);
    });
    ctx.stroke();
  }

  // destination
  if (state.destination) {
    const d = worldToMinimap(state.destination.x, state.destination.z, transform, size, wr);
    ctx.fillStyle = C.destination;
    ctx.beginPath(); ctx.arc(d.x, d.y, 4, 0, Math.PI * 2); ctx.fill();
  }

  // Lots (spatial only)
  for (const lot of world.lots ?? []) {
    if (typeof lot.x !== 'number' || typeof lot.z !== 'number') continue;
    const p = worldToMinimap(lot.x, lot.z, transform, size, wr);
    if (Math.hypot(p.x - radius, p.y - radius) > radius - 6) continue;
    ctx.fillStyle = lot.kind === 'lote-sujo' ? '#c47a5a' : '#d7c27a';
    ctx.beginPath(); ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2); ctx.fill();
  }

  // POIs
  for (const poi of world.pois) {
    const p = worldToMinimap(poi.x, poi.z, transform, size, wr);
    if (Math.hypot(p.x - radius, p.y - radius) > radius - 6) continue;
    ctx.fillStyle = provenanceColor(poi.provenance ?? 'approximate');
    ctx.beginPath(); ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2); ctx.fill();
  }

  // player (always center, pointing up in rotating minimap)
  drawPlayerArrow(ctx, radius, radius, 0, 8);

  // border ring
  ctx.restore();
  ctx.strokeStyle = 'rgba(245, 239, 230, 0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(radius, radius, radius - 1, 0, Math.PI * 2); ctx.stroke();

  // N indicator (rotates around edge)
  const northAngle = -transform.rotation - Math.PI / 2;
  const nx = radius + Math.cos(northAngle) * (radius - 14);
  const ny = radius + Math.sin(northAngle) * (radius - 14);
  ctx.fillStyle = '#f5efe6';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('N', nx, ny);
  ctx.textAlign = 'start';
  ctx.textBaseline = 'alphabetic';
}


function strokePolylineWorld(
  ctx: CanvasRenderingContext2D,
  points: readonly { x: number; z: number }[],
  proj: { worldSize: number; canvasSize: number; padding: number },
  pan: MapPoint,
  zoom: number,
  color: string,
  widthPx: number,
): void {
  if (points.length < 2) return;
  ctx.strokeStyle = color;
  ctx.lineWidth = widthPx;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  points.forEach((p, i) => {
    const mp = worldToMap(p.x, p.z, proj, pan, zoom);
    if (i === 0) ctx.moveTo(mp.x, mp.y); else ctx.lineTo(mp.x, mp.y);
  });
  ctx.stroke();
}

function drawPolylineRoadWorld(
  ctx: CanvasRenderingContext2D,
  road: MapPolylineRoad,
  proj: { worldSize: number; canvasSize: number; padding: number },
  pan: MapPoint,
  zoom: number,
): void {
  const scale = ((proj.canvasSize - proj.padding * 2) / proj.worldSize) * zoom;
  strokePolylineWorld(ctx, road.points, proj, pan, zoom, C.sidewalk, (road.width + road.sidewalkWidth * 2) * scale);
  strokePolylineWorld(ctx, road.points, proj, pan, zoom, road.kind === 'main' ? C.roadMain : C.road, road.width * scale);
}

function strokePolylineMinimap(
  ctx: CanvasRenderingContext2D,
  points: readonly { x: number; z: number }[],
  transform: { centerX: number; centerZ: number; rotation: number; zoom: number },
  canvasSize: number,
  worldRadius: number,
  color: string,
  widthPx: number,
): void {
  if (points.length < 2) return;
  ctx.strokeStyle = color;
  ctx.lineWidth = widthPx;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  points.forEach((p, i) => {
    const mp = worldToMinimap(p.x, p.z, transform, canvasSize, worldRadius);
    if (i === 0) ctx.moveTo(mp.x, mp.y); else ctx.lineTo(mp.x, mp.y);
  });
  ctx.stroke();
}

function drawPolylineRoadMinimap(
  ctx: CanvasRenderingContext2D,
  road: MapPolylineRoad,
  transform: { centerX: number; centerZ: number; rotation: number; zoom: number },
  canvasSize: number,
  worldRadius: number,
): void {
  const scale = (canvasSize / (worldRadius * 2)) * transform.zoom;
  strokePolylineMinimap(ctx, road.points, transform, canvasSize, worldRadius, C.sidewalk, (road.width + road.sidewalkWidth * 2) * scale);
  strokePolylineMinimap(ctx, road.points, transform, canvasSize, worldRadius, road.kind === 'main' ? C.roadMain : C.road, road.width * scale);
}

function drawRectWorld(
  ctx: CanvasRenderingContext2D,
  rect: { minX: number; maxX: number; minZ: number; maxZ: number },
  proj: { worldSize: number; canvasSize: number; padding: number },
  pan: MapPoint,
  zoom: number,
  fill: string,
): void {
  const a = worldToMap(rect.minX, rect.minZ, proj, pan, zoom);
  const b = worldToMap(rect.maxX, rect.maxZ, proj, pan, zoom);
  ctx.fillStyle = fill;
  ctx.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
}

function drawRectMinimap(
  ctx: CanvasRenderingContext2D,
  rect: { minX: number; maxX: number; minZ: number; maxZ: number },
  transform: { centerX: number; centerZ: number; rotation: number; zoom: number },
  canvasSize: number,
  worldRadius: number,
  fill: string,
): void {
  // Approximate by drawing polygon of corners (rotation-safe enough at this scale)
  const corners = [
    [rect.minX, rect.minZ],
    [rect.maxX, rect.minZ],
    [rect.maxX, rect.maxZ],
    [rect.minX, rect.maxZ],
  ] as const;
  ctx.fillStyle = fill;
  ctx.beginPath();
  corners.forEach(([x, z], i) => {
    const p = worldToMinimap(x, z, transform, canvasSize, worldRadius);
    if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
  });
  ctx.closePath();
  ctx.fill();
}

/** Minimap shown inside interiors: identification only, never a fake world position. */
function drawInteriorMinimap(ctx: CanvasRenderingContext2D, size: number, interiorName: string): void {
  const radius = size / 2;
  const gradient = ctx.createRadialGradient(radius, radius, 4, radius, radius, radius);
  gradient.addColorStop(0, '#2a3731');
  gradient.addColorStop(1, '#141b18');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  // Simple roof/house glyph.
  ctx.strokeStyle = '#d7c27a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(radius - 18, radius - 16);
  ctx.lineTo(radius, radius - 32);
  ctx.lineTo(radius + 18, radius - 16);
  ctx.moveTo(radius - 13, radius - 18);
  ctx.lineTo(radius - 13, radius + 2);
  ctx.lineTo(radius + 13, radius + 2);
  ctx.lineTo(radius + 13, radius - 18);
  ctx.stroke();

  ctx.fillStyle = '#f5efe6';
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('INTERIOR', radius, radius + 26);
  const label = interiorName.length > 18 ? `${interiorName.slice(0, 17)}…` : interiorName;
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText(label, radius, radius + 44);
  ctx.font = '10px sans-serif';
  ctx.fillStyle = '#c8c0b4';
  ctx.fillText('sem mapa exterior', radius, radius + 60);
  ctx.textAlign = 'start';
  ctx.textBaseline = 'alphabetic';

  ctx.restore();
  ctx.strokeStyle = 'rgba(245, 239, 230, 0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(radius, radius, radius - 1, 0, Math.PI * 2);
  ctx.stroke();
}

function drawPlayerArrow(ctx: CanvasRenderingContext2D, x: number, y: number, rotation: number, size: number): void {
  // Expanded map: north-up, arrow rotated by player yaw. Minimap: already rotating, rotation = 0 (up).
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.fillStyle = C.player;
  ctx.strokeStyle = C.playerStroke;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.lineTo(size * 0.7, size * 0.8);
  ctx.lineTo(0, size * 0.3);
  ctx.lineTo(-size * 0.7, size * 0.8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawPin(ctx: CanvasRenderingContext2D, x: number, y: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y - 6, 5, Math.PI, 0);
  ctx.lineTo(x, y + 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(x, y - 6, 2, 0, Math.PI * 2);
  ctx.fill();
}
