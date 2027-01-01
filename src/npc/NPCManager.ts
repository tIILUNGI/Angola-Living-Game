import type { Object3D } from 'three';
import { Group } from 'three';
import type { NavigationGrid } from '../navigation/NavigationGrid';
import type { StaticCollisionWorld } from '../physics/StaticCollisionWorld';
import type { SeatPoint, SeatRegistry } from '../systems/SeatSystem';
import { NPCController, type NPCVehicleReactionRelease } from './NPCController';
import { assessVehicleThreat, type VehicleThreat } from './NPCVehicleReaction';
import { DEFAULT_NPC_CONFIGURATION, resolveNPCConfiguration, type NPCConfiguration, type NPCDensityProfile } from './NPCConfiguration';
import { NPCRegistry } from './NPCRegistry';
import { createNPCSharedResources, type NPCSharedResources } from './NPCRig';
import { PRENDA_NPC_DEFINITIONS } from './NPCSpawnCatalog';
import type { NPCDefinition } from './NPCTypes';
import { NPCQueueSystem, PRENDA_QUEUE_POINTS } from './NPCQueueSystem';
import { NPCActivityPointRegistry, PRENDA_ACTIVITY_POINTS, buildBenchActivityPoints, type NPCActivityPoint } from './NPCActivityPoints';
import type { CrossingContext } from './NPCController';

export interface NPCManagerOptions {
  readonly parent: Object3D;
  readonly world: StaticCollisionWorld;
  readonly grid: NavigationGrid;
  readonly seatRegistry: SeatRegistry;
  readonly seats: readonly SeatPoint[];
  readonly density?: NPCDensityProfile;
  readonly config?: Partial<NPCConfiguration>;
  readonly definitions?: readonly NPCDefinition[];
}

export interface NPCDebugState {
  readonly total: number;
  readonly active: number;
  readonly sleeping: number;
  readonly states: Record<string, number>;
  readonly mid?: number;
  readonly groups?: number;
  readonly queued?: number;
  /** Stage 5.3: NPCs currently reacting to a vehicle threat. */
  readonly vehicleReacting?: number;
  readonly dodging?: number;
  readonly startled?: number;
  readonly recovering?: number;
  readonly vehicleReactionCount?: number;
}

function mulberry32(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), t | 1);
    r ^= r + Math.imul(r ^ (r >>> 7), r | 61);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function isSafeSpawn(
  def: NPCDefinition,
  grid: NavigationGrid,
  world: StaticCollisionWorld,
  playerSpawn: { x: number; z: number } | null,
): boolean {
  const { x, z } = def.spawn;
  if (!grid.isWalkableWorld(x, z)) return false;
  // must not be inside a solid collider footprint (grid clearance can still be edge-case)
  const ground = world.groundHeightAt(x, z, 0);
  if (!Number.isFinite(ground)) return false;
  // avoid player spawn point
  if (playerSpawn) {
    const d = Math.hypot(x - playerSpawn.x, z - playerSpawn.z);
    if (d < 4) return false;
  }
  return true;
}

export class NPCManager {
  public readonly group: Group;
  public readonly registry: NPCRegistry;
  private readonly shared: NPCSharedResources;
  private readonly world: StaticCollisionWorld;
  private readonly grid: NavigationGrid;
  private readonly seatRegistry: SeatRegistry;
  private readonly seats: readonly SeatPoint[];
  private config: NPCConfiguration;
  private readonly rand: () => number;
  private disposed = false;
  private socialCooldown = 2;
  private readonly queues: NPCQueueSystem;
  private groupCooldown = 6;
  private groupSeq = 0;
  private readonly familiarity = new Map<string, number>();
  private readonly activityPoints: NPCActivityPoint[] = [];
  private readonly activityRegistry = new NPCActivityPointRegistry();
  private activityCooldown = 5;
  private readonly nightDeactivated = new Set<string>();
  private cachedById: Map<string, NPCController> | null = null;
  private crossingContext: CrossingContext | null = null;

