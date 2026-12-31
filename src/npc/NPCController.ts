import type { NavigationGrid } from '../navigation/NavigationGrid';
import type { StaticCollisionWorld } from '../physics/StaticCollisionWorld';
import { NPCAnimation } from './NPCAnimation';
import type { NPCConfiguration } from './NPCConfiguration';
import { NPCMovement } from './NPCMovement';
import { NPCStateMachine, pickNextNpcState } from './NPCStateMachine';
import { NPCRig, type NPCSharedResources } from './NPCRig';
import { resolvePersonality, type NPCBehaviorState, type NPCDefinition, type DayPeriod, type ResolvedNPCPersonality } from './NPCTypes';
import type { SeatRegistry, SeatPoint } from '../systems/SeatSystem';
import type { NPCVehicleReactionPhase, VehicleThreatAssessment } from './NPCVehicleReaction';

/** Registrations the manager must vacate when a vehicle threat interrupts an NPC. */
export interface NPCVehicleReactionRelease {
  readonly queuePointId: string | null;
  readonly activityKind: import('./NPCTypes').NPCActivityKind | null;
  readonly activityPointId: string | null;
  readonly seatId: string | null;
  readonly socialPartnerId: string | null;
  readonly groupId: string | null;
  readonly interrupted: boolean;
}

export type CrossingState = 'none' | 'walkingToCrossing' | 'waitingForSignal' | 'checkingTraffic' | 'crossing' | 'reachingSidewalk' | 'resumingDestination';

export interface CrossingContext {
  readonly nearestIntersection: (x: number, z: number, maxDist: number) => { id: string; x: number; z: number } | null;
  readonly pedestrianSignal: (intersectionId: string, crossingAxis: 'ns' | 'ew') => 'walk' | 'wait';
  readonly hasApproachingVehicle?: (x: number, z: number, radius: number) => boolean;
}

export interface NPCControllerContext {
  readonly grid: NavigationGrid;
  readonly world: StaticCollisionWorld;
  readonly seats: readonly SeatPoint[];
  readonly seatRegistry: SeatRegistry;
  readonly config: NPCConfiguration;
  readonly rand: () => number;
  readonly playerPosition: { readonly x: number; readonly z: number };
  readonly neighbors?: readonly { readonly x: number; readonly z: number; readonly id: string }[];
  readonly getNpcById?: (id: string) => NPCController | undefined;
  readonly timeOfDay?: DayPeriod;
  readonly crossing?: CrossingContext;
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
  private socialPartnerId: string | null = null;
  private queuePointId: string | null = null;
  private queueFaceX = 0;
  private queueFaceZ = 0;
  private queueTargetX = Number.NaN;
  private queueTargetZ = Number.NaN;
  private groupId: string | null = null;
  private groupLeaderId: string | null = null;
  private groupFollowOffsetX = 0;
  private groupFollowOffsetZ = 0;
  private groupUntil = 0;
  private groupRepathCooldown = 0;
  private activityKind: import('./NPCTypes').NPCActivityKind | null = null;
  private activityPointId: string | null = null;
  private activityUntil = 0;
  private activityCooldown = 3 + Math.random() * 4;
  private reactionCooldown = 2 + Math.random() * 3;
  private reactionUntil = 0;
  private reactionMood: import('./NPCTypes').NPCMood | null = null;

  // Stage 5.3 Phase F: vehicle-threat overlay (startle -> dodge -> recover).
  private vehicleReaction: NPCVehicleReactionPhase | 'none' = 'none';
  private vehicleReactionTime = 0;
  private vehicleReactionVehicleId: string | null = null;
  private vehicleReactionCount = 0;
  private pendingDodge = false;
  private dodgeDirX = 0;
  private dodgeDirZ = 0;
  private dodgeTargetX = 0;
  private dodgeTargetZ = 0;
  private dodgeStuckTime = 0;

  // Stage 5.7.1: pedestrian crossing state machine (overlay).
  private crossingState: CrossingState = 'none';
  private crossingTimer = 0;
  private crossingIntersectionId: string | null = null;
  private crossingAxis: 'ns' | 'ew' = 'ns';
  private crossingWaitX = 0;
  private crossingWaitZ = 0;
  private crossingTargetX = 0;
  private crossingTargetZ = 0;
  private crossingResumeX = 0;
  private crossingResumeZ = 0;

  public constructor(def: NPCDefinition, shared: NPCSharedResources, world: StaticCollisionWorld) {
    this.def = def;
    this.homeX = def.spawn.x;
    this.homeZ = def.spawn.z;
    const appearance = {
      ...def.appearance,
      heightScale: def.appearance.heightScale ?? (def.ageGroup === 'elder' ? 0.94 : def.ageGroup === 'young' ? 0.95 : 1.0),
      bulkScale: def.appearance.bulkScale ?? (def.role === 'worker' ? 1.05 : def.role === 'elder' ? 0.96 : 1.0),
    };
    this.rig = new NPCRig(shared, appearance);
    this.movement = new NPCMovement(world, def.spawn.x, 0, def.spawn.z, def.spawn.facingYaw ?? 0);
    this.movement.snapGround();
    this.lastX = this.movement.x;
    this.lastZ = this.movement.z;
    this.animation = new NPCAnimation(this.rig);
    this.stateMachine = new NPCStateMachine('idle');
    this.stateDuration = 0.5 + ((Math.abs(this.hashId()) % 100) / 100) * 1.5;
    this.syncTransform();
  }

  private hashId(): number {
    let h = 0;
    for (let i = 0; i < this.def.id.length; i += 1) h = (h * 31 + this.def.id.charCodeAt(i)) | 0;
    return h;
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
      // Keep timers progressing slowly so NPCs don't feel frozen on re-entry.
      this.stateMachine.update(d);
      return;
    }
    this.setActive(true);

