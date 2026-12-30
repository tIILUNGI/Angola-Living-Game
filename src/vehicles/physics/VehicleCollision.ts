import type { BoxCollider, CircleCollider, StaticCollisionWorld } from '../../physics/StaticCollisionWorld';

/** Oriented bounding box of a vehicle footprint on the XZ plane. */
export interface VehicleObb {
  x: number;
  z: number;
  yaw: number;
  halfWidth: number;
  halfLength: number;
}

export type ColliderType = 'building' | 'wall' | 'pole' | 'vehicle' | 'prop' | 'bounds' | 'obstacle';

/** Where the obstacle sits relative to the car (normal points obstacle -> car). */
export type ImpactZone = 'front' | 'rear' | 'left' | 'right' | 'angled';

export interface ObbContact {
  readonly normalX: number;
  readonly normalZ: number;
  readonly penetration: number;
  readonly pointX: number;
  readonly pointZ: number;
  readonly colliderId: string;
  readonly colliderType: ColliderType;
}

export interface ObbResolution {
  readonly x: number;
  readonly z: number;
  readonly contacts: ObbContact[];
}

interface CollisionWorldLike {
  readonly groundY?: number;
  readonly halfExtent?: number;
  getBoxes?: () => readonly BoxCollider[];
  getCircles?: () => readonly CircleCollider[];
}

const EPS = 1e-4;
const MAX_PASSES = 4;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function obbAxes(yaw: number): { leftX: number; leftZ: number; forwardX: number; forwardZ: number } {
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  // Local +X is the car's left side, local +Z is forward (matches model/physics).
  return { leftX: cos, leftZ: -sin, forwardX: sin, forwardZ: cos };
}

export function obbToWorld(obb: VehicleObb, lx: number, lz: number): { x: number; z: number } {
  const { leftX, leftZ, forwardX, forwardZ } = obbAxes(obb.yaw);
  return { x: obb.x + leftX * lx + forwardX * lz, z: obb.z + leftZ * lx + forwardZ * lz };
}

export function worldToObb(obb: VehicleObb, wx: number, wz: number): { lx: number; lz: number } {
  const { leftX, leftZ, forwardX, forwardZ } = obbAxes(obb.yaw);
  const dx = wx - obb.x;
  const dz = wz - obb.z;
  return { lx: dx * leftX + dz * leftZ, lz: dx * forwardX + dz * forwardZ };
}

/** World-space AABB half extents of the rotated footprint. */
export function obbWorldExtents(obb: VehicleObb): { ex: number; ez: number } {
  const cos = Math.abs(Math.cos(obb.yaw));
  const sin = Math.abs(Math.sin(obb.yaw));
  return {
    ex: obb.halfWidth * cos + obb.halfLength * sin,
    ez: obb.halfWidth * sin + obb.halfLength * cos,
  };
}

function colliderTypeOf(id: string): ColliderType {
  const s = id.toLowerCase();
  if (s.startsWith('edificio') || s.includes('building') || s.includes('hospital') || s.includes('supermercado')) return 'building';
  if (s.includes('muro') || s.includes('wall') || s.includes('cerca') || s.includes('vedacao') || s.includes('quintal')) return 'wall';
  if (s.includes('poste') || s.includes('lamp') || s.includes('tree') || s.includes('arvore') || s.includes('tronco') || s.includes('bollard') || s.includes('baliza')) return 'pole';
  if (s.includes('vehicle')) return 'vehicle';
  return 'prop';
}

interface RawContact {
  normalX: number;
  normalZ: number;
  penetration: number;
  pointX: number;
  pointZ: number;
  colliderId: string;
  colliderType: ColliderType;
}

