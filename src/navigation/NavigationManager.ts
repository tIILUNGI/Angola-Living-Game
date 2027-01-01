import { NavigationController } from './NavigationController';
import { DEFAULT_NAVIGATION_CONFIGURATION } from './NavigationConfiguration';
import type { NavigationConfiguration } from './NavigationConfiguration';
import { NavigationGrid } from './NavigationGrid';
import type { NavPoint, NavigationStatus } from './NavigationTypes';
import { buildRoadGraph, snapToRoad, type RoadGraph } from './RoadGraph';
import { findRoadPath } from './RoadPathfinder';
import type { RoadDefinition } from '../environment/roads/RoadLayout';
import { pathLength } from './Pathfinding';

export type TravelMode = 'pedestrian' | 'vehicle';

export interface NavigationState {
  readonly status: NavigationStatus;
  readonly destination: NavPoint | null;
  readonly route: readonly NavPoint[];
  readonly remainingDistance: number;
  readonly destinationLabel: string | null;
  readonly adjusted: boolean;
  readonly mode: TravelMode;
  readonly instruction: string;
}

function dist(a: NavPoint, b: NavPoint): number { return Math.hypot(a.x - b.x, a.z - b.z); }

function bearingInstruction(from: NavPoint, to: NavPoint, next: NavPoint | null): string {
  if (!next) return 'Siga até ao destino';
  const ax = to.x - from.x; const az = to.z - from.z;
  const bx = next.x - to.x; const bz = next.z - to.z;
  const al = Math.hypot(ax, az) || 1;
  const bl = Math.hypot(bx, bz) || 1;
  const a1x = ax / al, a1z = az / al;
  const b1x = bx / bl, b1z = bz / bl;
  const cross = a1x * b1z - a1z * b1x;
  const dot = a1x * b1x + a1z * b1z;
  const angle = Math.atan2(cross, dot);
  const deg = Math.abs(angle * 180 / Math.PI);
  if (deg < 25) return 'Siga em frente';
  if (deg > 140) return 'Faça inversão de marcha quando possível';
  return angle > 0 ? 'Vire à direita' : 'Vire à esquerda';
}

function turnAtRoute(player: NavPoint, route: readonly NavPoint[], lookAhead = 18): string {
  if (route.length < 2) return 'Siga até ao destino';
  // find closest segment
  let bestSeg = 0; let bestD = Infinity; let bestT = 0;
  for (let i = 0; i < route.length - 1; i++) {
    const a = route[i]!; const b = route[i + 1]!;
    const abx = b.x - a.x; const abz = b.z - a.z;
    const ab2 = abx * abx + abz * abz;
    const t = ab2 <= 1e-9 ? 0 : Math.max(0, Math.min(1, ((player.x - a.x) * abx + (player.z - a.z) * abz) / ab2));
    const px = a.x + abx * t; const pz = a.z + abz * t;
    const d = Math.hypot(player.x - px, player.z - pz);
    if (d < bestD) { bestD = d; bestSeg = i; bestT = t; }
  }
  // walk forward until lookAhead
  let remaining = lookAhead;
  // distance from projection to end of current segment
  const segA = route[bestSeg]!; const segB = route[bestSeg + 1]!;
  const proj = { x: segA.x + (segB.x - segA.x) * bestT, z: segA.z + (segB.z - segA.z) * bestT };
  for (let i = bestSeg; i < route.length - 1; i++) {
    const a = i === bestSeg ? proj : route[i]!;
    const b = route[i + 1]!;
    const segLen = dist(a, b);
    if (remaining <= segLen) {
      // still on this segment, no turn yet
      if (i >= route.length - 2) return 'A aproximar-se do destino';
      // look ahead to next turn
      return bearingInstruction(a, b, route[i + 2] ?? null);
    }
    remaining -= segLen;
  }
  return 'A aproximar-se do destino';
}

export class NavigationManager {
  private readonly pedestrian: NavigationController;
  private readonly roadGraph: RoadGraph;
  private readonly config: NavigationConfiguration;
  private mode: TravelMode = 'pedestrian';
  private destination: NavPoint | null = null;
  private destinationLabel: string | null = null;
  private requested: NavPoint | null = null;
  private route: NavPoint[] = [];
  private status: NavigationStatus = 'idle';
  private adjusted = false;
  private lastRecomputeAt = 0;

  public constructor(grid: NavigationGrid, roads: readonly RoadDefinition[], halfExtent: number, config: NavigationConfiguration = DEFAULT_NAVIGATION_CONFIGURATION) {
    this.pedestrian = new NavigationController(grid, config);
    this.roadGraph = buildRoadGraph(roads, halfExtent);
    this.config = config;
  }

  public getRoadGraph(): RoadGraph { return this.roadGraph; }

  public getMode(): TravelMode { return this.mode; }

  public getState(): NavigationState {
    const base = this.mode === 'pedestrian' ? this.pedestrian.getState() : null;
    const route = this.mode === 'pedestrian' ? (base?.route ?? []) : this.route;
    const destination = this.mode === 'pedestrian' ? (base?.destination ?? null) : this.destination;
    const status = this.mode === 'pedestrian' ? (base?.status ?? 'idle') : this.status;
    const adjusted = this.mode === 'pedestrian' ? (base?.adjusted ?? false) : this.adjusted;
    const label = this.mode === 'pedestrian' ? (base?.destinationLabel ?? null) : this.destinationLabel;
    const remainingDistance = route.length > 1 ? pathLength(route as NavPoint[]) : 0;
    let instruction = 'Sem destino';
    if (status === 'arrived') instruction = 'Chegou ao destino';
    else if (status === 'blocked') instruction = 'Destino inacessível para este modo';
    else if (status === 'active') instruction = turnAtRoute(route[0] ?? {x:0,z:0}, route, this.mode === 'vehicle' ? 28 : 14);
    return { status, destination, route, remainingDistance, destinationLabel: label, adjusted, mode: this.mode, instruction };
  }