  public setCrossingContext(ctx: CrossingContext | null): void {
    this.crossingContext = ctx;
  }

  public applyQuality(q: { npcActiveRadius: number; npcMaxActive: number; npcFarUpdateInterval: number }): void {
    const sleepRadius = Math.max(q.npcActiveRadius + 12, Math.round(q.npcActiveRadius * 1.6));
    this.config = {
      ...this.config,
      activeRadius: q.npcActiveRadius,
      sleepRadius,
      maxActive: q.npcMaxActive,
      farUpdateInterval: q.npcFarUpdateInterval,
    };
  }

  public constructor(options: NPCManagerOptions) {
    const density = options.density ?? options.config?.density ?? DEFAULT_NPC_CONFIGURATION.density;
    this.config = { ...resolveNPCConfiguration(density), ...(options.config ?? {}), density };
    this.world = options.world;
    this.grid = options.grid;
    this.seatRegistry = options.seatRegistry;
    this.seats = options.seats;
    this.rand = mulberry32(0x504e4441); // 'PNDA'
    this.group = new Group();
    this.group.name = 'npcs';
    options.parent.add(this.group);
    this.registry = new NPCRegistry();
    this.shared = createNPCSharedResources();
    this.queues = new NPCQueueSystem(PRENDA_QUEUE_POINTS, this.grid);
    this.activityPoints = [...PRENDA_ACTIVITY_POINTS, ...buildBenchActivityPoints(this.seats)];

    const defs = (options.definitions ?? PRENDA_NPC_DEFINITIONS).slice(0, this.config.maxActive);
    for (const def of defs) {
      this.spawn(def, null);
    }
  }

  private withDefaultRoutine(def: NPCDefinition): NPCDefinition {
    if (def.routine) return def;
    const home = { x: def.spawn.x, z: def.spawn.z };
    const role = def.role ?? 'resident';
    const work = role === 'vendor' ? { x: -10, z: 107.5, label: 'comercio' }
      : role === 'worker' ? { x: -40, z: 20, label: 'trabalho' }
      : role === 'student' ? { x: -10, z: 18, label: 'largo' }
      : undefined;
    const leisure = [
      { x: -10, z: 18, label: 'largo' },
      { x: -10, z: 132, label: 'banga-somu' },
      { x: 140, z: -60, label: 'lote11' },
    ];
    return { ...def, routine: { home, work, leisure } };
  }

  public spawn(def: NPCDefinition, playerSpawn: { x: number; z: number } | null = null): NPCController | null {
    const resolved = this.withDefaultRoutine(def);
    if (this.disposed) return null;
    if (this.registry.has(resolved.id)) return this.registry.get(resolved.id) ?? null;
    if (this.registry.size() >= this.config.maxActive) return null;
    if (!isSafeSpawn(resolved, this.grid, this.world, playerSpawn)) return null;

    const npc = new NPCController(resolved, this.shared, this.world);
    // ensure on ground and not inside static solids
    npc.movement.snapGround();
    const pos = { x: npc.movement.x, y: npc.movement.y, z: npc.movement.z };
    this.world.resolve(pos, 0.32);
    npc.movement.x = pos.x;
    npc.movement.z = pos.z;
    npc.movement.snapGround();
    // re-validate after resolve
    if (!this.grid.isWalkableWorld(npc.movement.x, npc.movement.z)) {
      // try nearest walkable
      const nearest = this.grid.findNearestWalkable(def.spawn.x, def.spawn.z);
      if (!nearest) {
        npc.dispose({ seatRegistry: this.seatRegistry });
        return null;
      }
      npc.movement.setPosition(nearest.x, 0, nearest.z, def.spawn.facingYaw ?? 0);
      npc.movement.snapGround();
    }

    this.registry.add(npc);
    this.group.add(npc.rig.object3D);
    npc.rig.setTransform(npc.movement.x, npc.movement.y, npc.movement.z, npc.movement.facingYaw, 0);
    return npc;
  }

