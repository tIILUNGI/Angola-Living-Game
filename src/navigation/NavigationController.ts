import type { NavigationConfiguration } from './NavigationConfiguration';
import { DEFAULT_NAVIGATION_CONFIGURATION } from './NavigationConfiguration';
import { NavigationGrid } from './NavigationGrid';
import { findPath, pathLength } from './Pathfinding';
import type { NavPoint, NavigationStatus } from './NavigationTypes';

export interface NavigationState {
  readonly status: NavigationStatus;
  readonly destination: NavPoint | null;
  readonly route: readonly NavPoint[];
  /** Length of the remaining route in metres (0 when there is no route). */
  readonly remainingDistance: number;
  /** Human-readable name of the chosen destination, when known. */
  readonly destinationLabel: string | null;
  /** True when the requested point was not walkable and was moved to the nearest approach point. */
  readonly adjusted: boolean;
}

function dist(a: NavPoint, b: NavPoint): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

function distanceToPolyline(point: NavPoint, poly: readonly NavPoint[]): number {
  if (poly.length === 0) return Number.POSITIVE_INFINITY;
  if (poly.length === 1) return dist(point, poly[0]);
  let best = Number.POSITIVE_INFINITY;
  for (let i = 0; i < poly.length - 1; i += 1) {
    const a = poly[i];
    const b = poly[i + 1];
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

export class NavigationController {
  private readonly grid: NavigationGrid;
  private readonly config: NavigationConfiguration;
  private destination: NavPoint | null = null;
  private route: NavPoint[] = [];
  private status: NavigationStatus = 'idle';
  private label: string | null = null;
  /** Point the caller asked for (before resolving to a walkable approach point). */
  private requested: NavPoint | null = null;
  private adjusted = false;

  public constructor(grid: NavigationGrid, config: NavigationConfiguration = DEFAULT_NAVIGATION_CONFIGURATION) {
    this.grid = grid;
    this.config = config;
  }

  public getState(): NavigationState {
    return {
      status: this.status,
      destination: this.destination,
      route: this.route,
      remainingDistance: this.route.length > 1 ? pathLength(this.route) : 0,
      destinationLabel: this.label,
      adjusted: this.adjusted,
    };
  }

  public getDestination(): NavPoint | null {
    return this.destination;
  }

  public getRoute(): readonly NavPoint[] {
    return this.route;
  }

  public getStatus(): NavigationStatus {
    return this.status;
  }

  public setDestination(destination: NavPoint | null, playerPos: NavPoint, label: string | null = null): NavigationState {
    if (!destination) {
      this.cancel();
      return this.getState();
    }
    const trimmed = label?.trim() ?? '';
    this.label = trimmed.length > 0 ? trimmed : null;
    this.requested = { x: destination.x, z: destination.z };
    this.adjusted = false;
    if (!this.grid.isInside(destination.x, destination.z)) {
      this.destination = { ...destination };
      this.route = [];
      this.status = 'blocked';
      return this.getState();
    }
    this.destination = { ...destination };
    this.recompute(playerPos);
    return this.getState();
  }

  public cancel(): void {
    this.destination = null;
    this.route = [];
    this.status = 'idle';
    this.label = null;
    this.requested = null;
    this.adjusted = false;
  }

  public update(playerPos: NavPoint): NavigationState {
    if (!this.destination || (this.status !== 'active' && this.status !== 'arrived')) {
      return this.getState();
    }

    if (dist(playerPos, this.destination) <= this.config.arrivalDistance) {
      this.status = 'arrived';
      this.route = [playerPos, this.destination];
      return this.getState();
    }

    if (this.status === 'arrived') {
      // left destination area after arrival; resume active if destination still set
      this.status = 'active';
    }

    if (this.route.length < 2) {
      this.recompute(playerPos);
      return this.getState();
    }

    const deviation = distanceToPolyline(playerPos, this.route);
    if (deviation > this.config.rerouteDistance) {
      this.recompute(playerPos);
    } else {
      // trim route points already passed
      this.trimPassed(playerPos);
    }
    return this.getState();
  }

  private recompute(playerPos: NavPoint): void {
    if (!this.destination) return;
    const goal = this.destination;
    const path = findPath(this.grid, playerPos, goal);
    if (!path || path.length < 2) {
      // No walkable route from the player to the requested point.
      this.route = [];
      this.status = 'blocked';
      this.adjusted = this.requested ? dist(this.requested, this.destination) > 0.01 : false;
      return;
    }
    if (this.grid.isWalkableWorld(goal.x, goal.z)) {
      // The requested point is walkable: arrive exactly at it, not at the
      // centre of its navigation cell.
      path[path.length - 1] = { ...goal };
      this.route = path;
    } else {
      // Requested point lies inside an obstacle/off-grid: the route's last
      // waypoint is the resolved walkable approach point. Arrival, distance
      // and the destination pin all use that resolved point.
      this.route = path;
      const resolved = path[path.length - 1];
      this.destination = { x: resolved.x, z: resolved.z };
    }
    this.adjusted = this.requested ? dist(this.requested, this.destination) > 0.01 : false;
    this.status = dist(playerPos, this.destination) <= this.config.arrivalDistance ? 'arrived' : 'active';
  }

  private trimPassed(playerPos: NavPoint): void {
    if (this.route.length <= 2) return;
    // keep current segment: find closest segment index
    let bestSeg = 0;
    let bestDist = Number.POSITIVE_INFINITY;
    for (let i = 0; i < this.route.length - 1; i += 1) {
      const a = this.route[i];
      const b = this.route[i + 1];
      const abx = b.x - a.x;
      const abz = b.z - a.z;
      const ab2 = abx * abx + abz * abz;
      const t = ab2 <= 1e-9 ? 0 : Math.max(0, Math.min(1, ((playerPos.x - a.x) * abx + (playerPos.z - a.z) * abz) / ab2));
      const px = a.x + abx * t;
      const pz = a.z + abz * t;
      const d = Math.hypot(playerPos.x - px, playerPos.z - pz);
      if (d < bestDist) {
        bestDist = d;
        bestSeg = i;
      }
    }
    if (bestSeg > 0) {
      this.route = [playerPos, ...this.route.slice(bestSeg + 1)];
    } else {
      this.route[0] = { ...playerPos };
    }
  }
}
