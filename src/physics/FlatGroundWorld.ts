import type { CollisionResult, PhysicsWorld, Vector3Like } from './PhysicsWorld';

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Stage 2 cinematic physics solver: infinite flat ground at `groundY` and a
 * square playable area of +/- `halfExtent`. Keeps the player from falling
 * through the floor and from leaving the playable area.
 */
export class FlatGroundWorld implements PhysicsWorld {
  public readonly groundY: number;
  public readonly halfExtent: number;

  public constructor(groundY = 0, halfExtent = 40) {
    this.groundY = groundY;
    this.halfExtent = halfExtent;
  }

  public resolve(position: Vector3Like, radius: number): CollisionResult {
    const limit = Math.max(0, this.halfExtent - Math.max(0, radius));

    const hitHorizontalX = position.x < -limit || position.x > limit;
    const hitHorizontalZ = position.z < -limit || position.z > limit;

    position.x = clamp(position.x, -limit, limit);
    position.z = clamp(position.z, -limit, limit);

    const onGround = position.y <= this.groundY;
    if (onGround) {
      position.y = this.groundY;
    }

    return { hitHorizontalX, hitHorizontalZ, onGround };
  }
}