  public update(
    dt: number,
    playerPosition: { x: number; z: number },
    options?: {
      paused?: boolean;
      timeOfDay?: 'morning' | 'afternoon' | 'dusk' | 'night';
      /** Stage 5.3 Phase F: nearby vehicle threats for pedestrian reactions. */
      vehicleThreats?: readonly VehicleThreat[];
    },
  ): void {
    if (this.disposed) return;
    if (options?.paused) return;
    const list = this.registry.list();
    if (!this.cachedById) {
      this.cachedById = new Map(list.map((n) => [n.id, n] as const));
    }
    const threats = options?.vehicleThreats;
    if (threats && threats.length > 0) this.updateVehicleThreats(list, threats);
    // Build neighbor list only from active NPCs (sleeping NPCs don't need to avoid or be avoided).
    const neighbors: { id: string; x: number; z: number }[] = [];
    for (const n of list) {
      if (!n.isActive()) continue;
      const p = n.getPosition();
      neighbors.push({ id: n.id, x: p.x, z: p.z });
    }
    const byId = this.cachedById;
    const ctx = {
      grid: this.grid,
      world: this.world,
      seats: this.seats,
      seatRegistry: this.seatRegistry,
      config: this.config,
      rand: this.rand,
      playerPosition,
      neighbors,
      getNpcById: (id: string) => byId.get(id),
      timeOfDay: options?.timeOfDay ?? 'morning',
      crossing: this.crossingContext ?? undefined,
    } as const;
    for (const npc of list) {
      npc.update(dt, ctx);
    }
    this.updateSocial(dt, list);
    this.updateQueues(dt, list);
    this.updateGroups(dt, list);
    this.updateActivities(dt, list);
    this.updateReactions(list, playerPosition);
    this.updateCommerce(dt, list, options?.timeOfDay ?? 'morning');
    this.updateDayNightPopulation(list, options?.timeOfDay ?? 'morning', playerPosition);
  }

  /**
   * Stage 5.3 Phase F: evaluates every active pedestrian against the vehicle
   * threats, interrupts whatever they were doing and starts a startle/dodge
   * reaction; neighbours of a dodging pedestrian flinch as well.
   */
  private updateVehicleThreats(list: readonly NPCController[], threats: readonly VehicleThreat[]): void {
    const dodgers: NPCController[] = [];
    for (const npc of list) {
      if (!npc.isActive()) continue;
      const pos = npc.getPosition();
      const assessment = assessVehicleThreat(pos.x, pos.z, threats);
      if (!assessment) continue;
      // Only a startled NPC can escalate; mid-dodge/recover keep their timers.
      if (npc.isInVehicleReaction() && npc.getVehicleReaction() !== 'startle') continue;
      if (!assessment.dodge && assessment.urgency < 0.18) continue;
      const wasReacting = npc.isInVehicleReaction();
      const release = npc.reactToVehicle(assessment);
      if (release) this.releaseNpcRegistrations(npc, release);
      if (!wasReacting && assessment.dodge) dodgers.push(npc);
    }
    if (dodgers.length === 0) return;
    for (const npc of list) {
      if (!npc.isActive() || npc.isInVehicleReaction()) continue;
      const pos = npc.getPosition();
      for (const dodger of dodgers) {
        if (dodger === npc) continue;
        const dp = dodger.getPosition();
        if (Math.hypot(pos.x - dp.x, pos.z - dp.z) > 3.4) continue;
        const release = npc.reactToVehicle({
          vehicleId: dodger.getVehicleReactionVehicleId() ?? '',
          vehicleX: dp.x,
          vehicleZ: dp.z,
          timeToImpact: 99,
          lateral: 0,
          urgency: 0.4,
          dodge: false,
          dodgeX: 0,
          dodgeZ: 0,
          dodgeDistance: 0,
        });
        if (release) this.releaseNpcRegistrations(npc, release);
        break;
      }
    }
  }