/** SAT test of an OBB against an axis-aligned box. Returns contact normal box -> OBB. */
export function obbVsAabb(obb: VehicleObb, box: BoxCollider): RawContact | null {
  const { leftX, leftZ, forwardX, forwardZ } = obbAxes(obb.yaw);
  const bx = (box.minX + box.maxX) * 0.5;
  const bz = (box.minZ + box.maxZ) * 0.5;
  const bhx = (box.maxX - box.minX) * 0.5;
  const bhz = (box.maxZ - box.minZ) * 0.5;
  const dx = obb.x - bx;
  const dz = obb.z - bz;

  // Quick broad-phase reject.
  const radius = Math.hypot(obb.halfWidth, obb.halfLength);
  if (Math.abs(dx) > bhx + radius + 0.1 || Math.abs(dz) > bhz + radius + 0.1) return null;

  const axes: readonly [number, number][] = [
    [1, 0],
    [0, 1],
    [leftX, leftZ],
    [forwardX, forwardZ],
  ];
  let minOverlap = Infinity;
  let nx = 0;
  let nz = 0;
  for (const [ax, az] of axes) {
    const dist = Math.abs(dx * ax + dz * az);
    const ra = bhx * Math.abs(ax) + bhz * Math.abs(az);
    const rb = obb.halfWidth * Math.abs(leftX * ax + leftZ * az) + obb.halfLength * Math.abs(forwardX * ax + forwardZ * az);
    const overlap = ra + rb - dist;
    if (overlap <= 0) return null;
    if (overlap < minOverlap) {
      minOverlap = overlap;
      const sign = dx * ax + dz * az >= 0 ? 1 : -1;
      nx = ax * sign;
      nz = az * sign;
    }
  }

  // Support point of the OBB toward the obstacle (approximate contact point).
  const sl = leftX * nx + leftZ * nz;
  const sf = forwardX * nx + forwardZ * nz;
  const pointX = obb.x - leftX * obb.halfWidth * Math.sign(sl) - forwardX * obb.halfLength * Math.sign(sf);
  const pointZ = obb.z - leftZ * obb.halfWidth * Math.sign(sl) - forwardZ * obb.halfLength * Math.sign(sf);
  return {
    normalX: nx,
    normalZ: nz,
    penetration: minOverlap,
    pointX,
    pointZ,
    colliderId: box.id,
    colliderType: colliderTypeOf(box.id),
  };
}

/** Circle (pole/tree) vs OBB. Returns contact normal circle -> OBB. */
export function obbVsCircle(obb: VehicleObb, circle: CircleCollider): RawContact | null {
  const { leftX, leftZ, forwardX, forwardZ } = obbAxes(obb.yaw);
  const dx = circle.x - obb.x;
  const dz = circle.z - obb.z;
  const lx = dx * leftX + dz * leftZ;
  const lz = dx * forwardX + dz * forwardZ;
  const clx = clamp(lx, -obb.halfWidth, obb.halfWidth);
  const clz = clamp(lz, -obb.halfLength, obb.halfLength);
  const ddx = lx - clx;
  const ddz = lz - clz;
  const d2 = ddx * ddx + ddz * ddz;
  const r = circle.radius;
  if (d2 >= r * r) return null;

  let nlx: number;
  let nlz: number;
  let penetration: number;
  if (d2 > 1e-10) {
    const dist = Math.sqrt(d2);
    nlx = ddx / dist; // local direction from closest box point to circle centre
    nlz = ddz / dist;
    penetration = r - dist;
  } else {
    // Circle centre is inside the footprint: exit through the nearest face.
    const px = obb.halfWidth - Math.abs(lx);
    const pz = obb.halfLength - Math.abs(lz);
    if (px < pz) {
      nlx = lx >= 0 ? 1 : -1;
      nlz = 0;
      penetration = r + px;
    } else {
      nlx = 0;
      nlz = lz >= 0 ? 1 : -1;
      penetration = r + pz;
    }
  }
  // Push the OBB away from the circle: normal = -(local direction) in world space.
  const normalX = -(leftX * nlx + forwardX * nlz);
  const normalZ = -(leftZ * nlx + forwardZ * nlz);
  const pointLocalX = d2 > 1e-10 ? clx : lx;
  const pointLocalZ = d2 > 1e-10 ? clz : lz;
  const pointX = obb.x + leftX * pointLocalX + forwardX * pointLocalZ;
  const pointZ = obb.z + leftZ * pointLocalX + forwardZ * pointLocalZ;
  return {
    normalX,
    normalZ,
    penetration,
    pointX,
    pointZ,
    colliderId: circle.id,
    colliderType: colliderTypeOf(circle.id),
  };
}

