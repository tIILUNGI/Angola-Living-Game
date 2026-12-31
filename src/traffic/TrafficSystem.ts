import { Group, Mesh, BoxGeometry, CylinderGeometry, MeshStandardMaterial } from 'three';
import type { Object3D } from 'three';
import type { RoadGraph } from '../navigation/RoadGraph';
import type { Vehicle } from '../vehicles/core/Vehicle';
import { Vehicle as VehicleImpl } from '../vehicles/core/Vehicle';
import type { VehicleConfig } from '../vehicles/config/VehicleTypes';
import { TAXI_SEDAN, WAWA_MINIBUS, CITY_BUS, DELIVERY_TRUCK, COMPACT_SEDAN, URBAN_SUV } from '../vehicles/config/DefaultVehicles';
import type { TrafficLightSystem } from './TrafficLightSystem';
import type { StaticCollisionWorld } from '../physics/StaticCollisionWorld';
import type { VehicleObstacle } from '../vehicles/physics/VehicleCollision';
import { resolveObbWorld, type VehicleObb } from '../vehicles/physics/VehicleCollision';
import { createNPCSharedResources, type NPCSharedResources } from '../npc/NPCRig';

export type TrafficKind = 'private' | 'taxi' | 'wawa' | 'bus' | 'truck';

export interface TrafficVehicle {
  readonly id: string;
  readonly kind: TrafficKind;
  readonly vehicle: Vehicle;
  route: { x: number; z: number }[];
  routeIndex: number;
  speed: number;
  maxSpeed: number;
  stopTimer: number;
  despawnCooldown: number;
  blockedTimer: number;
  serviceStopCooldown: number;
}

export interface TrafficSystemOptions {
  readonly graph: RoadGraph;
  readonly lights: TrafficLightSystem;
  readonly parent: Object3D;
  readonly worldY?: number;
}

export interface TrafficQuality {
  readonly maxVehicles: number;
  readonly spawnInterval: number;
  readonly updateDistance: number;
}

const QUALITY: Record<'low'|'medium'|'high', TrafficQuality> = {
  low: { maxVehicles: 6, spawnInterval: 4.5, updateDistance: 140 },
  medium: { maxVehicles: 10, spawnInterval: 3.0, updateDistance: 190 },
  high: { maxVehicles: 16, spawnInterval: 2.0, updateDistance: 240 },
};

function pick<T>(arr: readonly T[], rnd: () => number): T { return arr[Math.floor(rnd() * arr.length)]!; }

function configForKind(kind: TrafficKind): VehicleConfig {
  switch (kind) {
    case 'taxi': return { ...TAXI_SEDAN };
    case 'wawa': return { ...WAWA_MINIBUS };
    case 'bus': return { ...CITY_BUS };
    case 'truck': return { ...DELIVERY_TRUCK };
    case 'private': default: return pick([COMPACT_SEDAN, URBAN_SUV], Math.random) as VehicleConfig;
  }
}

function maxSpeedFor(kind: TrafficKind): number {
  switch (kind) {
    case 'taxi': return 11;
    case 'wawa': return 9.5;
    case 'bus': return 8;
    case 'truck': return 7.5;
    default: return 10.5;
  }
}

export interface TransportStop { id:string; x:number; z:number; kind:'bus'|'wawa'|'taxi'; waiting:number; }

export interface TransportPassengerEvent {
  type: 'board' | 'disembark';
  vehicleId: string;
  kind: TrafficKind;
  stopId: string;
  x: number;
  z: number;
  yaw: number;
  appearance: any;
  role: 'passenger';
}

export class TrafficSystem {
  public readonly group = new Group();
  private readonly graph: RoadGraph;
  private readonly lights: TrafficLightSystem;
  private readonly worldY: number;
  private readonly vehicles: TrafficVehicle[] = [];
  private readonly stops: TransportStop[] = [];
  private quality: TrafficQuality = QUALITY.low;
  private spawnTimer = 1;
  private seq = 0;
  private readonly rnd: () => number;
  private readonly npcShared: NPCSharedResources;
  private readonly passengerEvents: TransportPassengerEvent[] = [];

  public constructor(options: TrafficSystemOptions) {
    this.graph = options.graph;
    this.lights = options.lights;
    this.worldY = options.worldY ?? 0;
    this.group.name = 'traffic-ai';
    options.parent.add(this.group);
    let t = 0x12345678;
    this.rnd = () => { t += 0x6d2b79f5; let r = Math.imul(t ^ (t >>> 15), t | 1); r ^= r + Math.imul(r ^ (r >>> 7), r | 61); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; };
    this.npcShared = createNPCSharedResources();
    this.createDefaultStops();
  }

