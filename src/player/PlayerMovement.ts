import type { PhysicsWorld, Vector3Like } from '../physics/PhysicsWorld';
import type { PlayerConfiguration } from './PlayerConfiguration';
import type { MoveAxes } from './PlayerInput';

export interface MovementInput {
  /** Raw input axis: +1 right (D), -1 left (A). */
  readonly moveX: number;
  /** Raw input axis: +1 forward (W), -1 backward (S). */
  readonly moveZ: number;
  /** Horizontal camera yaw in radians; movement is relative to it. */
  readonly cameraYaw: number;
  readonly run: boolean;
  /** Edge-triggered jump request (true only on the frame the key was pressed). */
  readonly jump: boolean;
}

export interface StartTransform {
  readonly x?: number;
  readonly y?: number;
  readonly z?: number;
  readonly facingYaw?: number;
}

/**
 * Clamps input axes to unit length. Diagonal input such as W+D (1, 1) becomes
 * (0.707, 0.707), so diagonal movement is not faster than straight movement.
 */
export function normalizeMoveInput(moveX: number, moveZ: number): MoveAxes {
  const x = Number.isFinite(moveX) ? moveX : 0;
  const z = Number.isFinite(moveZ) ? moveZ : 0;
  const length = Math.hypot(x, z);
  if (length === 0) {
    return { x: 0, z: 0 };
  }
  if (length > 1) {
    return { x: x / length, z: z / length };
  }
  return { x, z };
}

/**
 * Converts camera-relative input axes into a world-space horizontal direction.
 * With cameraYaw = 0 the camera looks toward -Z: W moves -Z and D moves +X.
 */
export function cameraRelativeDirection(
  moveX: number,
  moveZ: number,
  cameraYaw: number,
): MoveAxes {
  const input = normalizeMoveInput(moveX, moveZ);
  if (input.x === 0 && input.z === 0) {
    return { x: 0, z: 0 };
  }
  const sin = Math.sin(cameraYaw);
  const cos = Math.cos(cameraYaw);
  // forward = (-sin, -cos), right = (cos, -sin)
  return {
    x: cos * input.x - sin * input.z,
    z: -sin * input.x - cos * input.z,
  };
}

/** Wraps an angle in radians to the (-PI, PI] range. */
export function wrapAngle(angle: number): number {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

function moveToward(current: number, target: number, maxDelta: number): number {
  if (Math.abs(target - current) <= maxDelta) {
    return target;
  }
  return current + Math.sign(target - current) * maxDelta;
}

/**
 * Kinematic character movement: walks/runs relative to the camera, jumps,
 * falls under gravity, lands on the ground and respects world limits.
 * Pure logic: no Three.js or DOM dependency.
 */
export class PlayerMovement {
  public readonly position: Vector3Like;
  public readonly velocity: Vector3Like = { x: 0, y: 0, z: 0 };
  public grounded = true;
  /** Facing yaw in radians (local +Z of the model points toward movement). */
  public facingYaw: number;

  private readonly config: PlayerConfiguration;
  public world: PhysicsWorld;
  /** Top of the walkable surface currently under the player (sidewalk/plaza/road). */
  private supportSurfaceY: number;

  public constructor(
    config: PlayerConfiguration,
    world: PhysicsWorld,
    start: StartTransform = {},
  ) {
    this.config = config;
    this.world = world;
    this.position = {
      x: start.x ?? 0,
      y: start.y ?? world.groundY,
      z: start.z ?? 0,
    };
    this.facingYaw = start.facingYaw ?? Math.PI;
    this.supportSurfaceY = world.groundY;
    if (this.position.y > world.groundY) {
      this.grounded = false;
    }
  }

  public get groundY(): number {
    return this.world.groundY;
  }

  /** Height of the surface under the player; used to seat the visual model. */
  public get groundHeight(): number {
    return this.supportSurfaceY;
  }

  public get horizontalSpeed(): number {
    return Math.hypot(this.velocity.x, this.velocity.z);
  }

  public teleport(target: { x: number; y: number; z: number; facingYaw?: number }): void {
    (this.position as { x: number; y: number; z: number }).x = target.x;
    (this.position as { x: number; y: number; z: number }).y = target.y;
    (this.position as { x: number; y: number; z: number }).z = target.z;
    this.velocity.x = 0;
    this.velocity.y = 0;
    this.velocity.z = 0;
    this.grounded = true;
    this.supportSurfaceY = target.y;
    if (typeof target.facingYaw === 'number') this.facingYaw = wrapAngle(target.facingYaw);
  }

  public update(deltaSeconds: number, input: MovementInput): void {
    const dt = Math.max(0, deltaSeconds);
    if (dt === 0) {
      return;
    }

    const direction = cameraRelativeDirection(input.moveX, input.moveZ, input.cameraYaw);
    const hasDirection = Math.hypot(direction.x, direction.z) > 1e-6;
    const targetSpeed = input.run ? this.config.runSpeed : this.config.walkSpeed;
    const maxVelocityDelta = this.config.acceleration * dt;
    const previousVelocityX = this.velocity.x;
    const previousVelocityZ = this.velocity.z;

    this.velocity.x = moveToward(previousVelocityX, direction.x * targetSpeed, maxVelocityDelta);
    this.velocity.z = moveToward(previousVelocityZ, direction.z * targetSpeed, maxVelocityDelta);

    if (hasDirection) {
      const targetYaw = Math.atan2(direction.x, direction.z);
      const deltaYaw = wrapAngle(targetYaw - this.facingYaw);
      this.facingYaw = wrapAngle(
        this.facingYaw + deltaYaw * (1 - Math.exp(-this.config.turnSpeed * dt)),
      );
    }

    if (input.jump && this.grounded) {
      this.velocity.y = this.config.jumpSpeed;
      this.grounded = false;
    }

    if (!this.grounded) {
      this.velocity.y -= this.config.gravity * dt;
    }

    // Trapezoidal integration for the horizontal step: for piecewise-linear
    // velocity this is exact, so the travelled distance stays consistent
    // across frame rates (30, 60, 120 FPS).
    this.position.x += (previousVelocityX + this.velocity.x) * 0.5 * dt;
    this.position.y += this.velocity.y * dt;
    this.position.z += (previousVelocityZ + this.velocity.z) * 0.5 * dt;

    const wasGrounded = this.grounded;
    const collision = this.world.resolve(this.position, this.config.radius);
    if (collision.hitHorizontalX) {
      this.velocity.x = 0;
    }
    if (collision.hitHorizontalZ) {
      this.velocity.z = 0;
    }

    this.supportSurfaceY = collision.groundHeight ?? this.world.groundY;

    if (collision.onGround) {
      // Raised walkable surfaces (sidewalks, plaza) snap the feet to their
      // height: stepping up a 0.14 m curb works while walking, not while
      // jumping over it.
      if (collision.groundHeight !== undefined) {
        this.position.y = collision.groundHeight;
      }
      if (this.velocity.y < 0) {
        this.velocity.y = 0;
      }
      this.grounded = true;
    } else if (
      wasGrounded &&
      this.velocity.y <= 0 &&
      collision.groundHeight !== undefined &&
      this.position.y - collision.groundHeight <= 0.3
    ) {
      // Walking down a curb: stay grounded and follow the lower surface
      // instead of starting a short fall.
      this.position.y = collision.groundHeight;
      this.velocity.y = 0;
      this.grounded = true;
    } else {
      this.grounded = false;
    }
  }
}