/** District bounds contact (square playable area). */
export function obbVsBounds(obb: VehicleObb, halfExtent: number): RawContact | null {
  const { ex, ez } = obbWorldExtents(obb);
  const limit = halfExtent - 0.02;
  if (obb.x - ex < -limit) {
    return { normalX: 1, normalZ: 0, penetration: -limit - (obb.x - ex), pointX: obb.x - ex, pointZ: obb.z, colliderId: 'world-bounds', colliderType: 'bounds' };
  }
  if (obb.x + ex > limit) {
    return { normalX: -1, normalZ: 0, penetration: obb.x + ex - limit, pointX: obb.x + ex, pointZ: obb.z, colliderId: 'world-bounds', colliderType: 'bounds' };
  }
  if (obb.z - ez < -limit) {
    return { normalX: 0, normalZ: 1, penetration: -limit - (obb.z - ez), pointX: obb.x, pointZ: obb.z - ez, colliderId: 'world-bounds', colliderType: 'bounds' };
  }
  if (obb.z + ez > limit) {
    return { normalX: 0, normalZ: -1, penetration: obb.z + ez - limit, pointX: obb.x, pointZ: obb.z + ez, colliderId: 'world-bounds', colliderType: 'bounds' };
  }
  return null;
}

function deepestContact(obb: VehicleObb, world: CollisionWorldLike): RawContact | null {
  let best: RawContact | null = null;
  const boxes = world.getBoxes?.();
  if (boxes) {
    const radius = Math.hypot(obb.halfWidth, obb.halfLength);
    for (const box of boxes) {
      // Vehicles are resolved separately as OBB-vs-OBB obstacles; their AABB
      // proxies exist only so pedestrians/player cannot walk through them.
      if (box.id.startsWith('vehicle-')) continue;
      // Ignore elevated obstacles (rooftop rails, decks) and thin ground patches.
      if (typeof box.minY === 'number' && box.minY > 1.15) continue;
      if (typeof box.maxY === 'number' && box.maxY < 0.16) continue;
      const bx = (box.minX + box.maxX) * 0.5;
      const bz = (box.minZ + box.maxZ) * 0.5;
      const br = Math.hypot(box.maxX - box.minX, box.maxZ - box.minZ) * 0.5;
      if (Math.abs(bx - obb.x) > radius + br + 0.2 || Math.abs(bz - obb.z) > radius + br + 0.2) continue;
      const hit = obbVsAabb(obb, box);
      if (hit && (!best || hit.penetration > best.penetration)) best = hit;
    }
  }
  const circles = world.getCircles?.();
  if (circles) {
    for (const circle of circles) {
      const hit = obbVsCircle(obb, circle);
      if (hit && (!best || hit.penetration > best.penetration)) best = hit;
    }
  }
  if (typeof world.halfExtent === 'number' && world.halfExtent > 0) {
    const hit = obbVsBounds(obb, world.halfExtent);
    if (hit && (!best || hit.penetration > best.penetration)) best = hit;
  }
  return best;
}

/**
 * Pushes the OBB out of every static obstacle (up to 4 passes). Returns the
 * corrected position and the list of contacts resolved during this step.
 */
export function resolveObbWorld(obb: VehicleObb, world: StaticCollisionWorld | CollisionWorldLike): ObbResolution {
  let x = obb.x;
  let z = obb.z;
  const contacts: ObbContact[] = [];
  if (!world.getBoxes && !world.getCircles) {
    return { x, z, contacts };
  }
  for (let pass = 0; pass < MAX_PASSES; pass += 1) {
    const probe: VehicleObb = { ...obb, x, z };
    const hit = deepestContact(probe, world as CollisionWorldLike);
    if (!hit) break;
    x += hit.normalX * (hit.penetration + EPS);
    z += hit.normalZ * (hit.penetration + EPS);
    contacts.push({
      normalX: hit.normalX,
      normalZ: hit.normalZ,
      penetration: hit.penetration,
      pointX: hit.pointX,
      pointZ: hit.pointZ,
      colliderId: hit.colliderId,
      colliderType: hit.colliderType,
    });
  }
  return { x, z, contacts };
}