    // Visual LOD: full detail near the player, mid at medium range, minimal
    // (silhouette + face) for far-but-active NPCs.
    this.rig.setDetail(pDistSq > activeSq ? 'low' : pDistSq > activeSq * 0.36 ? 'mid' : 'high');

    const far = pDistSq > activeSq;
    if (far) {
      if (this.farAccumulator < ctx.config.farUpdateInterval) {
        return;
      }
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
    this.reactionCooldown = Math.max(0, this.reactionCooldown - dt);
    if (this.reactionUntil > 0) {
      this.reactionUntil -= dt;
      if (this.reactionUntil <= 0) { this.reactionUntil = 0; this.reactionMood = null; }
    }

    // Stage 5.3 Phase F: vehicle-threat overlay suspends the normal routine.
    if (this.vehicleReaction !== 'none') {
      if (this.crossingState !== 'none') { this.crossingState = 'none'; this.crossingIntersectionId = null; }
      this.stepVehicleReaction(dt, ctx);
      this.syncTransform();
      if (!far || this.farAccumulator === 0) {
        this.animation.update(Math.min(dt, 0.05), {
          horizontalSpeed: this.movement.horizontalSpeed,
          state: 'idle',
          activity: null,
          mood: 'surprised',
          lookYaw: 0,
          lookPitch: this.vehicleReaction === 'recover' ? 0.05 : -0.06,
          gesture: 0,
          reaction: this.vehicleReaction,
        });
      }
      return;
    }

    // Stage 5.7.1: crossing overlay (safe street crossing state machine).
    if (this.crossingState !== 'none') {
      this.updateCrossing(ctx, dt);
      this.syncTransform();
      this.animation.update(Math.min(dt, 0.05), {
        horizontalSpeed: this.movement.horizontalSpeed,
        state: this.crossingState === 'waitingForSignal' || this.crossingState === 'checkingTraffic' ? 'idle' : 'walking',
        activity: null,
        mood: this.crossingState === 'checkingTraffic' ? 'attentive' : 'neutral',
        lookYaw: 0,
        lookPitch: 0,
        gesture: 0,
        reaction: undefined,
      });
      return;
    } else if (ctx.crossing && (this.stateMachine.getState() === 'walking' || this.stateMachine.getState() === 'wandering')) {
      // Opportunistic start when approaching a signalized crossing.
      const inter = ctx.crossing.nearestIntersection(this.movement.x, this.movement.z, 8.5);
      if (inter) {
        const dx = inter.x - this.movement.x;
        const dz = inter.z - this.movement.z;
        const axis: 'ns' | 'ew' = Math.abs(dx) > Math.abs(dz) ? 'ns' : 'ew';
        const signal = ctx.crossing.pedestrianSignal(inter.id, axis);
        const nearRoad = axis === 'ns' ? Math.abs(dz) < 7.0 && Math.abs(dx) < 9.5 : Math.abs(dx) < 7.0 && Math.abs(dz) < 9.5;
        if (nearRoad && (signal === 'wait' || Math.random() < 0.08)) {
          this.beginCrossing(ctx);
          if (this.crossingState !== 'none') {
            this.updateCrossing(ctx, 0);
            this.syncTransform();
            return;
          }
        }
      }
    }

    const state = this.stateMachine.getState();

    if (state === 'talking') {
      this.movement.horizontalSpeed = 0;
      this.movement.clearPath();
      this.movement.snapGround();
      if (this.stateMachine.getStateTime() >= this.stateDuration) {
        this.socialPartnerId = null;
        this.chooseNextState(ctx);
      }
    } else if (state === 'queueing' || state === 'shopping') {
      this.movement.horizontalSpeed = 0;
      this.movement.clearPath();
      this.movement.snapGround();
      if (this.queuePointId) {
        this.faceToward(this.queueFaceX, this.queueFaceZ);
      } else if (this.stateMachine.getStateTime() >= this.stateDuration) {
        this.chooseNextState(ctx);
      }
    } else if (state === 'walking' || state === 'wandering') {
      let followerHolding = false;
      if (this.isGroupFollower()) {
        followerHolding = this.updateGroupFollow(ctx, dt);
      }
      if (followerHolding) {
        this.movement.horizontalSpeed = 0;
        this.movement.snapGround();
        this.stuckTime = 0;
      } else {
        const speed = (this.def.speedMps ?? ctx.config.walkSpeed) * (far ? 0.88 : 1);
        let arrived = false;
        let remaining = clamp(dt, 0, 0.25);
        while (remaining > 1e-4) {
          const d = Math.min(0.05, remaining);
          arrived = this.movement.update(d, speed, ctx.config.turnSpeed, ctx.config.arrivalDistance);
          remaining -= d;
          if (arrived) break;
        }
        this.applySeparation(ctx);
        this.trackStuck(dt);
        if (arrived || this.stuckTime > 2.0) {
          this.stuckTime = 0;
          this.movement.clearPath();
          if (this.queuePointId) {
            this.faceToward(this.queueFaceX, this.queueFaceZ);
            this.stateMachine.transition('queueing');
            this.stateDuration = 999;
          } else if (this.isGroupFollower()) {
            // keep following; manager may dissolve group
            this.stateMachine.transition('wandering');
            this.stateDuration = 999;
          } else {
            this.chooseNextState(ctx);
          }
        }
      }
    } else {
      this.movement.horizontalSpeed = 0;
      this.movement.snapGround();
      if (this.stateMachine.getStateTime() >= this.stateDuration) {
        this.chooseNextState(ctx);
      }
    }

    this.syncTransform();
    // LOD: far NPCs animate at lower rate
    if (!far || this.farAccumulator === 0) {
      const animState = this.stateMachine.getState();
      let lookYaw = 0;
      let lookPitch = 0;
      let gesture = 0;
      let mood: 'neutral' | 'interested' | 'attentive' | 'conversing' | 'curious' | 'resting' | 'surprised' = 'neutral';
      const dxp = ctx.playerPosition.x - this.movement.x;
      const dzp = ctx.playerPosition.z - this.movement.z;
      const playerDist = Math.hypot(dxp, dzp);
      const toPlayerYaw = Math.atan2(dxp, dzp) - this.movement.facingYaw;
      const norm = (a: number) => { let x = a; while (x > Math.PI) x -= Math.PI * 2; while (x < -Math.PI) x += Math.PI * 2; return x; };
      const relYaw = norm(toPlayerYaw);
      const personality = this.getPersonality();

      if (animState === 'talking') {
        mood = 'conversing';
        gesture = 0.4 + personality.talkativeness * 0.4;
        if (playerDist < 3.5) { lookYaw = clamp(relYaw, -1.0, 1.0); lookPitch = -0.02; }
      } else if (animState === 'observing') {
        mood = 'curious';
        gesture = 0.1;
        if (playerDist < 8 && Math.abs(relYaw) < 1.4 && personality.environmentAttention > 0.25) {
          lookYaw = clamp(relYaw, -1.0, 1.0) * (0.5 + personality.curiosity * 0.5);
          lookPitch = -0.03;
          if (playerDist < 2.5) mood = 'attentive';
        }
      } else if (animState === 'waiting' || animState === 'queueing') {
        mood = playerDist < 2.2 ? 'attentive' : 'neutral';
        if (playerDist < 4 && Math.abs(relYaw) < 1.2) { lookYaw = clamp(relYaw, -0.8, 0.8) * 0.6; }
      } else if (animState === 'shopping') {
        mood = 'interested';
        gesture = 0.2;
      } else if (animState === 'sitting') {
        mood = 'resting';
        if (playerDist < 4 && Math.abs(relYaw) < 1.2) { lookYaw = clamp(relYaw, -0.9, 0.9) * 0.5; }
      } else if ((animState === 'idle' || animState === 'wandering') && playerDist < 3.0 && Math.abs(relYaw) < 1.0) {
        if (personality.curiosity > 0.45 || personality.environmentAttention > 0.5) {
          lookYaw = clamp(relYaw, -0.7, 0.7) * (0.4 + personality.curiosity * 0.4);
          mood = playerDist < 1.8 ? 'attentive' : 'interested';
        }
      }

      const reaction = this.getReactionMood();
      if (reaction) {
        mood = reaction;
        if (playerDist < 8) {
          lookYaw = clamp(relYaw, -1.0, 1.0) * 0.8;
          if (reaction === 'surprised') lookPitch = -0.08;
        }
      }

      this.animation.update(Math.min(dt, 0.05), {
        horizontalSpeed: this.movement.horizontalSpeed,
        state: animState,
        activity: this.activityKind,
        mood,
        lookYaw,
        lookPitch,
        gesture,
      });
    }
  }

