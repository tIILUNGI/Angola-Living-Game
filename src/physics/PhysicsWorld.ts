export interface Vector3Like {
  x: number;
  y: number;
  z: number;
}

export interface CollisionResult {
  /** True when horizontal movement was clamped against the X limits. */
  hitHorizontalX: boolean;
  /** True when horizontal movement was clamped against the Z limits. */
  hitHorizontalZ: boolean;
  /** True when the position is resting on (or was clamped to) the ground. */
  onGround: boolean;
  /**
   * Optional height of the walkable surface under the resolved position
   * (sidewalks/plaza are raised 0.14 m in Stage 3). Omitted by flat solvers.
   */
  groundHeight?: number;
}

/**
 * Minimal physics contract consumed by PlayerMovement.
 *
 * The Stage 2 implementation is a cinematic flat-ground solver. A future
 * Rapier-backed implementation can satisfy the same contract (capsule vs.
 * world, buildings, etc.) without changing PlayerMovement logic.
 */
export interface PhysicsWorld {
  readonly groundY: number;
  /** Adjusts `position` in place to resolve collisions and boundaries. */
  resolve(position: Vector3Like, radius: number): CollisionResult;
}