  private releaseNpcRegistrations(npc: NPCController, release: NPCVehicleReactionRelease): void {
    if (release.queuePointId) this.queues.leave(npc.id);
    if (release.activityPointId) {
      this.activityRegistry.vacate(release.activityPointId, npc.id);
      const point = this.activityPoints.find((pp) => pp.id === release.activityPointId);
      if (point?.seatId) this.seatRegistry.vacate(point.seatId, npc.id);
    }
    if (release.seatId) this.seatRegistry.vacate(release.seatId, npc.id);
    if (release.socialPartnerId) {
      const partner = this.registry.get(release.socialPartnerId);
      partner?.clearSocialPartner(npc.id);
    }
  }

  private updateDayNightPopulation(list: readonly NPCController[], timeOfDay: 'morning' | 'afternoon' | 'dusk' | 'night', playerPosition: { x: number; z: number }): void {
    const sleepSq = this.config.sleepRadius * this.config.sleepRadius;
    const night = timeOfDay === 'night';
    const dusk = timeOfDay === 'dusk';
    const day = timeOfDay === 'morning' || timeOfDay === 'afternoon';
    for (const npc of list) {
      const pos = npc.getPosition();
      const d2 = (pos.x - playerPosition.x) * (pos.x - playerPosition.x) + (pos.z - playerPosition.z) * (pos.z - playerPosition.z);
      const far = d2 > sleepSq;
      const role = npc.getRole();
      const isNightLife = npc.id.includes('noite');
      const r = this.hash01(npc.id);
      let shouldRest = false;
      if (isNightLife) {
        shouldRest = day ? true : (dusk ? r > 0.75 : r > 0.95);
      } else {
        const essentialNight = role === 'vendor' || role === 'worker' || role === 'visitor';
        const keep = night ? (essentialNight ? 0.55 : 0.2) : (dusk ? (essentialNight ? 0.75 : 0.55) : 1.0);
        shouldRest = r > keep;
      }

      if (shouldRest) {
        if (far && npc.isActive() && !npc.isTalking() && !npc.isInQueue() && !npc.isDoingActivity() && !npc.getGroupId()) {
          npc.setActive(false);
          this.nightDeactivated.add(npc.id);
        }
      } else {
        if (!npc.isActive() && this.nightDeactivated.has(npc.id)) {
          npc.setActive(true);
          this.nightDeactivated.delete(npc.id);
        }
      }
    }
  }

  private hash01(id: string): number {
    let h = 0;
    for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
    return ((h >>> 0) % 1000) / 1000;
  }

  private updateQueues(dt: number, list: readonly NPCController[]): void {
    this.queues.update(dt);
    for (const npc of list) {
      const pointId = npc.getQueuePointId();
      if (!pointId) continue;
      if (!npc.isActive()) {
        this.queues.leave(npc.id);
        npc.finishQueue();
        continue;
      }
      const assignment = this.queues.getAssignment(npc.id);
      if (!assignment) {
        // removed from queue (served or cleared)
        npc.finishQueue();
        continue;
      }
      if (this.queues.isServing(npc.id)) {
        npc.beginQueueService(assignment.faceX, assignment.faceZ);
      } else {
        // ensure at correct slot; reassign if slot changed
        npc.assignQueueSlot(this.grid, assignment.pointId, assignment.x, assignment.z, assignment.faceX, assignment.faceZ);
        npc.holdQueueSlot(assignment.faceX, assignment.faceZ);
      }
    }
  }