  // ------------------------------------------------------------------
  // Stage 5.3 Phase F: vehicle threat reactions.
  // ------------------------------------------------------------------
  public getVehicleReaction(): NPCVehicleReactionPhase | null {
    return this.vehicleReaction === 'none' ? null : this.vehicleReaction;
  }

  public isInVehicleReaction(): boolean {
    return this.vehicleReaction !== 'none';
  }

  public getVehicleReactionCount(): number {
    return this.vehicleReactionCount;
  }

  public getVehicleReactionVehicleId(): string | null {
    return this.vehicleReactionVehicleId;
  }

  /**
   * Starts (or escalates) a reaction to an approaching vehicle. Any active
   * conversation, queue slot, activity or group walk is interrupted and the
   * released registrations are returned so the manager can vacate them.
   */
  public reactToVehicle(assessment: VehicleThreatAssessment): NPCVehicleReactionRelease | null {
    if (!this.active) return null;
    if (this.vehicleReaction === 'startle') {
      // Already startled: if the car is now on a collision course, dodge.
      if (assessment.dodge && !this.pendingDodge) {
        this.pendingDodge = true;
        this.vehicleReactionVehicleId = assessment.vehicleId;
        this.vehicleReactionCount += 1;
        this.setDodgeTarget(assessment);
      }
      return null;
    }
    if (this.vehicleReaction !== 'none') return null;

    const release = this.prepareForVehicleReaction();
    this.vehicleReactionVehicleId = assessment.vehicleId;
    this.vehicleReactionCount += 1;
    this.pendingDodge = assessment.dodge;
    if (assessment.dodge) this.setDodgeTarget(assessment);
    this.vehicleReaction = 'startle';
    this.vehicleReactionTime = assessment.dodge ? 0.2 : 0.32;
    this.faceToward(assessment.vehicleX, assessment.vehicleZ);
    this.movement.horizontalSpeed = 0;
    this.movement.snapGround();
    return release;
  }

  private setDodgeTarget(assessment: VehicleThreatAssessment): void {
    this.dodgeDirX = assessment.dodgeX;
    this.dodgeDirZ = assessment.dodgeZ;
    this.dodgeTargetX = this.movement.x + assessment.dodgeX * assessment.dodgeDistance;
    this.dodgeTargetZ = this.movement.z + assessment.dodgeZ * assessment.dodgeDistance;
    this.dodgeStuckTime = 0;
  }

