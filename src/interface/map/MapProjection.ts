export interface MapPoint {
  readonly x: number;
  readonly y: number;
}

export interface MapProjectionOptions {
  readonly worldSize: number;
  readonly canvasSize: number;
  readonly padding?: number;
}

/**
 * Minimap transform (heading-up / rotating).
 * The player stays at the centre and the map rotates so the player's facing
 * direction points up. `rotation` is the smoothed player facing yaw in the
 * world convention: facing = (sin(rotation), cos(rotation)) in (x,z), so
 * rotation = PI means facing north (-Z), PI/2 east (+X), 0 south (+Z).
 */
export interface MinimapTransform {
  readonly centerX: number;
  readonly centerZ: number;
  /** Smoothed player facing yaw (radians, world convention). */
  readonly rotation: number;
  readonly zoom: number;
}

/**
 * World (x,z) to north-up map pixel coordinates.
 * World: +X east, -X west, +Z south, -Z north.
 * Map: +x right (east), +y down (south), so north (-Z) is up.
 */
export function worldToMap(
  worldX: number,
  worldZ: number,
  options: MapProjectionOptions,
  pan: MapPoint = { x: 0, y: 0 },
  zoom = 1,
): MapPoint {
  const size = options.worldSize;
  const canvas = options.canvasSize;
  const padding = options.padding ?? 0;
  const usable = canvas - padding * 2;
  const scale = (usable / size) * zoom;
  return {
    x: padding + usable / 2 + worldX * scale + pan.x,
    y: padding + usable / 2 + worldZ * scale + pan.y,
  };
}

export function mapToWorld(
  mapX: number,
  mapY: number,
  options: MapProjectionOptions,
  pan: MapPoint = { x: 0, y: 0 },
  zoom = 1,
): { x: number; z: number } {
  const size = options.worldSize;
  const canvas = options.canvasSize;
  const padding = options.padding ?? 0;
  const usable = canvas - padding * 2;
  const scale = (usable / size) * zoom;
  return {
    x: (mapX - padding - usable / 2 - pan.x) / scale,
    z: (mapY - padding - usable / 2 - pan.y) / scale,
  };
}

/**
 * Heading-up (rotating) minimap projection.
 *
 * The player's facing direction becomes screen-up. World axes remain:
 * +X east, +Z south, -Z north. Facing vector for yaw r is (sin r, cos r).
 *
 * forward (along facing, maps to screen-up)  =  dx*sin(r) + dz*cos(r)
 * right   (player's right, maps to screen-right) = -dx*cos(r) + dz*sin(r)
 *
 * Derivation: right of facing (sin r, cos r) in screen coords (x right, z down)
 * is a 90° clockwise rotation: (-cos r, sin r). The previous buggy form used
 * (cos r, -sin r) which mirrored the horizontal axis.
 */
export function worldToMinimap(
  worldX: number,
  worldZ: number,
  transform: MinimapTransform,
  canvasSize: number,
  worldRadius: number,
): MapPoint {
  const dx = worldX - transform.centerX;
  const dz = worldZ - transform.centerZ;
  const r = transform.rotation;
  const forward = dx * Math.sin(r) + dz * Math.cos(r);
  const right = -dx * Math.cos(r) + dz * Math.sin(r);
  const scale = ((canvasSize / 2) * 0.9 * transform.zoom) / worldRadius;
  return {
    x: canvasSize / 2 + right * scale,
    y: canvasSize / 2 - forward * scale,
  };
}

/**
 * Screen angle (radians, clockwise-positive, 0 = up) for the geographic north
 * indicator on a heading-up minimap.
 *
 * World north is (dx=0, dz=-1). Under heading-up rotation r:
 *   forward = dx*sin(r) + dz*cos(r) = -cos(r)
 *   right   = -dx*cos(r) + dz*sin(r) = -sin(r)
 * Screen delta = (right, -forward) = (-sin(r), cos(r)).
 * Angle from up (0=up, clockwise positive): atan2(-sin(r), -cos(r)) = r + PI.
 */
export function minimapNorthIndicatorAngle(rotation: number): number {
  return normalizeAngle(rotation + Math.PI);
}

/** Shortest signed angular difference a-b in [-PI, PI]. */
export function angleDifference(a: number, b: number): number {
  return normalizeAngle(a - b);
}

/** Normalizes an angle to [-PI, PI]. */
export function normalizeAngle(angle: number): number {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

/**
 * Smoothly interpolates a rotation angle toward a target using shortest-arc
 * interpolation. `rate` is the exponential smoothing rate (1/s), `dt` seconds.
 */
export function smoothAngle(current: number, target: number, rate: number, dt: number): number {
  if (dt <= 0) return normalizeAngle(current);
  const delta = angleDifference(target, current);
  const t = 1 - Math.exp(-rate * Math.max(0, dt));
  return normalizeAngle(current + delta * t);
}

/**
 * Canvas rotation (radians, clockwise-positive because +y is south/down) that
 * turns an up-pointing arrow into the player's facing direction on a north-up
 * map (expanded map and minimap alike).
 *
 * facingYaw uses the player convention: facing = (sin yaw, cos yaw) in (x, z),
 * so yaw = π is north, π/2 east, 0 south, -π/2 west.
 * rotation = π - yaw: north → 0 (up), east → π/2 (right), south → π (down),
 * west → -π/2 (left).
 */
export function playerArrowRotation(facingYaw: number): number {
  return Math.PI - facingYaw;
}