  private createDefaultStops(): void {
    // Safe roadside/public-area stops (approximate, no building overlap).
    this.stops.push(
      { id: 'stop-wawa-praca', x: -8, z: 34, kind: 'wawa', waiting: 2 },
      { id: 'stop-bus-sertanejos', x: -58, z: 34, kind: 'bus', waiting: 1 },
      { id: 'stop-taxi-cantina', x: -18, z: 96, kind: 'taxi', waiting: 1 },
      { id: 'stop-wawa-hospital', x: 98, z: -150, kind: 'wawa', waiting: 1 },
    );
    // Simple visual markers (sign + small shelter) so stops exist in world.
    for (const s of this.stops) {
      const g = new Group();
      g.position.set(s.x, 0, s.z);
      const poleMat = new MeshStandardMaterial({ color: 0x6a6f75, roughness: 0.7, metalness: 0.2 });
      const pole = new Mesh(new CylinderGeometry(0.05,0.06,2.2,8), poleMat);
      pole.position.y = 1.1; pole.castShadow = true; g.add(pole);
      const signColor = s.kind === 'bus' ? 0x2e5f95 : s.kind === 'wawa' ? 0x2f8f6a : 0x6eaad8;
      const sign = new Mesh(new BoxGeometry(0.5,0.35,0.05), new MeshStandardMaterial({ color: signColor, roughness: 0.5 }));
      sign.position.set(0,2.0,0.05); sign.castShadow = true; g.add(sign);
      if (s.kind !== 'taxi') {
        const roof = new Mesh(new BoxGeometry(1.6,0.08,0.9), new MeshStandardMaterial({ color: 0x8b7a66, roughness: 0.8 }));
        roof.position.set(0.6,2.2,0); roof.castShadow = true; g.add(roof);
        const bench = new Mesh(new BoxGeometry(1.1,0.18,0.35), new MeshStandardMaterial({ color: 0x7a6a58, roughness: 0.85 }));
        bench.position.set(0.55,0.45,0); bench.castShadow = true; bench.receiveShadow = true; g.add(bench);
      }
      this.group.add(g);
    }
  }

  public applyQuality(level: 'low'|'medium'|'high'): void { this.quality = QUALITY[level]; }

  public getVehicles(): readonly TrafficVehicle[] { return this.vehicles; }
  public getVehicleObjects(): Vehicle[] { return this.vehicles.map((v) => v.vehicle); }

  public tryHijackNearest(playerPos: { x:number; z:number }, maxDist = 3.0): { vehicle: VehicleImpl; ejected: { x:number; z:number; yaw:number; appearance:any; role:'driver'|'passenger' }[] } | null {
    let best: { v: TrafficVehicle; d:number; idx:number } | null = null;
    for (let i=0;i<this.vehicles.length;i++) {
      const v = this.vehicles[i]!;
      const p = v.vehicle.physics.pose;
      const d = Math.hypot(playerPos.x - p.x, playerPos.z - p.z);
      if (d < maxDist && v.speed < 8 && (!best || d < best.d)) best = { v, d, idx:i };
    }
    if (!best) return null;
    const veh = best.v.vehicle as VehicleImpl;
    const p = veh.physics.pose;
    const side = p.yaw + Math.PI/2;
    const ejected = veh.occupants.map((o, i) => ({
      x: p.x + Math.sin(side) * (veh.config.width * 0.8 + 0.3 + (i%2)*0.4) * (i%2===0?1:-1),
      z: p.z + Math.cos(side) * (veh.config.width * 0.8 + 0.3 + (i%2)*0.4) * (i%2===0?1:-1),
      yaw: p.yaw + (i%2===0 ? Math.PI/2 : -Math.PI/2),
      appearance: o.appearance,
      role: o.role,
    }));
    // eject occupants (GTA-style): remove them from vehicle; simplified exit
    veh.clearOccupants();
    best.v.speed = 0;
    // detach from traffic simulation (player will control it)
    this.vehicles.splice(best.idx, 1);
    // keep model in group (already there)
    return { vehicle: veh, ejected };
  }

  public getObstacles(): VehicleObstacle[] {
    return this.vehicles.map((v) => v.vehicle.getObstacle());
  }