  private updateSocial(dt: number, list: readonly NPCController[]): void {
    this.socialCooldown -= dt;
    if (this.socialCooldown > 0) return;
    this.socialCooldown = 3 + this.rand() * 4;

    const talking = list.filter((n) => n.isTalking()).length;
    if (talking >= 6) return; // max 3 pairs/groups talking

    // Find nearby candidates not already talking
    const candidates = list.filter((n) => n.canSocialize());
    // Try group of 3 occasionally
    for (let i = 0; i < candidates.length; i += 1) {
      const a = candidates[i];
      if (!a.canSocialize()) continue;
      for (let j = i + 1; j < candidates.length; j += 1) {
        const b = candidates[j];
        if (!b.canSocialize()) continue;
        const pa = a.getPosition();
        const pb = b.getPosition();
        const dab = Math.hypot(pa.x - pb.x, pa.z - pb.z);
        if (dab < 1.2 || dab > 3.0) continue;
        // try to find a 3rd
        let c: NPCController | null = null;
        for (let k = j + 1; k < candidates.length; k += 1) {
          const cand = candidates[k];
          if (!cand.canSocialize()) continue;
          const pc = cand.getPosition();
          const dac = Math.hypot(pa.x - pc.x, pa.z - pc.z);
          const dbc = Math.hypot(pb.x - pc.x, pb.z - pc.z);
          if (dac <= 3.2 && dbc <= 3.2 && dac >= 1.1) { c = cand; break; }
        }
        const chance = c ? 0.35 : 0.45;
        if (this.rand() > chance) continue;
        const dur = 3.5 + this.rand() * 4.5;
        const cx = c ? (pa.x + pb.x + c.getPosition().x) / 3 : (pa.x + pb.x) / 2;
        const cz = c ? (pa.z + pb.z + c.getPosition().z) / 3 : (pa.z + pb.z) / 2;
        const familiarAB = this.markFamiliar(a.id, b.id);
        const familiarAC = c ? this.markFamiliar(a.id, c.id) : false;
        const familiarBC = c ? this.markFamiliar(b.id, c.id) : false;
        // Familiarity makes conversations slightly more likely/longer already by being selected; keep simple.
        void familiarAB; void familiarAC; void familiarBC;
        a.beginTalking(b.id, dur, cx, cz);
        b.beginTalking(a.id, dur, cx, cz);
        if (c) c.beginTalking(a.id, dur, cx, cz);
        return;
      }
    }
  }

  private commerceCooldown = 4;
  private updateGroups(dt: number, list: readonly NPCController[]): void {
    this.groupCooldown -= dt;

    // Dissolve invalid groups
    const byId = new Map(list.map((n) => [n.id, n] as const));
    const groups = new Map<string, NPCController[]>();
    for (const n of list) {
      const gid = n.getGroupId();
      if (!gid) continue;
      const arr = groups.get(gid) ?? [];
      arr.push(n);
      groups.set(gid, arr);
    }
    for (const [gid, members] of groups) {
      const leader = members.find((m) => m.isGroupLeader()) ?? (members[0] ? byId.get(members[0].getGroupLeaderId() ?? '') : undefined);
      let dissolve = false;
      if (!leader || !leader.isActive()) dissolve = true;
      if (leader && (leader.isInQueue() || leader.getState() === 'talking' || leader.getState() === 'sitting')) dissolve = true;
      if (leader && !leader.isInQueue() && !leader.isGroupFollower()) {
        const rem = leader.getGroupTimeRemaining(dt); // decrement once per group via leader
        if (rem <= 0) dissolve = true;
        if (leader.getState() !== 'walking' && leader.getState() !== 'wandering') dissolve = true;
      }
      // follower too far / invalid
      if (!dissolve && leader) {
        for (const m of members) {
          if (m.id === leader.id) continue;
          const d = Math.hypot(m.getPosition().x - leader.getPosition().x, m.getPosition().z - leader.getPosition().z);
          if (d > 8) { dissolve = true; break; }
          if (!m.isActive() || m.isInQueue()) { dissolve = true; break; }
        }
      }
      if (dissolve) {
        for (const m of members) m.clearGroup();
        groups.delete(gid);
      }
    }

    if (this.groupCooldown > 0) return;
    this.groupCooldown = 8 + this.rand() * 8;

    const activeGroups = new Set(list.map((n) => n.getGroupId()).filter((x) => !!x));
    if (activeGroups.size >= 2) return;

    const candidates = list.filter((n) => n.canJoinGroup());
    if (candidates.length < 2) return;

    for (let i = 0; i < candidates.length; i += 1) {
      const a = candidates[i];
      if (!a.canJoinGroup()) continue;
      for (let j = i + 1; j < candidates.length; j += 1) {
        const b = candidates[j];
        if (!b.canJoinGroup()) continue;
        const pa = a.getPosition(); const pb = b.getPosition();
        const dab = Math.hypot(pa.x - pb.x, pa.z - pb.z);
        if (dab < 1.5 || dab > 4.5) continue;
        if (this.rand() > 0.35) continue;
        let c = null;
        for (let k = j + 1; k < candidates.length; k += 1) {
          const cand = candidates[k];
          if (!cand.canJoinGroup()) continue;
          const pc = cand.getPosition();
          const dac = Math.hypot(pa.x - pc.x, pa.z - pc.z);
          if (dac < 5 && dac > 1.2) { c = cand; break; }
        }
        const leader = a;
        const angle = this.rand() * Math.PI * 2;
        const dist = 8 + this.rand() * 10;
        const target = { x: leader.getPosition().x + Math.cos(angle) * dist, z: leader.getPosition().z + Math.sin(angle) * dist };
        const ok = leader.goToPoint(this.grid, target);
        if (!ok) continue;
        const gid = 'grp-' + (++this.groupSeq);
        const duration = 10 + this.rand() * 12;
        leader.joinGroup(gid, leader.id, duration, 0, 0);
        b.joinGroup(gid, leader.id, duration, -0.8, -1.1);
        if (c) c.joinGroup(gid, leader.id, duration, 0.8, -1.2);
        return;
      }
    }
  }

