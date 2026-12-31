import type { Aabb3D } from './CameraCollision';
import type { CollisionResult, PhysicsWorld, Vector3Like } from './PhysicsWorld';
import type { SurfaceMap } from '../vehicles/surfaces/VehicleSurface';
import { pointInRect, type Rect } from '../world/WorldCoordinates';

export interface BoxCollider {
  readonly id: string;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
  /** Optional vertical range. When omitted, blocks at all heights (backward compatible). */
  readonly minY?: number;
  readonly maxY?: number;
}

export interface CircleCollider {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  readonly radius: number;
}

export interface GroundRegion {
  readonly id: string;
  readonly rect: Rect;
  readonly height: number;
}

export interface StaticCollisionWorldOptions {
  readonly halfExtent: number;
  readonly groundY?: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Stage 3 physics solver: square district bounds, solid AABB/circle obstacles
 * and raised ground regions (sidewalks, plaza). Implements the same
 * PhysicsWorld contract as FlatGroundWorld so PlayerMovement is unchanged.
 */
export class StaticCollisionWorld implements PhysicsWorld {
  public readonly groundY: number;
  public readonly halfExtent: number;

  private readonly boxes: BoxCollider[] = [];
  private readonly circles: CircleCollider[] = [];
  private readonly groundRegions: GroundRegion[] = [];
  private readonly cameraBoxes: Aabb3D[] = [];
  /**
   * Optional driving-surface map derived from the district geography. Owned by
   * the world builder; null in tests/flat worlds (vehicles default to asphalt).
   */
  public surfaceMap: SurfaceMap | null = null;

  public constructor(options: StaticCollisionWorldOptions) {
    this.halfExtent = options.halfExtent;
    this.groundY = options.groundY ?? 0;
  }

  public addBox(collider: BoxCollider): void {
    if (collider.maxX <= collider.minX || collider.maxZ <= collider.minZ) {
      throw new Error(`Colisor inválido: ${collider.id}`);
    }
    this.boxes.push(collider);
  }

  public upsertBox(collider: BoxCollider): void {
    const idx = this.boxes.findIndex((b) => b.id === collider.id);
    if (idx >= 0) this.boxes[idx] = collider;
    else this.addBox(collider);
  }

  public removeBox(id: string): void {
    const idx = this.boxes.findIndex((b) => b.id === id);
    if (idx >= 0) this.boxes.splice(idx, 1);
  }

  public addBoxFromRect(id: string, rect: Rect): void {
    this.addBox({ id, ...rect });
  }

  public addCircle(collider: CircleCollider): void {
    if (collider.radius <= 0) {
      throw new Error(`Colisor circular inválido: ${collider.id}`);
    }
    this.circles.push(collider);
  }

  public addGroundRegion(region: GroundRegion): void {
    this.groundRegions.push(region);
  }

  public addCameraBox(box: Aabb3D): void {
    this.cameraBoxes.push(box);
  }

  public get colliderCount(): number {
    return this.boxes.length + this.circles.length;
  }

  public get boxCount(): number {
    return this.boxes.length;
  }

  public get circleCount(): number {
    return this.circles.length;
  }

  public get groundRegionCount(): number {
    return this.groundRegions.length;
  }

  public get cameraColliders(): readonly Aabb3D[] {
    return this.cameraBoxes;
  }

  public getBoxes(): readonly BoxCollider[] {
    return this.boxes;
  }

  public getCircles(): readonly CircleCollider[] {
    return this.circles;
  }

  /**
   * Highest walkable surface under (x, z).
   * When currentY is provided, surfaces far above the player (e.g. rooftops when
   * on ground) are ignored so elevated platforms don't "snap" from below.
   * Without currentY, returns the absolute highest surface (legacy/query behavior).
   */
  public groundHeightAt(x: number, z: number, currentY?: number): number {
    const stepUpMax = 0.35;
    let height = this.groundY;
    for (const region of this.groundRegions) {
      if (region.height <= height) continue;
      if (typeof currentY === 'number' && region.height > currentY + stepUpMax) continue;
      if (pointInRect(x, z, region.rect)) {
        height = region.height;
      }
    }
    return height;
  }

