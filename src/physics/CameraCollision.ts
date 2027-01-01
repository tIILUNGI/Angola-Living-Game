export interface Vec3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** Axis-aligned 3D box used as a camera occluder (buildings, kiosks...). */
export interface Aabb3D {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export interface CameraOcclusionOptions {
  /** The occluder boxes are inflated by this margin (metres). */
  readonly padding?: number;
  /** The camera stops this far before the hit point (metres). */
  readonly margin?: number;
}

export interface CameraOcclusionResult {
  readonly position: Vec3;
  readonly hit: boolean;
  /** Fraction of the requested target→desired distance that remains free. */
  readonly distanceRatio: number;
}

/**
 * Slab test for the segment origin → target against an inflated AABB.
 * Returns the fraction [0, 1] where the segment first enters the box, or null
 * when it does not hit. When the origin is already inside the box, returns 0.
 */
export function segmentAabbEntryRatio(
  origin: Vec3,
  target: Vec3,
  box: Aabb3D,
  padding = 0,
): number | null {
  const dirX = target.x - origin.x;
  const dirY = target.y - origin.y;
  const dirZ = target.z - origin.z;

  const mins = [box.minX - padding, box.minY - padding, box.minZ - padding];
  const maxs = [box.maxX + padding, box.maxY + padding, box.maxZ + padding];
  const origins = [origin.x, origin.y, origin.z];
  const dirs = [dirX, dirY, dirZ];

  let tMin = 0;
  let tMax = 1;

  for (let axis = 0; axis < 3; axis += 1) {
    const o = origins[axis];
    const d = dirs[axis];
    const min = mins[axis];
    const max = maxs[axis];

    if (Math.abs(d) < 1e-12) {
      if (o < min || o > max) {
        return null;
      }
      continue;
    }

    let t1 = (min - o) / d;
    let t2 = (max - o) / d;
    if (t1 > t2) {
      const swap = t1;
      t1 = t2;
      t2 = swap;
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) {
      return null;
    }
  }

  return tMax < 0 || tMin > 1 ? null : Math.max(0, tMin);
}

/** True when `point` lies inside the box (optionally inflated by `padding`). */
export function pointInsideAabb(point: Vec3, box: Aabb3D, padding = 0): boolean {
  return (
    point.x >= box.minX - padding &&
    point.x <= box.maxX + padding &&
    point.y >= box.minY - padding &&
    point.y <= box.maxY + padding &&
    point.z >= box.minZ - padding &&
    point.z <= box.maxZ + padding
  );
}

/**
 * Pulls the camera in front of the nearest occluder between the follow target
 * and the desired camera position. Returns the desired position unchanged when
 * nothing blocks the view.
 *
 * Occluders that already contain the follow target are skipped: they cannot
 * occlude the view from the target's own position, and letting the slab test
 * return entry ratio 0 for them would collapse the camera onto the character
 * (for example when the follow target is above a building volume, on a walkable
 * roof/terrace or any other elevated floor).
 */
export function resolveCameraOcclusion(
  target: Vec3,
  desired: Vec3,
  occluders: readonly Aabb3D[],
  options: CameraOcclusionOptions = {},
): CameraOcclusionResult {
  const padding = options.padding ?? 0.25;
  const margin = options.margin ?? 0.08;
  const dx = desired.x - target.x;
  const dy = desired.y - target.y;
  const dz = desired.z - target.z;
  const totalDistance = Math.hypot(dx, dy, dz);

  if (totalDistance < 1e-6 || occluders.length === 0) {
    return { position: desired, hit: false, distanceRatio: 1 };
  }

  let nearestRatio = 1;
  let hit = false;
  for (const box of occluders) {
    if (pointInsideAabb(target, box, padding)) continue;
    const entry = segmentAabbEntryRatio(target, desired, box, padding);
    if (entry !== null && entry < nearestRatio) {
      nearestRatio = entry;
      hit = true;
    }
  }

  if (!hit) {
    return { position: desired, hit: false, distanceRatio: 1 };
  }

  const blockedDistance = nearestRatio * totalDistance;
  const safeDistance = Math.max(0, blockedDistance - margin);
  const ratio = safeDistance / totalDistance;
  return {
    position: {
      x: target.x + dx * ratio,
      y: target.y + dy * ratio,
      z: target.z + dz * ratio,
    },
    hit: true,
    distanceRatio: ratio,
  };
}