  private markFamiliar(a: string, b: string): boolean {
    const key = a < b ? a + '|' + b : b + '|' + a;
    const prev = this.familiarity.get(key) ?? 0;
    this.familiarity.set(key, prev + 1);
    return prev > 0;
  }

  public isFamiliar(a: string, b: string): boolean {
    const key = a < b ? a + '|' + b : b + '|' + a;
    return (this.familiarity.get(key) ?? 0) > 0;
  }

  public markFamiliarPublic(a: string, b: string): void {
    this.markFamiliar(a, b);
  }

﻿﻿  private updateReactions(list: readonly NPCController[], playerPosition: { x: number; z: number }): void {
    // lightweight: occasional reaction when player is near (no per-frame allocations beyond loop)
    for (const npc of list) {
      if (!npc.isActive() || !npc.canReact()) continue;
      const pos = npc.getPosition();
      const d = Math.hypot(pos.x - playerPosition.x, pos.z - playerPosition.z);
      if (d > 4.5) continue;
      const p = npc.getPersonality();
      const chance = (p.curiosity * 0.4 + p.environmentAttention * 0.4) * (d < 2.0 ? 0.08 : 0.03);
      if (this.rand() > chance) continue;
      const mood = (p.energy > 0.7 && this.rand() < 0.2) ? 'surprised' : (this.rand() < 0.5 ? 'interested' : 'attentive');
      npc.triggerReaction(mood, 1.2 + this.rand() * 1.8);
    }
  }
  private updateActivities(dt: number, list: readonly NPCController[]): void {
    this.activityCooldown -= dt;
    for (const npc of list) {
      const ended = npc.tickActivity(dt);
      if (ended?.pointId) {
        this.activityRegistry.vacate(ended.pointId, npc.id);
        const point = this.activityPoints.find((pp) => pp.id === ended.pointId);
        if (point?.seatId) this.seatRegistry.vacate(point.seatId, npc.id);
        if (point?.seatId) npc.clearReservedSeat();
      }
      if (!npc.isActive() && npc.isDoingActivity()) {
        const info = npc.interruptActivity({ seatRegistry: this.seatRegistry });
        if (info?.pointId) {
          this.activityRegistry.vacate(info.pointId, npc.id);
          const point = this.activityPoints.find((pp) => pp.id === info.pointId);
          if (point?.seatId) this.seatRegistry.vacate(point.seatId, npc.id);
        }
      }
    }
    if (this.activityCooldown > 0) return;
    this.activityCooldown = 4 + this.rand() * 4;

    const candidates = list.filter((n) => n.isActive() && n.canStartActivity() && n.getActivityCooldown() <= 0);
    if (candidates.length === 0) return;

    for (let attempt = 0; attempt < 6; attempt += 1) {
      const npc = candidates[Math.floor(this.rand() * candidates.length)];
      if (!npc || !npc.canStartActivity()) continue;
      const p = npc.getPersonality();
      const role = npc.getRole();

      const roll = this.rand();
      let kind: 'phone'|'reading'|'resting'|'observing'|'eating_drinking'|'working' = 'observing';
      if (role === 'vendor' && roll < 0.45) kind = 'working';
      else if (p.restFrequency > 0.6 && roll < 0.35) kind = 'resting';
      else if (p.individualActivityInterest > 0.55 && roll < 0.35) kind = this.rand() < 0.5 ? 'phone' : 'reading';
      else if (p.commerceInterest > 0.6 && roll < 0.30) kind = 'eating_drinking';
      else if (p.curiosity > 0.6 && roll < 0.45) kind = 'observing';
      else if (roll < 0.20) kind = 'phone';
      else if (roll < 0.35) kind = 'observing';
      else continue;

      const pos = npc.getPosition();
      let best: NPCActivityPoint | null = null;
      let bestD = Infinity;
      for (const point of this.activityPoints) {
        if (!point.allowed.includes(kind)) continue;
        if (!this.activityRegistry.isAvailable(point)) continue;
        if (kind === 'resting' && point.seatId && this.seatRegistry.isOccupied(point.seatId)) continue;
        const d = Math.hypot(point.x - pos.x, point.z - pos.z);
        const maxD = kind === 'working' ? 30 : 18;
        if (d > maxD || d >= bestD) continue;
        bestD = d;
        best = point;
      }
      if (!best) continue;

      const dist = Math.hypot(best.x - pos.x, best.z - pos.z);
      if (dist > 1.6) {
        const ok = npc.goToPoint(this.grid, { x: best.x, z: best.z });
        if (!ok) continue;
        return;
      }

      if (!this.activityRegistry.occupy(best.id, npc.id, best.capacity)) continue;
      if (kind === 'resting' && best.seatId) {
        const okSeat = this.seatRegistry.occupy(best.seatId, { kind: 'npc', id: npc.id });
        if (!okSeat) { this.activityRegistry.vacate(best.id, npc.id); continue; }
        npc.setReservedSeatId(best.seatId);
      }
      const dur = kind === 'resting' ? (6 + this.rand() * 8) : kind === 'working' ? (8 + this.rand() * 10) : (4 + this.rand() * 7);
      const started = npc.beginActivity(kind, best.id, dur, best.facingYaw);
      if (!started) {
        this.activityRegistry.vacate(best.id, npc.id);
        if (kind === 'resting' && best.seatId) this.seatRegistry.vacate(best.seatId, npc.id);
        continue;
      }
      return;
    }
  }