/** Classifies the impact zone from the world-space contact normal (obstacle -> car). */
export function classifyImpact(obb: VehicleObb, normalX: number, normalZ: number): ImpactZone {
  const { leftX, leftZ, forwardX, forwardZ } = obbAxes(obb.yaw);
  const nl = normalX * leftX + normalZ * leftZ;
  const nf = normalX * forwardX + normalZ * forwardZ;
  if (Math.abs(nf) >= Math.abs(nl) * 0.72) {
    // Normal points against the car's forward direction when the obstacle is ahead.
    return nf < 0 ? 'front' : 'rear';
  }
  if (Math.abs(nl) >= Math.abs(nf) * 0.72) {
    return nl < 0 ? 'left' : 'right';
  }
  return 'angled';
}

/** Another vehicle treated as a moving/static oriented obstacle. */
export interface VehicleObstacle {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly halfWidth: number;
  readonly halfLength: number;
  readonly vx?: number;
  readonly vz?: number;
}

export interface ObbObbContact extends ObbContact {
  readonly obstacleVx: number;
  readonly obstacleVz: number;
}

/** SAT test between two OBBs on the XZ plane. Normal points obstacle -> car. */
export function obbVsObb(car: VehicleObb, other: VehicleObstacle): ObbObbContact | null {
  const A = obbAxes(car.yaw);
  const B = obbAxes(other.yaw);
  const dx = car.x - other.x;
  const dz = car.z - other.z;
  const radiusSum = Math.hypot(car.halfWidth, car.halfLength) + Math.hypot(other.halfWidth, other.halfLength);
  if (Math.hypot(dx, dz) > radiusSum + 0.05) return null;

  const axes: readonly [number, number][] = [
    [A.leftX, A.leftZ],
    [A.forwardX, A.forwardZ],
    [B.leftX, B.leftZ],
    [B.forwardX, B.forwardZ],
  ];
  let minOverlap = Infinity;
  let nx = 0;
  let nz = 0;
  for (const [ax, az] of axes) {
    const dist = Math.abs(dx * ax + dz * az);
    const rCar = car.halfWidth * Math.abs(A.leftX * ax + A.leftZ * az) + car.halfLength * Math.abs(A.forwardX * ax + A.forwardZ * az);
    const rOther = other.halfWidth * Math.abs(B.leftX * ax + B.leftZ * az) + other.halfLength * Math.abs(B.forwardX * ax + B.forwardZ * az);
    const overlap = rCar + rOther - dist;
    if (overlap <= 0) return null;
    if (overlap < minOverlap) {
      minOverlap = overlap;
      const sign = dx * ax + dz * az >= 0 ? 1 : -1;
      nx = ax * sign;
      nz = az * sign;
    }
  }
  const sl = A.leftX * nx + A.leftZ * nz;
  const sf = A.forwardX * nx + A.forwardZ * nz;
  const pointX = car.x - A.leftX * car.halfWidth * Math.sign(sl) - A.forwardX * car.halfLength * Math.sign(sf);
  const pointZ = car.z - A.leftZ * car.halfWidth * Math.sign(sl) - A.forwardZ * car.halfLength * Math.sign(sf);
  return {
    normalX: nx,
    normalZ: nz,
    penetration: minOverlap,
    pointX,
    pointZ,
    colliderId: other.id,
    colliderType: 'vehicle',
    obstacleVx: other.vx ?? 0,
    obstacleVz: other.vz ?? 0,
  };
}

/** One-shot impact event emitted by VehiclePhysics after resolving contacts. */
export interface VehicleImpact {
  /** Closing speed along the contact normal (m/s, positive). */
  readonly speed: number;
  readonly normalX: number;
  readonly normalZ: number;
  readonly zone: ImpactZone;
  /** Contact normal in the car's local frame (+forward, +left). */
  readonly localForward: number;
  readonly localLeft: number;
  readonly colliderId: string;
  readonly colliderType: ColliderType;
  readonly pointX: number;
  readonly pointZ: number;
}
