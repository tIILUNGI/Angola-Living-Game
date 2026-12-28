import type { NavigationGrid } from '../navigation/NavigationGrid';
import type { StaticCollisionWorld } from '../physics/StaticCollisionWorld';
import { NPCAnimation } from './NPCAnimation';
import type { NPCConfiguration } from './NPCConfiguration';
import { NPCMovement } from './NPCMovement';
import { NPCStateMachine, pickNextNpcState } from './NPCStateMachine';
import { NPCRig, type NPCSharedResources } from './NPCRig';
import type { NPCBehaviorState, NPCDefinition } from './NPCTypes';
import type { SeatRegistry, SeatPoint } from '../systems/SeatSystem';

export interface NPCControllerContext {
  readonly grid: NavigationGrid;
  readonly world: StaticCollisionWorld;
  readonly seats: readonly SeatPoint[];
  readonly seatRegistry: SeatRegistry;
  readonly config: NPCConfiguration;
  readonly rand: () => number;
  readonly playerPosition: { readonly x: number; readonly z: number };
}

function dist2(ax: number, az: number, bx: number, bz: number): number {
  const dx = ax - bx;
  const dz = az - bz;
  return dx * dx + dz * dz;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export class NPCController {
  public readonly def: NPCDefinition;
  public readonly rig: NPCRig;
  public readonly movement: NPCMovement;
  public readonly animation: NPCAnimation;
  public readonly stateMachine: NPCStateMachine;

  private stateDuration = 2;
  private farAccumulator = 0;
  private active = true;
  private readonly homeX: number;
  private readonly homeZ: number;
  private reservedSeatId: string | null = null;
  private stuckTime = 0;
  private lastX = 0;
  private lastZ = 0;

  public constructor(def: NPCDefinition, shared: NPCSharedResources, world: StaticCollisionWorld) {
    this.def = def;
    this.homeX = def.spawn.x;
    this.homeZ = def.spawn.z;
    this.rig = new NPCRig(shared, def.appearance);
    this.movement = new NPCMovement(world, def.spawn.x, 0, def.spawn.z, def.spawn.facingYaw ?? 0);
    this.movement.snapGround();
    this.lastX = this.movement.x;
    this.lastZ = this.movement.z;
    this.animation = new NPCAnimation(this.rig);
    this.stateMachine = new NPCStateMachine('idle');
    this.stateDuration = 1 + Math.random() * 2;
    this.syncTransform();
  }

  public get id(): string {
    return this.def.id;
  }

  public getState(): NPCBehaviorState {
    return this.stateMachine.getState();
  }

  public isActive(): boolean {
    return this.active;
  }

  public setActive(active: boolean): void {
    if (this.active === active) return;
    this.active = active;
    this.rig.setVisible(active);
  }

  public getPosition(): { x: number; y: number; z: number } {
    return { x: this.movement.x, y: this.movement.y, z: this.movement.z };
  }

  public distanceToPlayerSq(player: { x: number; z: number }): number {
    return dist2(this.movement.x, this.movement.z, player.x, player.z);
  }

  public update(dt: number, ctx: NPCControllerContext): void {
    const d = clamp(dt, 0, 0.05);
    this.farAccumulator += d;

    const pDistSq = this.distanceToPlayerSq(ctx.playerPosition);
    const sleepSq = ctx.config.sleepRadius * ctx.config.sleepRadius;
    const activeSq = ctx.config.activeRadius * ctx.config.activeRadius;

    if (pDistSq > sleepSq) {
      this.setActive(false);
      // cheap paused simulation: do nothing (keeps state/time coherent enough)
      return;
    }
    this.setActive(true);

    const far = pDistSq > activeSq;
    if (far) {
      if (this.farAccumulator < ctx.config.farUpdateInterval) {
        // still keep visual pose static; no movement/path updates
        return;
      }
      // simulate in larger step
      const step = this.farAccumulator;
      this.farAccumulator = 0;
      this.step(step, ctx, true);
      return;
    }

    this.farAccumulator = 0;
    this.step(d, ctx, false);
  }

  private step(dt: number, ctx: NPCControllerContext, far: boolean): void {
    this.stateMachine.update(dt);
    const state = this.stateMachine.getState();

    if (state === 'walking' || state === 'wandering') {
      const speed = (this.def.speedMps ?? ctx.config.walkSpeed) * (far ? 0.9 : 1);
      const arrived = this.movement.update(dt, speed, ctx.config.turnSpeed, ctx.config.arrivalDistance);
      this.trackStuck(dt);
      if (arrived || this.stuckTime > 2.5) {
        this.stuckTime = 0;
        this.movement.clearPath();
        this.chooseNextState(ctx);
      }
    } else {
      this.movement.horizontalSpeed = 0;
      this.movement.snapGround();
      if (this.stateMachine.getStateTime() >= this.stateDuration) {
        this.chooseNextState(ctx);
      }
    }

    this.syncTransform();
    this.animation.update(far ? Math.min(dt, 0.05) : dt, {
      horizontalSpeed: this.movement.horizontalSpeed,
      state: this.stateMachine.getState(),
    });
  }

  private trackStuck(dt: number): void {
    const dx = this.movement.x - this.lastX;
    const dz = this.movement.z - this.lastZ;
    const moved = Math.hypot(dx, dz);
    if (moved < 0.01) this.stuckTime += dt;
    else this.stuckTime = 0;
    this.lastX = this.movement.x;
    this.lastZ = this.movement.z;
  }

  private chooseNextState(ctx: NPCControllerContext): void {
    const current = this.stateMachine.getState();
    if (current === 'sitting') {
      this.releaseSeat(ctx);
    }

    const next = pickNextNpcState(current, ctx.rand);
    if (next === 'wandering' || next === 'walking') {
      const ok = this.planWander(ctx);
      if (ok) {
        this.stateMachine.transition('wandering');
        this.stateDuration = 999;
        return;
      }
      this.stateMachine.transition('idle');
      this.stateDuration = this.range(ctx.config.minIdleSeconds, ctx.config.maxIdleSeconds, ctx.rand);
      return;
    }

    if (next === 'sitting') {
      if (this.trySit(ctx)) {
        this.stateMachine.transition('sitting');
        this.stateDuration = this.range(4, 10, ctx.rand);
        return;
      }
      // fallback
      this.stateMachine.transition('observing');
      this.stateDuration = this.range(ctx.config.minObserveSeconds, ctx.config.maxObserveSeconds, ctx.rand);
      return;
    }

    if (next === 'waiting') {
      this.stateMachine.transition('waiting');
      this.stateDuration = this.range(ctx.config.minWaitSeconds, ctx.config.maxWaitSeconds, ctx.rand);
      return;
    }

    if (next === 'observing') {
      this.stateMachine.transition('observing');
      this.stateDuration = this.range(ctx.config.minObserveSeconds, ctx.config.maxObserveSeconds, ctx.rand);
      return;
    }

    this.stateMachine.transition('idle');
    this.stateDuration = this.range(ctx.config.minIdleSeconds, ctx.config.maxIdleSeconds, ctx.rand);
  }

  private planWander(ctx: NPCControllerContext): boolean {
    const radius = Math.max(4, this.def.spawn.wanderRadius ?? ctx.config.wanderRadius);
    for (let i = 0; i < 10; i += 1) {
      const angle = ctx.rand() * Math.PI * 2;
      const r = 2 + ctx.rand() * radius;
      const tx = this.homeX + Math.cos(angle) * r;
      const tz = this.homeZ + Math.sin(angle) * r;
      if (!ctx.grid.isWalkableWorld(tx, tz)) continue;
      // avoid picking a point too close
      if (Math.hypot(tx - this.movement.x, tz - this.movement.z) < 1.5) continue;
      const ok = this.movement.setPathTo(ctx.grid, { x: tx, z: tz });
      if (ok) return true;
    }
    // fallback: try going home
    if (ctx.grid.isWalkableWorld(this.homeX, this.homeZ)) {
      return this.movement.setPathTo(ctx.grid, { x: this.homeX, z: this.homeZ });
    }
    return false;
  }

  private trySit(ctx: NPCControllerContext): boolean {
    if (!this.def.spawn.canSit) return false;
    let best: SeatPoint | null = null;
    let bestD = Infinity;
    for (const seat of ctx.seats) {
      const d = Math.hypot(seat.x - this.movement.x, seat.z - this.movement.z);
      if (d > 2.2) continue;
      if (d >= bestD) continue;
      if (ctx.seatRegistry.isOccupied(seat.id)) continue;
      best = seat;
      bestD = d;
    }
    if (!best) return false;
    const ok = ctx.seatRegistry.occupy(best.id, { kind: 'npc', id: this.def.id });
    if (!ok) return false;
    this.reservedSeatId = best.id;
    this.movement.clearPath();
    this.movement.setPosition(best.x, best.y ?? this.movement.y, best.z, best.yaw);
    this.movement.horizontalSpeed = 0;
    this.movement.snapGround();
    return true;
  }

  private releaseSeat(ctx: NPCControllerContext): void {
    if (!this.reservedSeatId) return;
    ctx.seatRegistry.vacate(this.reservedSeatId, this.def.id);
    // step forward off the bench
    const seat = ctx.seats.find((s) => s.id === this.reservedSeatId);
    if (seat) {
      this.movement.setPosition(seat.standX, seat.standY ?? seat.y ?? 0, seat.standZ, seat.standYaw);
      this.movement.snapGround();
    }
    this.reservedSeatId = null;
  }

  private syncTransform(): void {
    this.rig.setTransform(this.movement.x, this.movement.y, this.movement.z, this.movement.facingYaw, 0);
  }

  private range(min: number, max: number, rand: () => number): number {
    return min + rand() * Math.max(0, max - min);
  }

  public dispose(ctx?: { seatRegistry: SeatRegistry }): void {
    if (this.reservedSeatId && ctx) {
      ctx.seatRegistry.vacate(this.reservedSeatId, this.def.id);
      this.reservedSeatId = null;
    }
    this.rig.dispose();
  }
}