  private updateCommerce(dt: number, list: readonly NPCController[], timeOfDay: 'morning' | 'afternoon' | 'dusk' | 'night'): void {
    this.commerceCooldown -= dt;
    if (this.commerceCooldown > 0) return;
    this.commerceCooldown = 4 + this.rand() * 4;

    const nightFactor = timeOfDay === 'night' ? 0.15 : timeOfDay === 'dusk' ? 0.4 : 1;
    if (this.rand() > nightFactor) return;

    const points = this.queues.getPoints();
    const candidates = list.filter((n) => !n.isInQueue() && n.canDoCommerce());
    if (candidates.length === 0) return;

    const available = points.filter((p) => this.queues.canJoin(p.id));
    if (available.length === 0) return;
    const spot = available[Math.floor(this.rand() * available.length)];

    let chosen: NPCController | null = null;
    let best = Infinity;
    for (const n of candidates) {
      const p = n.getPersonality();
      const roleOk = (spot.roleBias ?? []).includes(n.getRole()) ? 1 : 0.35;
      const scoreChance = p.commerceInterest * roleOk;
      if (this.rand() > scoreChance) continue;
      const pos = n.getPosition();
      const d = Math.hypot(pos.x - spot.serviceX, pos.z - spot.serviceZ);
      if (d < best && d < 55) { best = d; chosen = n; }
    }
    if (!chosen) return;

    const assignment = this.queues.join(spot.id, chosen.id);
    if (!assignment) return;
    chosen.assignQueueSlot(this.grid, assignment.pointId, assignment.x, assignment.z, assignment.faceX, assignment.faceZ);
  }