  private prepareForVehicleReaction(): NPCVehicleReactionRelease {
    const state = this.stateMachine.getState();
    const release: NPCVehicleReactionRelease = {
      queuePointId: this.queuePointId,
      activityKind: this.activityKind,
      activityPointId: this.activityPointId,
      seatId: this.reservedSeatId,
      socialPartnerId: this.socialPartnerId,
      groupId: this.groupId,
      interrupted:
        state === 'talking' || state === 'queueing' || state === 'shopping' || state === 'sitting' ||
        this.queuePointId !== null || this.activityKind !== null || this.groupId !== null || this.socialPartnerId !== null,
    };
    this.socialPartnerId = null;
    this.queuePointId = null;
    this.queueTargetX = Number.NaN;
    this.queueTargetZ = Number.NaN;
    this.activityKind = null;
    this.activityPointId = null;
    this.activityUntil = 0;
    this.activityCooldown = 5;
    this.reservedSeatId = null;
    this.groupId = null;
    this.groupLeaderId = null;
    this.groupFollowOffsetX = 0;
    this.groupFollowOffsetZ = 0;
    this.groupUntil = 0;
    this.groupRepathCooldown = 0;
    this.movement.clearPath();
    this.movement.horizontalSpeed = 0;
    this.reactionMood = null;
    this.reactionUntil = 0;
    this.stuckTime = 0;
    if (state !== 'idle') this.stateMachine.transition('idle');
    this.stateDuration = 0.3;
    return release;
  }

  /** Breaks a conversation link when the partner has run off. */
  public clearSocialPartner(partnerId?: string): void {
    if (partnerId !== undefined && this.socialPartnerId !== partnerId) return;
    this.socialPartnerId = null;
  }

