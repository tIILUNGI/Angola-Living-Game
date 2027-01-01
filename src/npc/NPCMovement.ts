import type { StaticCollisionWorld } from '../physics/StaticCollisionWorld';
import type { NavPoint } from '../navigation/NavigationTypes';
import type { NavigationGrid } from '../navigation/NavigationGrid';
import { findPath } from '../navigation/Pathfinding';

export interface NPCMovementState {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly facingYaw: number;
  readonly horizontalSpeed: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function normalizeAngle(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export class NPCMovement {
  public x: number;
  public y: number;
  public z: number;
  public facingYaw: number;
  public horizontalSpeed = 0;

  private readonly world: StaticCollisionWorld;
  private path: NavPoint[] = [];
  private pathIndex = 0;
  private readonly radius = 0.32;

  public constructor(world: StaticCollisionWorld, x: number, y: number, z: number, facingYaw = 0) {
    this.world = world;
    this.x = x;
    this.y = y;
    this.z = z;
    this.facingYaw = facingYaw;
  }

  public getPosition(): NPCMovementState {
    return { x: this.x, y: this.y, z: this.z, facingYaw: this.facingYaw, horizontalSpeed: this.horizontalSpeed };
  }

  public setPosition(x: number, y: number, z: number, facingYaw?: number): void {
    this.x = x;
    this.y = y;
    this.z = z;
    if (typeof facingYaw === 'number') this.facingYaw = facingYaw;
    this.horizontalSpeed = 0;
  }

  public clearPath(): void {
    this.path = [];
    this.pathIndex = 0;
  }

  public hasPath(): boolean {
    return this.pathIndex < this.path.length;
  }

  public getRemainingPath(): readonly NavPoint[] {
    return this.path.slice(this.pathIndex);
  }

  public setPathTo(grid: NavigationGrid, target: NavPoint): boolean {
    const path = findPath(grid, { x: this.x, z: this.z }, target);
    if (!path || path.length < 2) {
      // try direct nearest walkable target
      if (path && path.length === 1) {
        this.path = path;
        this.pathIndex = 0;
        return true;
      }
      this.clearPath();
      return false;
    }
    // drop first point if it's essentially current position
    this.path = path;
    this.pathIndex = 1;
    return this.pathIndex < this.path.length;
  }

  /**
   * Advance toward current path. Returns true when destination reached (or no path).
   */
  public update(dt: number, speed: number, turnSpeed: number, arrivalDistance: number): boolean {
    const d = clamp(dt, 0, 0.05);
    if (!this.hasPath()) {
      this.horizontalSpeed = 0;
      this.snapGround();
      return true;
    }

    const target = this.path[this.pathIndex];
    const dx = target.x - this.x;
    const dz = target.z - this.z;
    const dist = Math.hypot(dx, dz);
    if (dist <= arrivalDistance) {
      this.pathIndex += 1;
      if (!this.hasPath()) {
        this.horizontalSpeed = 0;
        this.snapGround();
        return true;
      }
      // continue to next point same tick (small step)
    }

    const next = this.path[this.pathIndex];
    if (!next) {
      this.horizontalSpeed = 0;
      this.snapGround();
      return true;
    }
    const vx = next.x - this.x;
    const vz = next.z - this.z;
    const vd = Math.hypot(vx, vz);
    if (vd <= 1e-5) {
      this.pathIndex += 1;
      this.horizontalSpeed = 0;
      return !this.hasPath();
    }

    const desiredYaw = Math.atan2(vx, vz);
    const deltaYaw = normalizeAngle(desiredYaw - this.facingYaw);
    const maxTurn = turnSpeed * d;
    this.facingYaw = normalizeAngle(this.facingYaw + clamp(deltaYaw, -maxTurn, maxTurn));

    const move = Math.min(vd, speed * d);
    const dirX = vx / vd;
    const dirZ = vz / vd;
    this.x += dirX * move;
    this.z += dirZ * move;
    this.horizontalSpeed = speed;

    const pos = { x: this.x, y: this.y, z: this.z };
    this.world.resolve(pos, this.radius);
    this.x = pos.x;
    this.z = pos.z;
    this.snapGround();

    // If collision made us barely move, skip stuck point after enough attempts handled by controller.
    if (vd <= arrivalDistance) {
      this.pathIndex += 1;
    }
    return !this.hasPath();
  }

  public snapGround(): void {
    this.y = this.world.groundHeightAt(this.x, this.z, this.y);
  }
}