  public consumePassengerEvents(): TransportPassengerEvent[] {
    if (this.passengerEvents.length === 0) return [];
    return this.passengerEvents.splice(0, this.passengerEvents.length);
  }

  public getDebugState() {
    const byKind: Record<string, number> = {};
    for (const v of this.vehicles) byKind[v.kind] = (byKind[v.kind] ?? 0) + 1;
    return { total: this.vehicles.length, byKind, max: this.quality.maxVehicles, stops: this.stops.map(s=>({id:s.id,kind:s.kind,waiting:s.waiting})) };
  }

  private randomNodeFarFrom(x: number, z: number, minDist: number) {
    const nodes = this.graph.nodes;
    if (nodes.length === 0) return null;
    for (let i = 0; i < 40; i++) {
      const n = nodes[Math.floor(this.rnd() * nodes.length)]!;
      const d = Math.hypot(n.x - x, n.z - z);
      if (d >= minDist && d <= this.quality.updateDistance) return n;
    }
    return nodes[Math.floor(this.rnd() * nodes.length)] ?? null;
  }

  private buildRoute(startNodeId: number, hops: number): { x: number; z: number }[] {
    const route: { x: number; z: number }[] = [];
    let current = this.graph.nodes[startNodeId];
    if (!current) return route;
    let prev: number | null = null;
    for (let i = 0; i < hops; i++) {
      route.push({ x: current.x, z: current.z });
      const edgeIds = current.edges.filter((ei) => {
        const e = this.graph.edges[ei];
        if (!e) return false;
        const nid = e.a === current!.id ? e.b : e.a;
        return nid !== prev;
      });
      const choices = edgeIds.length > 0 ? edgeIds : current.edges;
      if (choices.length === 0) break;
      const e = this.graph.edges[choices[Math.floor(this.rnd() * choices.length)]!]!;
      const nid = e.a === current.id ? e.b : e.a;
      prev = current.id;
      const next = this.graph.nodes[nid];
      if (!next) break;
      current = next;
    }
    if (current) route.push({ x: current.x, z: current.z });
    return route;
  }

  private spawnOne(playerX: number, playerZ: number): void {
    if (this.vehicles.length >= this.quality.maxVehicles) return;
    const start = this.randomNodeFarFrom(playerX, playerZ, 35);
    if (!start) return;
    const kinds: TrafficKind[] = ['private', 'private', 'taxi', 'wawa', 'taxi', 'truck', 'bus', 'private'];
    const kind = pick(kinds, this.rnd);
    const route = this.buildRoute(start.id, kind === 'bus' ? 18 : kind === 'truck' ? 14 : 10);
    if (route.length < 3) return;
    const cfg = configForKind(kind);
    const id = `traffic-${++this.seq}-${kind}`;
    const car = new VehicleImpl({ ...cfg, id }, { id, x: route[0]!.x, z: route[0]!.z, yaw: 0, y: this.worldY });
    const dx = route[1]!.x - route[0]!.x;
    const dz = route[1]!.z - route[0]!.z;
    const yaw = Math.atan2(dx, dz);
    car.setKinematicPose(route[0]!.x, route[0]!.z, yaw, 0, 1 / 60, this.worldY);
    this.group.add(car.model.group);
    this.populateOccupants(car, kind);
    this.vehicles.push({ id, kind, vehicle: car, route, routeIndex: 1, speed: 0, maxSpeed: maxSpeedFor(kind), stopTimer: 0, despawnCooldown: 0, blockedTimer: 0, serviceStopCooldown: 2 + this.rnd() * 6 });
  }

  private randomAppearance() {
    const skin = [0x6b4a35,0x8a6248,0x5a3f2f,0x7a563f,0x946a52][Math.floor(this.rnd()*5)]!;
    const shirt = [0xc65d2e,0x4f6ea8,0xf2f2f2,0x2e7d5b,0xe3d7c2,0x2f6fb0,0xd7c38a][Math.floor(this.rnd()*7)]!;
    return { skinColor: skin, shirtColor: shirt, pantsColor: 0x2f3b4f, shoesColor: 0x2b2b2b, hairColor: 0x2a211b, hairStyle: (this.rnd()>0.5?'afro':'short') as any };
  }

