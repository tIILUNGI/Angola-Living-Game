import {
  computeRoadLayout,
  type OrientedBox,
  type RoadDefinition,
} from '../../environment/roads/RoadLayout';
import type { Rect } from '../../world/WorldCoordinates';

/** Stage 5.3 driving surfaces. */
export type VehicleSurface = 'asphalt' | 'dirt' | 'sand' | 'grass' | 'sidewalk' | 'wetRoad';

export interface SurfaceProfile {
  readonly id: VehicleSurface;
  readonly label: string;
  /** Lateral grip multiplier (1 = dry asphalt). */
  readonly grip: number;
  /** Rolling resistance multiplier. */
  readonly rollingResistance: number;
  /** Braking efficiency multiplier. */
  readonly braking: number;
  /** Drift tendency multiplier (>1 = rear slides more easily). */
  readonly drift: number;
}

/**
 * Handling profile per surface. Values are multipliers applied on top of the
 * vehicle's own configuration, so every vehicle reacts consistently.
 */
export const SURFACE_PROFILES: Readonly<Record<VehicleSurface, SurfaceProfile>> = {
  asphalt: { id: 'asphalt', label: 'Asfalto', grip: 1.0, rollingResistance: 1.0, braking: 1.0, drift: 1.0 },
  wetRoad: { id: 'wetRoad', label: 'Asfalto húmido', grip: 0.74, rollingResistance: 1.05, braking: 0.78, drift: 1.28 },
  dirt: { id: 'dirt', label: 'Terra batida', grip: 0.8, rollingResistance: 1.6, braking: 0.76, drift: 1.2 },
  sand: { id: 'sand', label: 'Areia', grip: 0.62, rollingResistance: 2.3, braking: 0.66, drift: 1.35 },
  grass: { id: 'grass', label: 'Relva', grip: 0.7, rollingResistance: 1.9, braking: 0.7, drift: 1.15 },
  sidewalk: { id: 'sidewalk', label: 'Passeio', grip: 0.86, rollingResistance: 1.3, braking: 0.85, drift: 1.05 },
};

export function getSurfaceProfile(surface: VehicleSurface): SurfaceProfile {
  return SURFACE_PROFILES[surface] ?? SURFACE_PROFILES.asphalt;
}

interface SurfaceRectEntry {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
  readonly surface: VehicleSurface;
  readonly priority: number;
  /** Asphalt pieces can become wetRoad when the map is wet. */
  readonly wetCapable: boolean;
}

interface SurfaceObbEntry {
  readonly box: OrientedBox;
  readonly surface: VehicleSurface;
  readonly priority: number;
  readonly wetCapable: boolean;
  readonly bound: Rect;
}

function pointInRect(x: number, z: number, r: { minX: number; maxX: number; minZ: number; maxZ: number }): boolean {
  return x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ;
}

function pointInOriented(x: number, z: number, box: OrientedBox): boolean {
  const dx = x - box.centerX;
  const dz = z - box.centerZ;
  const cos = Math.cos(box.yaw);
  const sin = Math.sin(box.yaw);
  // local +Z along the segment direction, local +X across the road.
  const lx = dx * cos - dz * sin;
  const lz = dx * sin + dz * cos;
  return Math.abs(lx) <= box.width / 2 && Math.abs(lz) <= box.length / 2;
}

function orientedBound(box: OrientedBox): Rect {
  const cos = Math.abs(Math.cos(box.yaw));
  const sin = Math.abs(Math.sin(box.yaw));
  const hx = (box.width * cos + box.length * sin) / 2;
  const hz = (box.width * sin + box.length * cos) / 2;
  return { minX: box.centerX - hx, maxX: box.centerX + hx, minZ: box.centerZ - hz, maxZ: box.centerZ + hz };
}

/** Maps real Prenda geography (roads, sidewalks, plaza, ground patches) to driving surfaces. */
export class SurfaceMap {
  private readonly rects: SurfaceRectEntry[] = [];
  private readonly obbs: SurfaceObbEntry[] = [];
  private wet = false;

  public addRect(rect: Rect, surface: VehicleSurface, priority: number, wetCapable = false): void {
    this.rects.push({ ...rect, surface, priority, wetCapable });
  }

  public addOriented(box: OrientedBox, surface: VehicleSurface, priority: number, wetCapable = false): void {
    this.obbs.push({ box, surface, priority, wetCapable, bound: orientedBound(box) });
  }

  /** Wet roads overlay (asphalt becomes wetRoad). */
  public setWet(wet: boolean): void {
    this.wet = wet;
  }

  public isWet(): boolean {
    return this.wet;
  }

  public get entryCount(): number {
    return this.rects.length + this.obbs.length;
  }

  public sample(x: number, z: number): VehicleSurface {
    let best: SurfaceRectEntry | SurfaceObbEntry | null = null;
    for (const r of this.rects) {
      if (r.priority <= (best?.priority ?? -1)) continue;
      if (pointInRect(x, z, r)) best = r;
    }
    for (const o of this.obbs) {
      if (o.priority <= (best?.priority ?? -1)) continue;
      if (x < o.bound.minX || x > o.bound.maxX || z < o.bound.minZ || z > o.bound.maxZ) continue;
      if (pointInOriented(x, z, o.box)) best = o;
    }
    if (!best) return 'dirt';
    if (this.wet && best.wetCapable) return 'wetRoad';
    return best.surface;
  }
}

const GROUND_PATCH_SURFACE: Readonly<Record<string, VehicleSurface>> = {
  grass: 'grass',
  soil: 'dirt',
  gravel: 'dirt',
  sand: 'sand',
};

export interface SurfaceMapSource {
  readonly roads: readonly RoadDefinition[];
  readonly halfExtent: number;
  readonly groundPatches?: readonly { readonly material: string; readonly rect: Rect }[];
  readonly plazaBounds?: Rect;
}

/**
 * Builds the surface map from the same data that renders the district:
 * road layout (asphalt/sidewalks, including oriented polyline roads), the
 * raised plaza slab and the urbanism ground patches (grass/soil/gravel).
 * Everything outside those areas is Luanda's bare dirt ground.
 */
export function buildSurfaceMap(source: SurfaceMapSource): SurfaceMap {
  const map = new SurfaceMap();
  const layout = computeRoadLayout(source.roads, source.halfExtent);

  for (const patch of source.groundPatches ?? []) {
    const surface = GROUND_PATCH_SURFACE[patch.material] ?? 'dirt';
    map.addRect(patch.rect, surface, 2);
  }

  for (const piece of layout.asphalt) {
    if (piece.oriented) map.addOriented(piece.oriented, 'asphalt', 1, true);
    else map.addRect(piece.rect, 'asphalt', 1, true);
  }

  for (const piece of layout.sidewalks) {
    if (piece.oriented) map.addOriented(piece.oriented, 'sidewalk', 3);
    else map.addRect(piece.rect, 'sidewalk', 3);
  }

  if (source.plazaBounds) {
    map.addRect(source.plazaBounds, 'sidewalk', 3);
  }

  return map;
}