  private stepVehicleReaction(dt: number, ctx: NPCControllerContext): void {
    this.vehicleReactionTime -= dt;
    const phase = this.vehicleReaction;
    if (phase === 'startle') {
      this.movement.horizontalSpeed = 0;
      this.movement.snapGround();
      if (this.vehicleReactionTime <= 0) {
        if (this.pendingDodge) {
          this.vehicleReaction = 'dodge';
          this.vehicleReactionTime = 1.15;
          this.dodgeStuckTime = 0;
        } else {
          this.beginRecover();
        }
      }
      return;
    }
    if (phase === 'dodge') {
      const dx = this.dodgeTargetX - this.movement.x;
      const dz = this.dodgeTargetZ - this.movement.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= 0.18 || this.vehicleReactionTime <= 0) {
        this.movement.horizontalSpeed = 0;
        this.movement.snapGround();
        this.beginRecover();
        return;
      }
      const speed = 4.6;
      const move = Math.min(dist, speed * dt);
      const dirX = dx / dist;
      const dirZ = dz / dist;
      const beforeX = this.movement.x;
      const beforeZ = this.movement.z;
      this.movement.x += dirX * move;
      this.movement.z += dirZ * move;
      const pos = { x: this.movement.x, y: this.movement.y, z: this.movement.z };
      ctx.world.resolve(pos, 0.32);
      this.movement.x = pos.x;
      this.movement.z = pos.z;
      this.movement.snapGround();
      this.movement.facingYaw = Math.atan2(dirX, dirZ);
      this.movement.horizontalSpeed = speed;
      const progressed = Math.hypot(this.movement.x - beforeX, this.movement.z - beforeZ);
      if (progressed < move * 0.35) {
        // Blocked by a wall/obstacle: try the other side of the road instead of freezing.
        this.dodgeStuckTime += dt;
        if (this.dodgeStuckTime > 0.12) {
          this.dodgeStuckTime = 0;
          this.dodgeDirX = -this.dodgeDirX;
          this.dodgeDirZ = -this.dodgeDirZ;
          this.dodgeTargetX = this.movement.x + this.dodgeDirX * 1.8;
          this.dodgeTargetZ = this.movement.z + this.dodgeDirZ * 1.8;
        }
      } else {
        this.dodgeStuckTime = 0;
      }
      return;
    }
    // recover: catch breath, look around, then resume routine.
    this.movement.horizontalSpeed = 0;
    this.movement.snapGround();
    if (this.vehicleReactionTime <= 0) this.finishVehicleReaction();
  }

  private beginRecover(): void {
    this.vehicleReaction = 'recover';
    this.vehicleReactionTime = 1.5;
    this.pendingDodge = false;
  }

  private finishVehicleReaction(): void {
    this.vehicleReaction = 'none';
    this.vehicleReactionTime = 0;
    this.vehicleReactionVehicleId = null;
    this.pendingDodge = false;
    this.movement.horizontalSpeed = 0;
    this.movement.clearPath();
    if (this.stateMachine.getState() !== 'idle') this.stateMachine.transition('idle');
    this.stateDuration = 0.5 + Math.random() * 0.9;
    this.reactionCooldown = Math.max(this.reactionCooldown, 1.2);
    this.stuckTime = 0;
  }

  public canSocialize(): boolean {
    const s = this.stateMachine.getState();
    return this.active && this.vehicleReaction === 'none' && !this.reservedSeatId && !this.queuePointId && !this.activityKind && (s === 'idle' || s === 'waiting' || s === 'observing' || s === 'wandering');
  }

  public isTalking(): boolean {
    return this.stateMachine.getState() === 'talking';
  }

  public getSocialPartnerId(): string | null {
    return this.socialPartnerId;
  }

  public beginTalking(partnerId: string, durationSeconds: number, faceX: number, faceZ: number): boolean {
    if (!this.canSocialize()) return false;
    this.movement.clearPath();
    this.movement.horizontalSpeed = 0;
    const dx = faceX - this.movement.x;
    const dz = faceZ - this.movement.z;
    if (Math.hypot(dx, dz) > 0.01) this.movement.facingYaw = Math.atan2(dx, dz);
    this.socialPartnerId = partnerId;
    this.stateDuration = Math.max(1.5, durationSeconds);
    this.stateMachine.transition('talking');
    return true;
  }

  public getRole(): string {
    return this.def.role ?? 'resident';
  }

  public getPersonality(): ResolvedNPCPersonality {
    return resolvePersonality(this.def.personality, this.def.role);
  }

  public getActivityKind(): import('./NPCTypes').NPCActivityKind | null { return this.activityKind; }
  public getActivityPointId(): string | null { return this.activityPointId; }
  public isDoingActivity(): boolean { return this.activityKind !== null; }

  public canStartActivity(): boolean {
    const s = this.stateMachine.getState();
    return this.active && this.vehicleReaction === 'none' && !this.queuePointId && !this.socialPartnerId && !this.groupId && !this.reservedSeatId && !this.activityKind
      && (s === 'idle' || s === 'waiting' || s === 'observing' || s === 'wandering');
  }

  public beginActivity(kind: import('./NPCTypes').NPCActivityKind, pointId: string, durationSeconds: number, faceYaw?: number): boolean {
    if (!this.canStartActivity()) return false;
    this.movement.clearPath();
    this.movement.horizontalSpeed = 0;
    if (typeof faceYaw === 'number') this.movement.facingYaw = faceYaw;
    this.activityKind = kind;
    this.activityPointId = pointId;
    this.activityUntil = Math.max(2, durationSeconds);
    const state = kind === 'resting' ? 'sitting' : (kind === 'observing' ? 'observing' : 'waiting');
    this.stateMachine.transition(state);
    this.stateDuration = 999;
    return true;
  }

  public interruptActivity(ctx?: { seatRegistry: { vacate: (seatId: string, occupantId: string) => void } }): { kind: import('./NPCTypes').NPCActivityKind; pointId: string | null } | null {
    if (!this.activityKind) return null;
    const info = { kind: this.activityKind, pointId: this.activityPointId };
    this.activityKind = null;
    this.activityPointId = null;
    this.activityUntil = 0;
    this.activityCooldown = 6;
    if (this.reservedSeatId && ctx) {
      ctx.seatRegistry.vacate(this.reservedSeatId, this.id);
      this.reservedSeatId = null;
    }
    if (this.stateMachine.getState() === 'waiting' || this.stateMachine.getState() === 'observing' || this.stateMachine.getState() === 'sitting') {
      this.stateMachine.transition('idle');
      this.stateDuration = 0.3;
    }
    return info;
  }

  public tickActivity(dt: number): { kind: import('./NPCTypes').NPCActivityKind; pointId: string | null } | null {
    if (!this.activityKind) {
      this.activityCooldown -= dt;
      return null;
    }
    this.activityUntil -= dt;
    if (this.activityUntil > 0) return null;
    const info = { kind: this.activityKind, pointId: this.activityPointId };
    this.activityKind = null;
    this.activityPointId = null;
    this.activityCooldown = 8 + Math.random() * 8;
    if (info.kind === 'resting') {
      this.reservedSeatId = null;
    }
    this.stateMachine.transition('idle');
    this.stateDuration = 0.4;
    return info;
  }

  public clearReservedSeat(): void { this.reservedSeatId = null; }
  public setReservedSeatId(seatId: string | null): void { this.reservedSeatId = seatId; }

  public getActivityCooldown(): number { return this.activityCooldown; }

  public canReact(): boolean {
    return this.active && this.vehicleReaction === 'none' && !this.queuePointId && this.stateMachine.getState() !== 'talking';
  }

  public triggerReaction(mood: import('./NPCTypes').NPCMood, durationSeconds: number): boolean {
    if (!this.canReact() || this.reactionCooldown > 0) return false;
    this.reactionMood = mood;
    this.reactionUntil = Math.max(0.5, durationSeconds);
    this.reactionCooldown = 4 + Math.random() * 6;
    return true;
  }

  public getReactionMood(): import('./NPCTypes').NPCMood | null {
    return this.reactionUntil > 0 ? this.reactionMood : null;
  }

  public canDoCommerce(): boolean {
    const s = this.stateMachine.getState();
    return this.active && this.vehicleReaction === 'none' && !this.reservedSeatId && !this.socialPartnerId && !this.queuePointId && !this.groupId && !this.activityKind && (s === 'idle' || s === 'wandering' || s === 'waiting' || s === 'observing');
  }

  public beginQueueing(durationSeconds: number, faceX: number, faceZ: number): boolean {
    if (!this.canDoCommerce()) return false;
    this.movement.clearPath();
    this.movement.horizontalSpeed = 0;
    const dx = faceX - this.movement.x;
    const dz = faceZ - this.movement.z;
    if (Math.hypot(dx, dz) > 0.01) this.movement.facingYaw = Math.atan2(dx, dz);
    this.stateDuration = Math.max(1, durationSeconds);
    this.stateMachine.transition('queueing');
    return true;
  }

  public beginShopping(durationSeconds: number, faceX: number, faceZ: number): boolean {
    const s = this.stateMachine.getState();
    if (this.active === false || this.reservedSeatId || this.socialPartnerId) return false;
    if (!(s === 'queueing' || s === 'waiting' || s === 'observing' || s === 'idle' || s === 'wandering')) return false;
    this.movement.clearPath();
    this.movement.horizontalSpeed = 0;
    const dx = faceX - this.movement.x;
    const dz = faceZ - this.movement.z;
    if (Math.hypot(dx, dz) > 0.01) this.movement.facingYaw = Math.atan2(dx, dz);
    this.stateDuration = Math.max(1, durationSeconds);
    this.stateMachine.transition('shopping');
    return true;
  }

  public goToPoint(grid: NavigationGrid, target: { x: number; z: number }): boolean {
    if (!this.canDoCommerce() && this.stateMachine.getState() !== 'wandering') return false;
    const ok = this.movement.setPathTo(grid, target);
    if (!ok) return false;
    this.stateMachine.transition('wandering');
    this.stateDuration = 999;
    return true;
  }

  public getQueuePointId(): string | null { return this.queuePointId; }
  public isInQueue(): boolean { return this.queuePointId !== null; }

  public getGroupId(): string | null { return this.groupId; }
  public isGroupLeader(): boolean { return this.groupId !== null && this.groupLeaderId === this.id; }
  public isGroupFollower(): boolean { return this.groupId !== null && this.groupLeaderId !== null && this.groupLeaderId !== this.id; }
  public getGroupLeaderId(): string | null { return this.groupLeaderId; }

  public canJoinGroup(): boolean {
    const s = this.stateMachine.getState();
    return this.active && this.vehicleReaction === 'none' && !this.queuePointId && !this.reservedSeatId && !this.socialPartnerId && !this.groupId && !this.activityKind && (s === 'idle' || s === 'wandering' || s === 'waiting' || s === 'observing');
  }

  public joinGroup(groupId: string, leaderId: string, durationSeconds: number, offsetX: number, offsetZ: number): void {
    this.groupId = groupId;
    this.groupLeaderId = leaderId;
    this.groupFollowOffsetX = offsetX;
    this.groupFollowOffsetZ = offsetZ;
    this.groupUntil = Math.max(4, durationSeconds);
    this.groupRepathCooldown = 0;
    if (leaderId !== this.id) {
      this.movement.clearPath();
      this.stateMachine.transition('wandering');
      this.stateDuration = 999;
    }
  }

  public clearGroup(): void {
    this.groupId = null;
    this.groupLeaderId = null;
    this.groupFollowOffsetX = 0;
    this.groupFollowOffsetZ = 0;
    this.groupUntil = 0;
    this.groupRepathCooldown = 0;
    if (this.stateMachine.getState() === 'wandering' && this.stateDuration > 900) {
      this.stateDuration = 0.2;
    }
  }

  public getGroupTimeRemaining(dt: number): number {
    this.groupUntil -= dt;
    return this.groupUntil;
  }

  public assignQueueSlot(grid: NavigationGrid, pointId: string, slotX: number, slotZ: number, faceX: number, faceZ: number): boolean {
    this.queuePointId = pointId;
    this.queueFaceX = faceX;
    this.queueFaceZ = faceZ;
    const dist = Math.hypot(slotX - this.movement.x, slotZ - this.movement.z);
    if (dist <= 0.55) {
      this.movement.clearPath();
      this.movement.horizontalSpeed = 0;
      this.faceToward(faceX, faceZ);
      this.stateMachine.transition('queueing');
      this.stateDuration = 999;
      this.queueTargetX = slotX;
      this.queueTargetZ = slotZ;
      return true;
    }
    const sameTarget = Number.isFinite(this.queueTargetX) && Math.hypot(this.queueTargetX - slotX, this.queueTargetZ - slotZ) < 0.2;
    if (sameTarget && this.movement.hasPath() && (this.stateMachine.getState() === 'walking' || this.stateMachine.getState() === 'wandering')) {
      return true;
    }
    this.queueTargetX = slotX;
    this.queueTargetZ = slotZ;
    const ok = this.movement.setPathTo(grid, { x: slotX, z: slotZ });
    if (!ok) {
      // fallback: still mark as queueing near current spot to avoid invalid state
      this.faceToward(faceX, faceZ);
      this.stateMachine.transition('queueing');
      this.stateDuration = 999;
      return true;
    }
    this.stateMachine.transition('walking');
    this.stateDuration = 999;
    return true;
  }

  public holdQueueSlot(faceX: number, faceZ: number): void {
    if (!this.queuePointId) return;
    this.queueFaceX = faceX;
    this.queueFaceZ = faceZ;
    const s = this.stateMachine.getState();
    if (s !== 'walking' && s !== 'wandering' && s !== 'shopping') {
      this.faceToward(faceX, faceZ);
      if (s !== 'queueing') this.stateMachine.transition('queueing');
      this.stateDuration = 999;
    }
  }

  public beginQueueService(faceX: number, faceZ: number): void {
    if (!this.queuePointId) return;
    this.queueFaceX = faceX;
    this.queueFaceZ = faceZ;
    this.movement.clearPath();
    this.movement.horizontalSpeed = 0;
    this.faceToward(faceX, faceZ);
    if (this.stateMachine.getState() !== 'shopping') {
      this.stateMachine.transition('shopping');
    }
    this.stateDuration = 999;
  }

  public getCrossingState(): CrossingState { return this.crossingState; }
  public isCrossing(): boolean { return this.crossingState === 'crossing' || this.crossingState === 'reachingSidewalk'; }

  private canStartCrossing(ctx: NPCControllerContext): boolean {
    const s = this.stateMachine.getState();
    if (this.vehicleReaction !== 'none') return false;
    if (s === 'sitting' || s === 'talking' || s === 'shopping' || s === 'queueing') return false;
    if (!(s === 'walking' || s === 'wandering' || s === 'idle' || s === 'waiting' || s === 'observing')) return false;
    if (!ctx.crossing) return false;
    return true;
  }

  private beginCrossing(ctx: NPCControllerContext): boolean {
    if (!this.canStartCrossing(ctx) || !ctx.crossing) return false;
    const inter = ctx.crossing.nearestIntersection(this.movement.x, this.movement.z, 9);
    if (!inter) return false;
    const dx = inter.x - this.movement.x;
    const dz = inter.z - this.movement.z;
    const axis: 'ns' | 'ew' = Math.abs(dx) > Math.abs(dz) ? 'ns' : 'ew'; // axis pedestrian moves along
    const signal = ctx.crossing.pedestrianSignal(inter.id, axis);
    const nearCross = axis === 'ns' ? Math.abs(dz) < 7.5 && Math.abs(dx) < 10 : Math.abs(dx) < 7.5 && Math.abs(dz) < 10;
    if (!nearCross) return false;
    if (signal === 'walk' && Math.random() > 0.35) return false; // avoid over-triggering
    const offset = 6.2;
    const waitOffset = 5.0;
    const side = axis === 'ns' ? (dx >= 0 ? -1 : 1) : (dz >= 0 ? -1 : 1);
    const waitX = axis === 'ns' ? inter.x + side * waitOffset : this.movement.x;
    const waitZ = axis === 'ew' ? inter.z + side * waitOffset : this.movement.z;
    const targetX = axis === 'ns' ? inter.x - side * waitOffset : this.movement.x;
    const targetZ = axis === 'ew' ? inter.z - side * waitOffset : this.movement.z;
    const resumeX = axis === 'ns' ? inter.x - side * offset : this.movement.x;
    const resumeZ = axis === 'ew' ? inter.z - side * offset : this.movement.z;
    this.crossingState = 'walkingToCrossing';
    this.crossingTimer = 0;
    this.crossingIntersectionId = inter.id;
    this.crossingAxis = axis;
    this.crossingWaitX = waitX; this.crossingWaitZ = waitZ;
    this.crossingTargetX = targetX; this.crossingTargetZ = targetZ;
    this.crossingResumeX = resumeX; this.crossingResumeZ = resumeZ;
    this.movement.setPathTo(ctx.grid, { x: waitX, z: waitZ });
    return true;
  }

  private updateCrossing(ctx: NPCControllerContext, dt: number): boolean {
    if (this.crossingState === 'none' || !ctx.crossing) return false;
    this.crossingTimer += dt;
    const id = this.crossingIntersectionId;
    if (!id) { this.crossingState = 'none'; return false; }
    const signal = ctx.crossing.pedestrianSignal(id, this.crossingAxis);
    const near = (x:number,z:number) => Math.hypot(x - this.movement.x, z - this.movement.z) < 0.85;
    const speed = (this.def.speedMps ?? ctx.config.walkSpeed) * 0.95;

    switch (this.crossingState) {
      case 'walkingToCrossing':
        this.movement.setPathTo(ctx.grid, { x: this.crossingWaitX, z: this.crossingWaitZ });
        this.movement.update(dt, speed, 6, 0.6);
        if (near(this.crossingWaitX, this.crossingWaitZ) || this.crossingTimer > 5) {
          this.crossingState = signal === 'walk' ? 'checkingTraffic' : 'waitingForSignal';
          this.crossingTimer = 0;
          this.movement.clearPath();
          this.movement.horizontalSpeed = 0;
        }
        return true;
      case 'waitingForSignal':
        this.movement.horizontalSpeed = 0;
        this.faceToward(this.crossingTargetX, this.crossingTargetZ);
        if (signal === 'walk') { this.crossingState = 'checkingTraffic'; this.crossingTimer = 0; }
        if (this.crossingTimer > 20) { this.crossingState = 'none'; } // fail-safe
        return true;
      case 'checkingTraffic': {
        this.movement.horizontalSpeed = 0;
        this.faceToward(this.crossingTargetX, this.crossingTargetZ);
        const blocked = ctx.crossing.hasApproachingVehicle?.(this.movement.x, this.movement.z, 8) ?? false;
        if (!blocked || this.crossingTimer > 1.2) {
          this.crossingState = 'crossing'; this.crossingTimer = 0;
          this.movement.setPathTo(ctx.grid, { x: this.crossingTargetX, z: this.crossingTargetZ });
        }
        return true;
      }
      case 'crossing':
        this.movement.setPathTo(ctx.grid, { x: this.crossingTargetX, z: this.crossingTargetZ });
        this.movement.update(dt, speed, 6, 0.6);
        // finish crossing even if signal changes
        if (near(this.crossingTargetX, this.crossingTargetZ) || this.crossingTimer > 7) {
          this.crossingState = 'reachingSidewalk'; this.crossingTimer = 0;
          this.movement.setPathTo(ctx.grid, { x: this.crossingResumeX, z: this.crossingResumeZ });
        }
        return true;
      case 'reachingSidewalk':
        this.movement.setPathTo(ctx.grid, { x: this.crossingResumeX, z: this.crossingResumeZ });
        this.movement.update(dt, speed, 6, 0.6);
        if (near(this.crossingResumeX, this.crossingResumeZ) || this.crossingTimer > 4) {
          this.crossingState = 'resumingDestination'; this.crossingTimer = 0;
        }
        return true;
      case 'resumingDestination':
        this.crossingState = 'none';
        this.crossingIntersectionId = null;
        this.stateDuration = Math.min(this.stateDuration, 0.1);
        return false;
      default:
        this.crossingState = 'none';
        return false;
    }
  }

  /** Simple crossing wait used by traffic-light integration. */
  public holdForCrossing(seconds: number): void {
    const s = this.stateMachine.getState();
    if (s === 'sitting' || s === 'talking' || s === 'shopping' || s === 'queueing') return;
    if (this.vehicleReaction !== 'none' || this.crossingState !== 'none') return;
    this.movement.clearPath();
    this.movement.horizontalSpeed = 0;
    if (s !== 'idle') this.stateMachine.transition('idle');
    this.stateDuration = Math.max(this.stateDuration, seconds);
  }

  public clearQueueState(): void {
    this.queuePointId = null;
    this.queueTargetX = Number.NaN;
    this.queueTargetZ = Number.NaN;
  }

  public finishQueue(): void {
    this.queuePointId = null;
    this.queueTargetX = Number.NaN;
    this.queueTargetZ = Number.NaN;
    const s = this.stateMachine.getState();
    if (s === 'queueing' || s === 'shopping') {
      this.stateMachine.transition('idle');
      this.stateDuration = 0.2;
    }
  }

  private faceToward(faceX: number, faceZ: number): void {
    const dx = faceX - this.movement.x;
    const dz = faceZ - this.movement.z;
    if (Math.hypot(dx, dz) > 0.01) this.movement.facingYaw = Math.atan2(dx, dz);
  }

  private updateGroupFollow(ctx: NPCControllerContext, dt: number): boolean {
    if (!this.groupLeaderId || !ctx.getNpcById) return false;
    const leader = ctx.getNpcById(this.groupLeaderId);
    if (!leader || !leader.isActive()) {
      this.clearGroup();
      return false;
    }
    // offset relative to leader facing
    const yaw = leader.movement.facingYaw;
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    const ox = this.groupFollowOffsetX * cos + this.groupFollowOffsetZ * sin;
    const oz = -this.groupFollowOffsetX * sin + this.groupFollowOffsetZ * cos;
    const tx = leader.movement.x + ox;
    const tz = leader.movement.z + oz;
    const dx = tx - this.movement.x;
    const dz = tz - this.movement.z;
    const dist = Math.hypot(dx, dz);

    if (dist < 0.75) {
      this.movement.clearPath();
      this.movement.horizontalSpeed = 0;
      this.faceToward(leader.movement.x, leader.movement.z);
      return true;
    }

    this.groupRepathCooldown -= dt;
    if (this.groupRepathCooldown <= 0 || !this.movement.hasPath()) {
      this.groupRepathCooldown = 0.8 + (this.id.charCodeAt(0) % 5) * 0.1;
      this.movement.setPathTo(ctx.grid, { x: tx, z: tz });
    }
    return false;
  }

  private applySeparation(ctx: NPCControllerContext): void {
    const neighbors = ctx.neighbors;
    if (!neighbors || neighbors.length === 0) return;
    const r = ctx.config.separationRadius;
    const rSq = r * r;
    let pushX = 0;
    let pushZ = 0;
    for (const other of neighbors) {
      if (other.id === this.id) continue;
      const dx = this.movement.x - other.x;
      const dz = this.movement.z - other.z;
      const dSq = dx * dx + dz * dz;
      if (dSq <= 1e-6 || dSq > rSq) continue;
      const d = Math.sqrt(dSq);
      const push = (r - d) / r;
      pushX += (dx / d) * push;
      pushZ += (dz / d) * push;
    }
    const len = Math.hypot(pushX, pushZ);
    if (len <= 1e-5) return;
    this.movement.x += (pushX / len) * Math.min(0.03, len * 0.02);
    this.movement.z += (pushZ / len) * Math.min(0.03, len * 0.02);
    // Keep separation from pushing NPCs into static solids.
    const pos = { x: this.movement.x, y: this.movement.y, z: this.movement.z };
    ctx.world.resolve(pos, 0.32);
    this.movement.x = pos.x;
    this.movement.z = pos.z;
    this.movement.snapGround();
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
    if (current === 'talking') {
      this.socialPartnerId = null;
    }
    if (current === 'queueing' || current === 'shopping') {
      this.queuePointId = null;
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

  private pickRoutineDestination(period: DayPeriod, rand: () => number): { x: number; z: number } | null {
    const r = this.def.routine;
    if (!r) return null;
    const role = this.def.role ?? 'resident';
    const choices: { x: number; z: number }[] = [];
    if (period === 'morning') {
      if (r.work) choices.push(r.work);
      if (role === 'student' || role === 'worker' || role === 'vendor') { if (r.work) choices.push(r.work); }
      choices.push(r.home);
    } else if (period === 'afternoon') {
      if (r.work) choices.push(r.work);
      if (r.leisure) choices.push(...r.leisure);
      choices.push(r.home);
    } else if (period === 'dusk') {
      if (r.leisure) choices.push(...r.leisure);
      choices.push(r.home);
      if (r.work && (role === 'vendor' || role === 'worker')) choices.push(r.work);
    } else {
      choices.push(r.home);
      if (r.leisure && rand() < 0.25) choices.push(...r.leisure);
    }
    if (choices.length === 0) return null;
    return choices[Math.floor(rand() * choices.length)] ?? null;
  }

  private planWander(ctx: NPCControllerContext): boolean {
    const radius = Math.max(4, this.def.spawn.wanderRadius ?? ctx.config.wanderRadius);

    // Routine-driven destination (sometimes)
    const routineTarget = this.pickRoutineDestination(ctx.timeOfDay ?? 'morning', ctx.rand);
    if (routineTarget && ctx.rand() < 0.4) {
      const tx = routineTarget.x + (ctx.rand() - 0.5) * 2.5;
      const tz = routineTarget.z + (ctx.rand() - 0.5) * 2.5;
      if (ctx.grid.isWalkableWorld(tx, tz) && Math.hypot(tx - this.movement.x, tz - this.movement.z) > 1.5) {
        const ok = this.movement.setPathTo(ctx.grid, { x: tx, z: tz });
        if (ok) return true;
      } else {
        const near = ctx.grid.findNearestWalkable(tx, tz, 4);
        if (near) {
          const ok = this.movement.setPathTo(ctx.grid, { x: near.x, z: near.z });
          if (ok) return true;
        }
      }
    }

    // Bias from current position for continuous roaming, but keep inside home zone.
    for (let i = 0; i < 12; i += 1) {
      const angle = ctx.rand() * Math.PI * 2;
      const r = 1.8 + ctx.rand() * Math.min(radius, 10);
      let tx = this.movement.x + Math.cos(angle) * r;
      let tz = this.movement.z + Math.sin(angle) * r;
      // Clamp to home zone
      const dx = tx - this.homeX;
      const dz = tz - this.homeZ;
      const dHome = Math.hypot(dx, dz);
      if (dHome > radius) {
        const k = radius / dHome;
        tx = this.homeX + dx * k;
        tz = this.homeZ + dz * k;
      }
      if (!ctx.grid.isWalkableWorld(tx, tz)) continue;
      if (Math.hypot(tx - this.movement.x, tz - this.movement.z) < 1.4) continue;
      const ok = this.movement.setPathTo(ctx.grid, { x: tx, z: tz });
      if (ok) return true;
    }
    // fallback: try a point around home anchor
    for (let i = 0; i < 8; i += 1) {
      const angle = ctx.rand() * Math.PI * 2;
      const r = 1.5 + ctx.rand() * radius;
      const tx = this.homeX + Math.cos(angle) * r;
      const tz = this.homeZ + Math.sin(angle) * r;
      if (!ctx.grid.isWalkableWorld(tx, tz)) continue;
      const ok = this.movement.setPathTo(ctx.grid, { x: tx, z: tz });
      if (ok) return true;
    }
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