  private populateOccupants(car: VehicleImpl, kind: TrafficKind): void {
    const skin = [0x6b4a35,0x8a6248,0x5a3f2f,0x7a563f,0x946a52][Math.floor(this.rnd()*5)]!;
    const shirt = [0x2f6fb0,0xd7c38a,0xa33a2b,0x2f8f6a,0xf0eadf,0x3d8a5a][Math.floor(this.rnd()*6)]!;
    car.addOccupant(this.npcShared, { skinColor: skin, shirtColor: shirt, pantsColor: 0x3f3f46, shoesColor: 0x2a2a2a, hairColor: 0x1f1a17, hairStyle: 'short' }, 'driver', 0);
    const passengerCount = kind === 'bus' ? 4 : kind === 'wawa' ? 3 : kind === 'taxi' ? (this.rnd() > 0.5 ? 1 : 0) : (this.rnd() > 0.6 ? 1 : 0);
    for (let i=0;i<passengerCount;i++) {
      car.addOccupant(this.npcShared, this.randomAppearance(), 'passenger', 1+i);
    }
  }

  private despawn(index: number): void {
    const v = this.vehicles[index];
    if (!v) return;
    v.vehicle.clearOccupants();
    this.group.remove(v.vehicle.model.group);
    this.vehicles.splice(index, 1);
  }

  private approachAxis(dx: number, dz: number): 'ns' | 'ew' {
    return Math.abs(dz) >= Math.abs(dx) ? 'ns' : 'ew';
  }

  private makeObb(v: TrafficVehicle, x: number, z: number, yaw: number): VehicleObb {
    return { x, z, yaw, halfWidth: v.vehicle.config.width * 0.5, halfLength: v.vehicle.config.length * 0.5 };
  }

  private staticWorldView(world: StaticCollisionWorld): StaticCollisionWorld {
    // Traffic vehicles are synced as dynamic AABBs for player/NPC collision, but the
    // traffic solver must not treat them as static world boxes (it handles vehicle-vs-vehicle itself).
    return {
      groundHeightAt: (x:number,z:number,currentY?:number) => world.groundHeightAt(x,z,currentY),
      getBoxes: () => world.getBoxes().filter((b:any) => !String(b.id).startsWith('traffic-col-')),
      getCircles: () => world.getCircles?.() ?? [],
    } as unknown as StaticCollisionWorld;
  }

  private collidesStatic(v: TrafficVehicle, x: number, z: number, yaw: number, world: StaticCollisionWorld): boolean {
    const res = resolveObbWorld(this.makeObb(v, x, z, yaw), this.staticWorldView(world));
    // resolveObbWorld moves point out; if it moved meaningfully or had contacts, treat as collision.
    return res.contacts.length > 0 || Math.hypot(res.x - x, res.z - z) > 0.03;
  }