  public resolve(position: Vector3Like, radius: number): CollisionResult {
    const r = Math.max(0, radius);
    const limit = Math.max(0, this.halfExtent - r);
    let hitX = false;
    let hitZ = false;

    if (position.x < -limit) {
      position.x = -limit;
      hitX = true;
    } else if (position.x > limit) {
      position.x = limit;
      hitX = true;
    }
    if (position.z < -limit) {
      position.z = -limit;
      hitZ = true;
    } else if (position.z > limit) {
      position.z = limit;
      hitZ = true;
    }

    // Multiple passes let the player slide around corners formed by two boxes.
    const playerFeetY = position.y;
    const playerHeadY = position.y + 1.8;
    for (let pass = 0; pass < 3; pass += 1) {
      let pushed = false;

      for (const box of this.boxes) {
        const boxMinY = box.minY ?? -Infinity;
        const boxMaxY = box.maxY ?? Infinity;
        // Height-aware blocking: ignore boxes entirely above/below the player.
        if (playerHeadY <= boxMinY || playerFeetY >= boxMaxY) {
          continue;
        }
        const closestX = clamp(position.x, box.minX, box.maxX);
        const closestZ = clamp(position.z, box.minZ, box.maxZ);
        let dx = position.x - closestX;
        let dz = position.z - closestZ;
        const distanceSq = dx * dx + dz * dz;
        if (distanceSq >= r * r) {
          continue;
        }

        if (distanceSq > 1e-14) {
          const distance = Math.sqrt(distanceSq);
          const penetration = r - distance;
          dx /= distance;
          dz /= distance;
          position.x += dx * penetration;
          position.z += dz * penetration;
          if (Math.abs(dx) > 1e-4) hitX = true;
          if (Math.abs(dz) > 1e-4) hitZ = true;
        } else {
          // Centre is inside the box: leave through the nearest face.
          const toLeft = position.x - (box.minX - r);
          const toRight = box.maxX + r - position.x;
          const toNorth = position.z - (box.minZ - r);
          const toSouth = box.maxZ + r - position.z;
          const min = Math.min(toLeft, toRight, toNorth, toSouth);
          if (min === toLeft) {
            position.x = box.minX - r;
            hitX = true;
          } else if (min === toRight) {
            position.x = box.maxX + r;
            hitX = true;
          } else if (min === toNorth) {
            position.z = box.minZ - r;
            hitZ = true;
          } else {
            position.z = box.maxZ + r;
            hitZ = true;
          }
        }
        pushed = true;
      }

      for (const circle of this.circles) {
        const dx = position.x - circle.x;
        const dz = position.z - circle.z;
        const minDistance = r + circle.radius;
        const distanceSq = dx * dx + dz * dz;
        if (distanceSq >= minDistance * minDistance) {
          continue;
        }
        const distance = Math.sqrt(distanceSq);
        if (distance > 1e-9) {
          const nx = dx / distance;
          const nz = dz / distance;
          const penetration = minDistance - distance;
          position.x += nx * penetration;
          position.z += nz * penetration;
          if (Math.abs(nx) > 1e-4) hitX = true;
          if (Math.abs(nz) > 1e-4) hitZ = true;
        } else {
          position.x = circle.x + minDistance;
          hitX = true;
        }
        pushed = true;
      }

      if (!pushed) {
        break;
      }
    }

    // A collision push could move the player past a world limit; clamp again.
    if (position.x < -limit) {
      position.x = -limit;
      hitX = true;
    } else if (position.x > limit) {
      position.x = limit;
      hitX = true;
    }
    if (position.z < -limit) {
      position.z = -limit;
      hitZ = true;
    } else if (position.z > limit) {
      position.z = limit;
      hitZ = true;
    }

    const ground = this.groundHeightAt(position.x, position.z, position.y);
    const onGround = position.y <= ground + 1e-7;
    if (onGround) {
      position.y = ground;
    }
    return {
      hitHorizontalX: hitX,
      hitHorizontalZ: hitZ,
      onGround,
      groundHeight: ground,
    };
  }
}