  public getDestination(): NavPoint | null {
    return this.mode === 'pedestrian' ? this.pedestrian.getDestination() : this.destination;
  }

  public getRoute(): readonly NavPoint[] {
    return this.mode === 'pedestrian' ? this.pedestrian.getRoute() : this.route;
  }

  public getStatus(): NavigationStatus {
    return this.mode === 'pedestrian' ? this.pedestrian.getStatus() : this.status;
  }

  public setDestination(destination: NavPoint | null, playerPos: NavPoint, label: string | null = null): NavigationState {
    if (!destination) { this.cancel(); return this.getState(); }
    this.destinationLabel = (label ?? '').trim() || null;
    this.requested = { x: destination.x, z: destination.z };
    if (this.mode === 'pedestrian') {
      this.pedestrian.setDestination(destination, playerPos, this.destinationLabel);
      return this.getState();
    }
    // Vehicle mode: snap destination to nearest road access.
    const snap = snapToRoad(this.roadGraph, destination);
    this.destination = { x: snap.point.x, z: snap.point.z };
    this.adjusted = dist(destination, this.destination) > 1.0;
    this.recomputeVehicle(playerPos);
    return this.getState();
  }

  public cancel(): void {
    this.destination = null;
    this.destinationLabel = null;
    this.requested = null;
    this.route = [];
    this.status = 'idle';
    this.adjusted = false;
    this.pedestrian.cancel();
  }

  public update(playerPos: NavPoint, mode: TravelMode = this.mode): NavigationState {
    const modeChanged = mode !== this.mode;
    this.mode = mode;
    if (modeChanged) {
      // Auto-switch profile and recalculate if destination exists.
      if (this.destination || this.pedestrian.getDestination()) {
        const dest = this.requested ?? this.destination ?? this.pedestrian.getDestination();
        const label = this.destinationLabel ?? this.pedestrian.getState().destinationLabel;
        if (dest) {
          this.setDestination(dest, playerPos, label);
          return this.getState();
        }
      }
      return this.getState();
    }

    if (mode === 'pedestrian') {
      this.pedestrian.update(playerPos);
      return this.getState();
    }

    if (!this.destination || (this.status !== 'active' && this.status !== 'arrived')) return this.getState();

    if (dist(playerPos, this.destination) <= this.config.arrivalDistance) {
      this.status = 'arrived';
      this.route = [playerPos, this.destination];
      return this.getState();
    }
    if (this.status === 'arrived') this.status = 'active';

    if (this.route.length < 2) { this.recomputeVehicle(playerPos); return this.getState(); }

    const deviation = distanceToPolyline(playerPos, this.route);
    const now = performance.now();
    if (deviation > Math.max(this.config.rerouteDistance, 6) && (now - this.lastRecomputeAt) > 1200) {
      this.recomputeVehicle(playerPos);
    } else {
      this.trimPassed(playerPos);
    }
    return this.getState();
  }

  private recomputeVehicle(playerPos: NavPoint): void {
    if (!this.destination) return;
    this.lastRecomputeAt = performance.now();
    const path = findRoadPath(this.roadGraph, playerPos, this.destination);
    if (!path || path.length < 2) {
      this.route = [];
      this.status = 'blocked';
      return;
    }
    this.route = path;
    this.status = dist(playerPos, this.destination) <= this.config.arrivalDistance ? 'arrived' : 'active';
  }

  private trimPassed(playerPos: NavPoint): void {
    if (this.route.length <= 2) return;
    let bestSeg = 0;
    let bestDist = Number.POSITIVE_INFINITY;
    for (let i = 0; i < this.route.length - 1; i += 1) {
      const a = this.route[i]!;
      const b = this.route[i + 1]!;
      const abx = b.x - a.x;
      const abz = b.z - a.z;
      const ab2 = abx * abx + abz * abz;
      const t = ab2 <= 1e-9 ? 0 : Math.max(0, Math.min(1, ((playerPos.x - a.x) * abx + (playerPos.z - a.z) * abz) / ab2));
      const px = a.x + abx * t;
      const pz = a.z + abz * t;
      const d = Math.hypot(playerPos.x - px, playerPos.z - pz);
      if (d < bestDist) { bestDist = d; bestSeg = i; }
    }
    if (bestSeg > 0) this.route = [playerPos, ...this.route.slice(bestSeg + 1)];
    else this.route[0] = { ...playerPos };
  }
}

function distanceToPolyline(point: NavPoint, poly: readonly NavPoint[]): number {
  if (poly.length === 0) return Number.POSITIVE_INFINITY;
  if (poly.length === 1) return Math.hypot(point.x - poly[0]!.x, point.z - poly[0]!.z);
  let best = Number.POSITIVE_INFINITY;
  for (let i = 0; i < poly.length - 1; i += 1) {
    const a = poly[i]!;
    const b = poly[i + 1]!;
    const abx = b.x - a.x;
    const abz = b.z - a.z;
    const ab2 = abx * abx + abz * abz;
    const t = ab2 <= 1e-9 ? 0 : Math.max(0, Math.min(1, ((point.x - a.x) * abx + (point.z - a.z) * abz) / ab2));
    const px = a.x + abx * t;
    const pz = a.z + abz * t;
    best = Math.min(best, Math.hypot(point.x - px, point.z - pz));
  }
  return best;
}