  private canMoveTo(v: TrafficVehicle, fromX: number, fromZ: number, toX: number, toZ: number, yaw: number, world: StaticCollisionWorld): boolean {
    const dx = toX - fromX;
    const dz = toZ - fromZ;
    const dist = Math.hypot(dx, dz);
    const steps = Math.max(1, Math.ceil(dist / 0.6));
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      if (this.collidesStatic(v, fromX + dx * t, fromZ + dz * t, yaw, world)) return false;
    }
    return true;
  }

  private obbOverlapsCircle(v: TrafficVehicle, x: number, z: number, yaw: number, cx: number, cz: number, radius: number): boolean {
    // Transform circle center into vehicle local space (local: +X left, +Z forward)
    const dx = cx - x;
    const dz = cz - z;
    const localX = Math.cos(yaw) * dx - Math.sin(yaw) * dz;
    const localZ = Math.sin(yaw) * dx + Math.cos(yaw) * dz;
    const hw = v.vehicle.config.width * 0.5;
    const hl = v.vehicle.config.length * 0.5;
    const closestX = Math.max(-hw, Math.min(hw, localX));
    const closestZ = Math.max(-hl, Math.min(hl, localZ));
    const qx = localX - closestX;
    const qz = localZ - closestZ;
    return (qx * qx + qz * qz) <= (radius * radius);
  }

  private wouldHitCircle(v: TrafficVehicle, fromX: number, fromZ: number, toX: number, toZ: number, yaw: number, cx: number, cz: number, radius: number): boolean {
    const dx = toX - fromX;
    const dz = toZ - fromZ;
    const dist = Math.hypot(dx, dz);
    const steps = Math.max(1, Math.ceil(dist / 0.4));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      if (this.obbOverlapsCircle(v, fromX + dx * t, fromZ + dz * t, yaw, cx, cz, radius)) return true;
    }
    return false;
  }

  public update(dt: number, player: { x: number; z: number; radius?: number }, world: StaticCollisionWorld, crossingPedestrians: readonly { x: number; z: number }[] = [], extraObstacles: readonly { x:number; z:number; radius:number; id?:string }[] = []): void {
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = this.quality.spawnInterval;
      this.spawnOne(player.x, player.z);
    }

    for (let i = this.vehicles.length - 1; i >= 0; i--) {
      const v = this.vehicles[i]!;
      const p = v.vehicle.physics.pose;
      const distToPlayer = Math.hypot(p.x - player.x, p.z - player.z);
      if (distToPlayer > this.quality.updateDistance + 40) {
        v.despawnCooldown += dt;
        if (v.despawnCooldown > 2) { this.despawn(i); continue; }
      } else {
        v.despawnCooldown = 0;
      }

      const far = distToPlayer > 90;
      const step = far ? Math.min(dt, 0.2) : dt;
      if (far && (Math.floor(performance.now() / 200) % 2 === 0)) continue;

      const target = v.route[v.routeIndex];
      if (!target) { this.despawn(i); continue; }
      const dx = target.x - p.x;
      const dz = target.z - p.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 1.2) {
        v.routeIndex++;
        if (v.routeIndex >= v.route.length) {
          const last = v.route[v.route.length - 1]!;
          const near = this.graph.nodes.reduce<{id:number;d:number}|null>((best, n) => {
            const d = Math.hypot(n.x - last.x, n.z - last.z);
            if (d < 0.5) return best;
            if (!best || d < best.d) return { id: n.id, d };
            return best;
          }, null);
          if (near) v.route.push(...this.buildRoute(near.id, 6));
          if (v.routeIndex >= v.route.length) { this.despawn(i); continue; }
        }
        continue;
      }

      const dirX = dx / Math.max(0.001, dist);
      const dirZ = dz / Math.max(0.001, dist);
      const desiredYaw = Math.atan2(dirX, dirZ);

      let mustStop = false;
      let stopReason: 'none' | 'light' | 'vehicle' | 'ped' | 'service' = 'none';

      // Service stops (simple public-transport behavior): wawa/bus/taxi pause briefly at route points/stops.
      v.serviceStopCooldown -= step;
      if (v.stopTimer > 0) {
        v.stopTimer -= step;
        mustStop = true;
        stopReason = 'service';
      } else if (v.serviceStopCooldown <= 0 && (v.kind === 'wawa' || v.kind === 'bus' || v.kind === 'taxi')) {
        const stop = this.stops.find((s) => s.kind === v.kind && Math.hypot(s.x - p.x, s.z - p.z) < 6.5);
        if (stop && (stop.waiting > 0 || this.rnd() < 0.5)) {
          v.stopTimer = v.kind === 'bus' ? 2.8 + this.rnd() * 2.5 : v.kind === 'wawa' ? 1.4 + this.rnd() * 2.0 : 1.0 + this.rnd() * 1.2;
          v.serviceStopCooldown = 10 + this.rnd() * 12;
          // disembark one passenger sometimes
          if (v.vehicle.occupants.filter(o=>o.role==='passenger').length > 0 && this.rnd() < 0.45) {
            const removed = v.vehicle.removeOnePassenger();
            if (removed) {
              const side = p.yaw + Math.PI/2;
              this.passengerEvents.push({ type:'disembark', vehicleId:v.id, kind:v.kind, stopId:stop.id, x:p.x + Math.sin(side)*(v.vehicle.config.width*0.8), z:p.z + Math.cos(side)*(v.vehicle.config.width*0.8), yaw:p.yaw+Math.PI/2, appearance:removed.appearance, role:'passenger' });
            }
          }
          // board waiting passengers while capacity allows
          const cap = v.kind === 'bus' ? 8 : v.kind === 'wawa' ? 6 : 3;
          while (stop.waiting > 0 && v.vehicle.occupants.length < cap) {
            stop.waiting = Math.max(0, stop.waiting - 1);
            const appearance = this.randomAppearance();
            v.vehicle.addOccupant(this.npcShared, appearance, 'passenger', v.vehicle.occupants.length);
            this.passengerEvents.push({ type:'board', vehicleId:v.id, kind:v.kind, stopId:stop.id, x:stop.x, z:stop.z, yaw:p.yaw-Math.PI/2, appearance, role:'passenger' });
            if (this.rnd() < 0.45) break; // board gradually
          }
          mustStop = true;
          stopReason = 'service';
        } else if (dist < 2.2 && this.rnd() < (v.kind === 'bus' ? 0.20 : v.kind === 'wawa' ? 0.30 : 0.12)) {
          v.stopTimer = v.kind === 'bus' ? 2.0 + this.rnd() * 1.8 : v.kind === 'wawa' ? 1.0 + this.rnd() * 1.5 : 0.8 + this.rnd() * 1.0;
          v.serviceStopCooldown = 8 + this.rnd() * 10;
          mustStop = true;
          stopReason = 'service';
        } else {
          v.serviceStopCooldown = 3 + this.rnd() * 4;
        }
      }

      // Stop line / traffic light: stop before entering intersection.
      const intersection = this.lights.nearestIntersection(target.x, target.z, 10);
      if (!mustStop && intersection && dist < 18) {
        const approach = this.approachAxis(dirX, dirZ);
        const signal = this.lights.getSignalForApproach(intersection.id, approach);
        const distToInt = Math.hypot(intersection.x - p.x, intersection.z - p.z);
        const stopLine = 5.2 + v.vehicle.config.length * 0.35;
        if (signal === 'red' && distToInt < stopLine + 8 && distToInt > stopLine - 0.5) { mustStop = true; stopReason = 'light'; }
        if (signal === 'yellow' && distToInt < stopLine + 6 && distToInt > stopLine + 0.5) { mustStop = true; stopReason = 'light'; }
      }

      // Use actual vehicle heading for safety checks (not waypoint direction).
      const headingX = Math.sin(p.yaw);
      const headingZ = Math.cos(p.yaw);

      // Stop for player ahead / near (player must never be run over).
      const playerRadius = Math.max(0.3, player.radius ?? 0.38);
      const toPlayerX = player.x - p.x;
      const toPlayerZ = player.z - p.z;
      const playerDist = Math.hypot(toPlayerX, toPlayerZ);
      const aheadDot = toPlayerX * headingX + toPlayerZ * headingZ;
      const lateral = Math.abs(toPlayerX * headingZ - toPlayerZ * headingX);
      const pedBuffer = 8.5 + v.speed * 0.9 + v.vehicle.config.length * 0.5;
      const latBuffer = Math.max(1.6, v.vehicle.config.width * 0.55 + playerRadius + 0.35);
      if (!mustStop && aheadDot > -2.0 && aheadDot < pedBuffer && lateral < latBuffer) { mustStop = true; stopReason = 'ped'; }
      const nearRadius = v.vehicle.config.length * 0.6 + v.vehicle.config.width * 0.5 + playerRadius + 0.35;
      if (!mustStop && playerDist < nearRadius) { mustStop = true; stopReason = 'ped'; }
      // Predictive/swept overlap check against actual vehicle OBB footprint.
      const predictedMove = Math.min(dist + 0.5, Math.max(0, v.speed) * step + 0.6);
      const predX = p.x + headingX * predictedMove;
      const predZ = p.z + headingZ * predictedMove;
      if (!mustStop && this.wouldHitCircle(v, p.x, p.z, predX, predZ, p.yaw, player.x, player.z, playerRadius + 0.15)) {
        mustStop = true; stopReason = 'ped';
      }
      // Already overlapping (should not happen) -> hard stop.
      if (this.obbOverlapsCircle(v, p.x, p.z, p.yaw, player.x, player.z, playerRadius + 0.1)) {
        mustStop = true; stopReason = 'ped'; v.speed = 0;
      }

      // Stop for NPCs crossing/near crosswalk ahead and general nearby NPC obstacles.
      if (!mustStop) {
        const npcList = crossingPedestrians;
        for (const ped of npcList) {
          const ox = ped.x - p.x;
          const oz = ped.z - p.z;
          const ahead = ox * headingX + oz * headingZ;
          const lat = Math.abs(ox * headingZ - oz * headingX);
          const r = ((ped as any).radius ?? 0.34) + 0.15;
          if (ahead > -1.0 && ahead < 8.5 + v.speed * 0.7 && lat < Math.max(1.5, v.vehicle.config.width * 0.55 + r + 0.25)) { mustStop = true; stopReason = 'ped'; break; }
          if (this.wouldHitCircle(v, p.x, p.z, predX, predZ, p.yaw, ped.x, ped.z, r)) { mustStop = true; stopReason = 'ped'; break; }
        }
      }
      if (!mustStop && extraObstacles.length > 0) {
        for (const o of extraObstacles) {
          const ox = o.x - p.x;
          const oz = o.z - p.z;
          const ahead = ox * headingX + oz * headingZ;
          const lat = Math.abs(ox * headingZ - oz * headingX);
          const r = (o.radius ?? 0.4) + 0.15;
          if (ahead > -1.0 && ahead < 8.5 + v.speed * 0.7 && lat < Math.max(1.5, v.vehicle.config.width * 0.55 + r + 0.25)) { mustStop = true; stopReason = 'ped'; break; }
          if (this.wouldHitCircle(v, p.x, p.z, predX, predZ, p.yaw, o.x, o.z, r)) { mustStop = true; stopReason = 'ped'; break; }
        }
      }

      // Stop for another vehicle ahead with spacing by vehicle length/speed.
      if (!mustStop) {
        for (const other of this.vehicles) {
          if (other.id === v.id) continue;
          const op = other.vehicle.physics.pose;
          const ox = op.x - p.x;
          const oz = op.z - p.z;
          const ahead = ox * dirX + oz * dirZ;
          const lat = Math.abs(ox * dirZ - oz * dirX);
          const minGap = 3.5 + (v.vehicle.config.length + other.vehicle.config.length) * 0.35 + v.speed * 0.45;
          if (ahead > 0 && ahead < minGap && lat < (Math.max(v.vehicle.config.width, other.vehicle.config.width) * 0.6 + 0.8)) {
            mustStop = true; stopReason = 'vehicle'; break;
          }
        }
      }

      // Steering: smooth continuous turning (bicycle-like) instead of stop-rotate-go.
      const curYaw = p.yaw;
      let headingError = ((desiredYaw - curYaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;

      // Lookahead: when close to waypoint, blend toward next waypoint to round corners.
      let steerTargetYaw = desiredYaw;
      const next = v.route[v.routeIndex + 1];
      if (next && dist < 10) {
        const ndx = next.x - target.x;
        const ndz = next.z - target.z;
        const nd = Math.hypot(ndx, ndz);
        if (nd > 0.001) {
          const nextYaw = Math.atan2(ndx / nd, ndz / nd);
          const blend = Math.max(0, Math.min(1, (10 - dist) / 8));
          // blend by angle
          let deltaNext = ((nextYaw - steerTargetYaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
          steerTargetYaw = steerTargetYaw + deltaNext * blend * 0.6;
          headingError = ((steerTargetYaw - curYaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        }
      }

      const turnSeverity = Math.min(1, Math.abs(headingError) / (Math.PI / 2));
      const cornerSlowdown = 1 - turnSeverity * 0.45; // slow down for sharp turns, but don't stop
      const baseTarget = mustStop ? 0 : Math.min(v.maxSpeed, dist > 8 ? v.maxSpeed : Math.max(2.0, v.maxSpeed * 0.55));
      const targetSpeed = mustStop ? 0 : Math.max(mustStop ? 0 : 1.8, baseTarget * cornerSlowdown);
      const accel = targetSpeed > v.speed ? 1.8 : 5.5;
      const deltaV = Math.sign(targetSpeed - v.speed) * Math.min(Math.abs(targetSpeed - v.speed), accel * step);
      v.speed = Math.max(0, v.speed + deltaV);

      // Max steer angle/rate based on wheelbase-like length and speed.
      const wheelbase = Math.max(1.8, v.vehicle.config.length * 0.58);
      const maxSteer = Math.min(0.65, 0.35 + 0.5 / Math.max(1, v.speed * 0.25)); // rad, tighter at low speed
      const desiredSteer = Math.max(-maxSteer, Math.min(maxSteer, headingError));
      // bicycle-model yaw rate: v/L * tan(delta)
      const yawRate = (Math.max(0.1, v.speed) / wheelbase) * Math.tan(desiredSteer);
      const maxYawStep = Math.max(0.25, Math.abs(yawRate)) * step;
      const yawDelta = Math.max(-maxYawStep, Math.min(maxYawStep, headingError));
      const safeYaw = curYaw + yawDelta;

      // Congestion recovery: only count "stuck/blocked by world" situations.
      // Do NOT reroute just because player/pedestrian/traffic light/vehicle ahead is blocking.
      const blockedByDynamic = stopReason === 'ped' || stopReason === 'vehicle' || stopReason === 'light' || stopReason === 'service';
      if (!blockedByDynamic && v.speed < 0.2 && targetSpeed > 0.1) v.blockedTimer += step;
      else if (blockedByDynamic && v.speed < 0.2) v.blockedTimer = Math.max(0, v.blockedTimer - step * 0.25);
      else v.blockedTimer = Math.max(0, v.blockedTimer - step * 0.5);
      if (v.blockedTimer > 8) {
        const near = this.randomNodeFarFrom(p.x, p.z, 10);
        if (near) {
          const newRoute = this.buildRoute(near.id, 8);
          if (newRoute.length >= 3) {
            // Only accept reroute if first segment is not immediately blocked by static collision.
            const rdx = newRoute[1]!.x - p.x;
            const rdz = newRoute[1]!.z - p.z;
            const rd = Math.hypot(rdx, rdz) || 1;
            const ryaw = Math.atan2(rdx, rdz);
            const probeX = p.x + (rdx / rd) * Math.min(2.5, rd);
            const probeZ = p.z + (rdz / rd) * Math.min(2.5, rd);
            if (this.canMoveTo(v, p.x, p.z, probeX, probeZ, ryaw, world)) {
              v.route = newRoute; v.routeIndex = 1; v.blockedTimer = 0; v.stopTimer = 0; v.speed = 0; continue;
            }
          }
        }
        // No safe reroute: stay stopped (do not rotate into obstacles / do not force bad path).
        v.speed = 0;
        v.stopTimer = Math.max(v.stopTimer, 0.8);
        v.blockedTimer = 6; // retry later
        v.vehicle.setKinematicPose(p.x, p.z, p.yaw, 0, step, 0);
        continue;
      }

      // Move in vehicle heading (continuous arc), not directly toward target point.
      const moveDirX = Math.sin(safeYaw);
      const moveDirZ = Math.cos(safeYaw);
      // Small alignment guard only for extreme mismatch (prevents driving away), but no stop-rotate.
      const forwardAlign = Math.max(0.35, dirX * moveDirX + dirZ * moveDirZ);
      const move = Math.min(dist + 0.5, v.speed * step * (0.75 + 0.25 * Math.max(0, forwardAlign)));
      const nx = p.x + moveDirX * move;
      const nz = p.z + moveDirZ * move;
      const ground = world.groundHeightAt(nx, nz, 0);
      if (!Number.isFinite(ground)) { v.speed = 0; v.blockedTimer += step; continue; }

      if (!this.canMoveTo(v, p.x, p.z, nx, nz, safeYaw, world)) {
        // Static collision ahead: do not enter/clip building. Stop and let recovery handle it.
        v.speed = 0;
        v.blockedTimer += step * 2;
        v.stopTimer = Math.max(v.stopTimer, 0.4);
        v.vehicle.setKinematicPose(p.x, p.z, p.yaw, 0, step, 0);
        continue;
      }

      // Hard safety: never move into player or reported dynamic obstacles.
      const playerRadius2 = Math.max(0.3, player.radius ?? 0.38) + 0.12;
      if (this.wouldHitCircle(v, p.x, p.z, nx, nz, safeYaw, player.x, player.z, playerRadius2)) {
        v.speed = 0; v.stopTimer = Math.max(v.stopTimer, 0.2); v.vehicle.setKinematicPose(p.x, p.z, p.yaw, 0, step, 0); continue;
      }
      let blockedByDyn = false;
      for (const ped of crossingPedestrians) {
        const r = ((ped as any).radius ?? 0.34) + 0.1;
        if (this.wouldHitCircle(v, p.x, p.z, nx, nz, safeYaw, ped.x, ped.z, r)) { blockedByDyn = true; break; }
      }
      if (!blockedByDyn) {
        for (const o of extraObstacles) {
          const r = (o.radius ?? 0.4) + 0.1;
          if (this.wouldHitCircle(v, p.x, p.z, nx, nz, safeYaw, o.x, o.z, r)) { blockedByDyn = true; break; }
        }
      }
      if (blockedByDyn) {
        v.speed = 0; v.stopTimer = Math.max(v.stopTimer, 0.2); v.vehicle.setKinematicPose(p.x, p.z, p.yaw, 0, step, 0); continue;
      }

      v.vehicle.setKinematicPose(nx, nz, safeYaw, v.speed, step, 0);
      const braking = targetSpeed < v.speed - 0.2 || mustStop;
      v.vehicle.setLights(this.lights ? 0 : 0, braking, false);
    }
  }
}
