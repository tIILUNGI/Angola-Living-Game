/**
 * Coordinate conventions for ANGOLA LIFE:
 *   1 Three.js unit = 1 metre.
 *   +X = east, -X = west, +Z = south, -Z = north, +Y = up.
 *   The playable district is a 120 x 120 m square: X and Z in [-60, +60].
 *
 * Models (buildings, stalls, vehicles) use local +Z as their front facade.
 * `facingToYaw` rotates that local +Z toward the requested world direction.
 */
export type Facing = 'north' | 'south' | 'east' | 'west';

export interface Rect {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export interface Point2 {
  readonly x: number;
  readonly z: number;
}

/** Rotation around Y that turns local +Z toward the facing direction. */
export function facingToYaw(facing: Facing): number {
  switch (facing) {
    case 'south':
      return 0;
    case 'east':
      return Math.PI / 2;
    case 'north':
      return Math.PI;
    case 'west':
      return -Math.PI / 2;
  }
}

/**
 * World-space axis-aligned footprint of a building defined by its local
 * width (along the facade), depth (facade to back) and facing direction.
 */
export function footprintFor(
  center: Point2,
  width: number,
  depth: number,
  facing: Facing,
): Rect {
  const swap = facing === 'east' || facing === 'west';
  const halfX = (swap ? depth : width) / 2;
  const halfZ = (swap ? width : depth) / 2;
  return {
    minX: center.x - halfX,
    maxX: center.x + halfX,
    minZ: center.z - halfZ,
    maxZ: center.z + halfZ,
  };
}

export function rectWidth(rect: Rect): number {
  return rect.maxX - rect.minX;
}

export function rectDepth(rect: Rect): number {
  return rect.maxZ - rect.minZ;
}

export function rectArea(rect: Rect): number {
  return Math.max(0, rectWidth(rect)) * Math.max(0, rectDepth(rect));
}

export function rectCenter(rect: Rect): Point2 {
  return { x: (rect.minX + rect.maxX) / 2, z: (rect.minZ + rect.maxZ) / 2 };
}

export function pointInRect(x: number, z: number, rect: Rect): boolean {
  return x >= rect.minX && x <= rect.maxX && z >= rect.minZ && z <= rect.maxZ;
}

/** True when two rectangles overlap with a strictly positive area. */
export function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.minX < b.maxX && a.maxX > b.minX && a.minZ < b.maxZ && a.maxZ > b.minZ;
}

/** Overlap area; 0 when the rectangles only touch or are disjoint. */
export function overlapArea(a: Rect, b: Rect): number {
  const w = Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX);
  const d = Math.min(a.maxZ, b.maxZ) - Math.max(a.minZ, b.minZ);
  return w > 0 && d > 0 ? w * d : 0;
}

export function expandRect(rect: Rect, margin: number): Rect {
  return {
    minX: rect.minX - margin,
    maxX: rect.maxX + margin,
    minZ: rect.minZ - margin,
    maxZ: rect.maxZ + margin,
  };
}

export function rectInside(rect: Rect, bounds: Rect): boolean {
  return (
    rect.minX >= bounds.minX &&
    rect.maxX <= bounds.maxX &&
    rect.minZ >= bounds.minZ &&
    rect.maxZ <= bounds.maxZ
  );
}

export function clampToRect(x: number, z: number, rect: Rect): Point2 {
  return {
    x: Math.min(rect.maxX, Math.max(rect.minX, x)),
    z: Math.min(rect.maxZ, Math.max(rect.minZ, z)),
  };
}

export function distance2D(a: Point2, b: Point2): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}