  public getNearest(x: number, z: number, maxDistance: number): NPCController | null {
    let best: NPCController | null = null;
    let bestD = maxDistance;
    for (const npc of this.registry.list()) {
      if (!npc.isActive()) continue;
      const p = npc.getPosition();
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < bestD) {
        bestD = d;
        best = npc;
      }
    }
    return best;
  }

  public getDebugState(playerPosition?: { x: number; z: number }): NPCDebugState {
    const states: Record<string, number> = {};
    let active = 0;
    let sleeping = 0;
    let mid = 0;
    const sleepSq = this.config.sleepRadius * this.config.sleepRadius;
    const activeSq = this.config.activeRadius * this.config.activeRadius;
    for (const npc of this.registry.list()) {
      const st = npc.getState();
      states[st] = (states[st] ?? 0) + 1;
      if (playerPosition) {
        const dx = npc.getPosition().x - playerPosition.x;
        const dz = npc.getPosition().z - playerPosition.z;
        const d2 = dx * dx + dz * dz;
        if (d2 > sleepSq) sleeping += 1;
        else if (d2 > activeSq) { mid += 1; active += 1; }
        else active += 1;
      } else {
        active += 1;
      }
    }
    let vehicleReacting = 0;
    let dodging = 0;
    let startled = 0;
    let recovering = 0;
    let vehicleReactionCount = 0;
    for (const npc of this.registry.list()) {
      const r = npc.getVehicleReaction();
      if (r) {
        vehicleReacting += 1;
        if (r === 'dodge') dodging += 1;
        else if (r === 'startle') startled += 1;
        else recovering += 1;
      }
      vehicleReactionCount += npc.getVehicleReactionCount();
    }
    return { total: this.registry.size(), active, sleeping, states, mid, groups: new Set(this.registry.list().map(n=>n.getGroupId()).filter(Boolean)).size, queued: this.registry.list().filter(n=>n.isInQueue()).length, vehicleReacting, dodging, startled, recovering, vehicleReactionCount } as NPCDebugState;
  }

  /** QA helper: snapshot of nearby NPCs with their reaction phase. */
  public debugNearby(x: number, z: number, radius: number): Array<{ id: string; x: number; z: number; state: string; reaction: string | null; active: boolean }> {
    const out: Array<{ id: string; x: number; z: number; state: string; reaction: string | null; active: boolean }> = [];
    for (const npc of this.registry.list()) {
      const p = npc.getPosition();
      if (Math.hypot(p.x - x, p.z - z) > radius) continue;
      out.push({ id: npc.id, x: p.x, z: p.z, state: npc.getState(), reaction: npc.getVehicleReaction(), active: npc.isActive() });
    }
    return out;
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.queues.clear();
    for (const npc of this.registry.clear()) {
      npc.dispose({ seatRegistry: this.seatRegistry });
      this.group.remove(npc.rig.object3D);
    }
    this.shared.dispose();
    this.group.removeFromParent();
  }
}
