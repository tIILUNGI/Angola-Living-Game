export interface MapPoint {
  readonly x: number;
  readonly y: number;
}

export interface MapProjectionOptions {
  readonly worldSize: number;
  readonly canvasSize: number;
  readonly padding?: number;
}

export interface MinimapTransform {
  readonly centerX: number;
  readonly centerZ: number;
  readonly rotation: number; // radians, 0 = north up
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
 * Rotating minimap: world point relative to player center, rotated so the
 * player's facing direction points up.
 *
 * Player facingYaw is the world yaw where local +Z = facing direction.
 * World forward for facingYaw is (sin(yaw), cos(yaw)) in (x,z).
 * We want that vector to map to screen-up (negative y).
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
  // Rotated coordinates where "up" is the player's facing direction.
  // facing direction in world = (sin(rot), cos(rot)).
  // forward component = dx*sin(rot) + dz*cos(rot)
  // right component = dx*cos(rot) - dz*sin(rot)
  // screen: x = center + right*scale, y = center - forward*scale
  const forward = dx * Math.sin(transform.rotation) + dz * Math.cos(transform.rotation);
  const right = dx * Math.cos(transform.rotation) - dz * Math.sin(transform.rotation);
  const scale = ((canvasSize / 2) * 0.9 * transform.zoom) / worldRadius;
  return {
    x: canvasSize / 2 + right * scale,
    y: canvasSize / 2 - forward * scale,
  };
}
