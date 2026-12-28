import type { Object3D } from 'three';
import { Group } from 'three';
import type { NavigationGrid } from '../navigation/NavigationGrid';
import type { StaticCollisionWorld } from '../physics/StaticCollisionWorld';
import type { SeatPoint, SeatRegistry } from '../systems/SeatSystem';
import { NPCController } from './NPCController';
import { DEFAULT_NPC_CONFIGURATION, resolveNPCConfiguration, type NPCConfiguration, type NPCDensityProfile } from './NPCConfiguration';
import { NPCRegistry } from './NPCRegistry';
import { createNPCSharedResources, type NPCSharedResources } from './NPCRig';
import { PRENDA_NPC_DEFINITIONS } from './NPCSpawnCatalog';
import type { NPCDefinition } from './NPCTypes';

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
  private readonly config: NPCConfiguration;
  private readonly rand: () => number;
  private disposed = false;
  private socialCooldown = 2;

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

    const defs = (options.definitions ?? PRENDA_NPC_DEFINITIONS).slice(0, this.config.maxActive);
    for (const def of defs) {
      this.spawn(def, null);
    }
  }

  public spawn(def: NPCDefinition, playerSpawn: { x: number; z: number } | null = null): NPCController | null {
    if (this.disposed) return null;
    if (this.registry.has(def.id)) return this.registry.get(def.id) ?? null;
    if (this.registry.size() >= this.config.maxActive) return null;
    if (!isSafeSpawn(def, this.grid, this.world, playerSpawn)) return null;

    const npc = new NPCController(def, this.shared, this.world);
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

  public update(dt: number, playerPosition: { x: number; z: number }, options?: { paused?: boolean; timeOfDay?: 'morning' | 'afternoon' | 'dusk' | 'night' }): void {
    if (this.disposed) return;
    if (options?.paused) return;
    const list = this.registry.list();
    const neighbors = list.map((n) => {
      const p = n.getPosition();
      return { id: n.id, x: p.x, z: p.z };
    });
    const ctx = {
      grid: this.grid,
      world: this.world,
      seats: this.seats,
      seatRegistry: this.seatRegistry,
      config: this.config,
      rand: this.rand,
      playerPosition,
      neighbors,
    } as const;
    for (const npc of list) {
      npc.update(dt, ctx);
    }
    this.updateSocial(dt, list);
    this.updateCommerce(dt, list, options?.timeOfDay ?? 'morning');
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
        a.beginTalking(b.id, dur, cx, cz);
        b.beginTalking(a.id, dur, cx, cz);
        if (c) c.beginTalking(a.id, dur, cx, cz);
        return;
      }
    }
  }

  private commerceCooldown = 4;
  private updateCommerce(dt: number, list: readonly NPCController[], timeOfDay: 'morning' | 'afternoon' | 'dusk' | 'night'): void {
    this.commerceCooldown -= dt;
    if (this.commerceCooldown > 0) return;
    this.commerceCooldown = 5 + this.rand() * 5;

    // At night reduce commerce
    const nightFactor = timeOfDay === 'night' ? 0.15 : timeOfDay === 'dusk' ? 0.4 : 1;
    if (this.rand() > nightFactor) return;

    const shopSpots: { id: string; x: number; z: number; faceX: number; faceZ: number; queueX: number; queueZ: number; roleBias: string[] }[] = [
      { id: 'cantina', x: -10, z: 107.5, faceX: -10, faceZ: 114, queueX: -10, queueZ: 106, roleBias: ['customer', 'resident', 'worker', 'student'] },
      { id: 'banga-1', x: -21, z: 126, faceX: -24, faceZ: 126, queueX: -20, queueZ: 126, roleBias: ['customer', 'resident', 'visitor'] },
      { id: 'banga-2', x: -21, z: 134, faceX: -24, faceZ: 134, queueX: -20, queueZ: 134, roleBias: ['customer', 'resident', 'visitor'] },
      { id: 'banga-3', x: 1, z: 134, faceX: 4, faceZ: 134, queueX: 0, queueZ: 134, roleBias: ['customer', 'resident', 'student'] },
    ];

    // count who is already shopping/queueing
    const busy = new Set(list.filter((n) => {
      const s = n.getState();
      return s === 'shopping' || s === 'queueing';
    }).map((n) => n.id));
    if (busy.size >= 3) return;

    const spot = shopSpots[Math.floor(this.rand() * shopSpots.length)];
    // find candidate
    const candidates = list.filter((n) => !busy.has(n.id) && n.canDoCommerce());
    let chosen: NPCController | null = null;
    let best = Infinity;
    for (const n of candidates) {
      const p = n.getPersonality();
      const roleOk = spot.roleBias.includes(n.getRole()) ? 1 : 0.4;
      const scoreChance = p.commerceInterest * roleOk;
      if (this.rand() > scoreChance) continue;
      const pos = n.getPosition();
      const d = Math.hypot(pos.x - spot.queueX, pos.z - spot.queueZ);
      if (d < best && d < 45) { best = d; chosen = n; }
    }
    if (!chosen) return;

    // Simplified commerce flow: if close enough, queue then shop; if far, walk toward queue point.
    const pos = chosen.getPosition();
    const dist = Math.hypot(pos.x - spot.queueX, pos.z - spot.queueZ);
    if (dist > 3.5) {
      chosen.goToPoint(this.grid, { x: spot.queueX, z: spot.queueZ });
      return;
    }

    // queue then shopping
    const queueDur = 2 + this.rand() * 3;
    const didQueue = chosen.beginQueueing(queueDur, spot.faceX, spot.faceZ);
    if (didQueue) {
      // schedule shopping after queue by setting a short shopping start: handled naturally when queue ends? 
      // We'll make queue end pick shopping often (state machine already does). Also force next by placing in queue now.
      // Better: directly do shopping sometimes
      if (this.rand() < 0.45) {
        chosen.beginShopping(2.5 + this.rand() * 3.5, spot.faceX, spot.faceZ);
      }
    }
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
    const sleepSq = this.config.sleepRadius * this.config.sleepRadius;
    for (const npc of this.registry.list()) {
      const st = npc.getState();
      states[st] = (states[st] ?? 0) + 1;
      if (playerPosition) {
        const dx = npc.getPosition().x - playerPosition.x;
        const dz = npc.getPosition().z - playerPosition.z;
        if (dx * dx + dz * dz > sleepSq) sleeping += 1;
        else active += 1;
      } else {
        active += 1;
      }
    }
    return { total: this.registry.size(), active, sleeping, states };
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const npc of this.registry.clear()) {
      npc.dispose({ seatRegistry: this.seatRegistry });
      this.group.remove(npc.rig.object3D);
    }
    this.shared.dispose();
    this.group.removeFromParent();
  }
}
