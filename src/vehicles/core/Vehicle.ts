import type { StaticCollisionWorld } from '../../physics/StaticCollisionWorld';
import { resolveVehicleConfig, type ResolvedVehicleConfig } from '../config/VehicleConfig';
import type { VehicleConfig, VehicleInput, VehicleState } from '../config/VehicleTypes';
import { VehicleDamage, type VehicleDamageSnapshot } from '../damage/VehicleDamage';
import type { VehicleImpact, VehicleObstacle } from '../physics/VehicleCollision';
import { VehiclePhysics } from '../physics/VehiclePhysics';
import { VehicleModel } from '../rendering/VehicleModel';
import { NPCRig, type NPCSharedResources } from '../../npc/NPCRig';
import type { NPCAppearance } from '../../npc/NPCTypes';

export interface VehicleOccupant {
  id: string;
  role: 'driver' | 'passenger';
  seatIndex: number;
  rig: NPCRig;
  appearance: NPCAppearance;
}

export class Vehicle {
  public readonly config: VehicleConfig;
  public readonly resolvedConfig: ResolvedVehicleConfig;
  public readonly physics: VehiclePhysics;
  public readonly model: VehicleModel;
  public readonly damage: VehicleDamage;
  public state: VehicleState = 'parked';
  public readonly id: string;
  private pendingImpacts: VehicleImpact[] = [];
  private lastDamageSignature = '';
  public occupants: VehicleOccupant[] = [];

  public constructor(config: VehicleConfig, opts: { id: string; x: number; z: number; yaw?: number; y?: number }) {
    this.id = opts.id;
    this.config = config;
    this.resolvedConfig = resolveVehicleConfig(config);
    this.physics = new VehiclePhysics(config, opts.x, opts.z, opts.yaw ?? 0, opts.y ?? 0);
    this.damage = new VehicleDamage(this.resolvedConfig);
    this.model = new VehicleModel(config);
    this.syncModel(0);
  }

  public update(
    dt: number,
    input: VehicleInput,
    world: StaticCollisionWorld,
    active: boolean,
    obstacles?: readonly VehicleObstacle[],
  ): void {
    const condition = this.damage.getCondition();
    if (this.state === 'disabled' || condition.engineDisabled) {
      // Extreme damage: engine is dead and the brakes hold the car. Steering
      // still responds weakly so the car can coast to a safe stop.
      const settled = Math.abs(this.physics.pose.speed) < 0.01
        && Math.abs(this.physics.pose.yawRate) < 0.01
        && Math.abs(this.physics.pose.vx) < 0.01
        && Math.abs(this.physics.pose.vz) < 0.01;
      if (!settled) {
        this.physics.update(
          dt,
          { throttle: 0, steer: input.steer * 0.35, brake: true, handbrake: true },
          world,
          { condition, obstacles },
        );
        this.consumePhysicsImpacts();
        this.syncModel(dt);
      }
      this.state = 'disabled';
      return;
    }
    if (active) {
      this.state = input.handbrake ? 'braking' : (this.physics.pose.speed < -0.2 ? 'reversing' : 'driving');
      this.physics.update(dt, input, world, { condition, obstacles });
    } else {
      // Parked: handbrake holds the car in place. Skip simulation when fully settled.
      const settled = Math.abs(this.physics.pose.speed) < 0.01
        && Math.abs(this.physics.pose.yawRate) < 0.01
        && Math.abs(this.physics.pose.vx) < 0.01
        && Math.abs(this.physics.pose.vz) < 0.01;
      if (!settled) {
        this.physics.update(dt, { throttle: 0, steer: 0, brake: false, handbrake: true }, world, { condition, obstacles });
        this.consumePhysicsImpacts();
      }
      if (this.state !== 'entering' && this.state !== 'exiting') this.state = 'parked';
      if (settled) return;
      this.syncModel(dt);
      return;
    }
    this.consumePhysicsImpacts();
    this.syncModel(dt);
  }

  private consumePhysicsImpacts(): void {
    const impacts = this.physics.consumeImpacts();
    for (const impact of impacts) {
      this.damage.applyImpact({
        speed: impact.speed,
        localForward: impact.localForward,
        localLeft: impact.localLeft,
      });
      this.pendingImpacts.push(impact);
    }
  }

  public syncModel(dt: number): void {
    const p = this.physics.pose;
    this.model.setPose(p.x, p.y, p.z, p.yaw);
    this.model.animateWheels(p.speed, p.steerAngle, dt);
    this.syncDamageVisual();
    this.syncOccupants();
  }

  public getSeatLocalPose(seatIndex: number): { x: number; y: number; z: number; yaw: number } {
    // local: +X left, +Z forward. y is local object origin; character root is adjusted in syncOccupants().
    const w = this.config.width;
    const l = this.config.length;
    const driver = { x: 0.34, y: 0.42, z: 0.10, yaw: 0 };
    const frontPassenger = { x: -0.34, y: 0.42, z: 0.10, yaw: 0 };
    const rearLeft = { x: 0.30, y: 0.44, z: -l * 0.20, yaw: 0 };
    const rearRight = { x: -0.30, y: 0.44, z: -l * 0.20, yaw: 0 };
    const rearMid = { x: 0, y: 0.44, z: -l * 0.20, yaw: 0 };
    const seats = [driver, frontPassenger, rearLeft, rearMid, rearRight];
    if (this.config.category === 'bus' || this.config.category === 'wawa' || this.config.category === 'truck') {
      const row = Math.floor((seatIndex - 2) / 2);
      const side = (seatIndex % 2 === 0) ? -1 : 1;
      if (seatIndex === 0) return { x: 0.38, y: 0.55, z: l * 0.22, yaw: 0 };
      if (seatIndex === 1) return { x: -0.38, y: 0.55, z: l * 0.22, yaw: 0 };
      return { x: side * Math.min(0.42, w * 0.22), y: 0.58, z: -0.10 - row * 0.78, yaw: 0 };
    }
    return seats[Math.min(seatIndex, seats.length - 1)] ?? driver;
  }

  public addOccupant(shared: NPCSharedResources, appearance: NPCAppearance, role: 'driver'|'passenger', seatIndex: number): VehicleOccupant {
    // prevent duplicate seat index
    const existing = this.occupants.find(o => o.seatIndex === seatIndex);
    if (existing) {
      seatIndex = Math.max(0, ...this.occupants.map(o => o.seatIndex)) + 1;
    }
    const rig = new NPCRig(shared, appearance);
    const occ = { id: `${this.id}-occ-${seatIndex}-${role}-${this.occupants.length}`, role, seatIndex, rig, appearance };
    this.occupants.push(occ);
    this.model.group.add(rig.object3D);
    this.syncOccupants();
    return occ;
  }

  public clearOccupants(): VehicleOccupant[] {
    const old = this.occupants;
    for (const o of old) {
      this.model.group.remove(o.rig.object3D);
      o.rig.dispose();
    }
    this.occupants = [];
    return old;
  }

  public removeOnePassenger(): VehicleOccupant | null {
    const idx = this.occupants.findIndex(o => o.role === 'passenger');
    if (idx < 0) return null;
    const [occ] = this.occupants.splice(idx, 1);
    if (!occ) return null;
    this.model.group.remove(occ.rig.object3D);
    occ.rig.dispose();
    this.syncOccupants();
    return occ;
  }

  public hasDriver(): boolean { return this.occupants.some(o=>o.role==='driver'); }

  private syncOccupants(): void {
    for (const o of this.occupants) {
      const s = this.getSeatLocalPose(o.seatIndex);
      // Local placement inside vehicle (vehicle group is already world-transformed).
      o.rig.object3D.position.set(s.x, s.y, s.z);
      o.rig.object3D.rotation.set(0, s.yaw, 0);
      o.rig.object3D.scale.setScalar(0.78);
      // Approx seated pose: lower and tilt character to fit cabin (no full seated rig animation available).
      // NPCRig structure: object3D -> character (feet at local y=0).
      const char = (o.rig as any).character as any;
      if (char?.position) char.position.set(0, -0.18, 0.02);
      if (char?.rotation) char.rotation.set(-0.18, 0, 0);
    }
  }

  private syncDamageVisual(): void {
    const snapshot = this.damage.getSnapshot();
    const c = snapshot.crush;
    const signature = `${snapshot.state}|${c.front.toFixed(3)}|${c.rear.toFixed(3)}|${c.left.toFixed(3)}|${c.right.toFixed(3)}`;
    if (signature === this.lastDamageSignature) return;
    this.lastDamageSignature = signature;
    this.model.setDamage(c, snapshot.state);
  }

  /** Impact events (for audio/camera/HUD) since the last call. */
  public consumeImpacts(): VehicleImpact[] {
    if (this.pendingImpacts.length === 0) return [];
    const out = this.pendingImpacts;
    this.pendingImpacts = [];
    return out;
  }

  public getDamageSnapshot(): VehicleDamageSnapshot {
    return this.damage.getSnapshot();
  }

  /** Workshop repair: clears damage and restores the original geometry. */
  public repair(): void {
    this.damage.repair();
    this.model.resetDamage();
    this.lastDamageSignature = '';
    if (this.state === 'disabled') this.state = 'parked';
  }

  /** Oriented obstacle descriptor for other vehicles' collision tests. */
  public getObstacle(): VehicleObstacle {
    const p = this.physics.pose;
    return {
      id: this.id,
      x: p.x,
      z: p.z,
      yaw: p.yaw,
      halfWidth: this.config.width * 0.5,
      halfLength: this.config.length * 0.5,
      vx: p.vx,
      vz: p.vz,
    };
  }

  public getPosition() { const p = this.physics.pose; return { x: p.x, y: p.y, z: p.z }; }
  public setLights(nightFactor: number, braking = false, reversing = false): void {
    this.model.setLights(nightFactor, braking, reversing);
  }
  public getYaw() { return this.physics.pose.yaw; }
  public getSpeedKmh() { return this.physics.getSpeedKmh(); }
  public isMoving() { return Math.hypot(this.physics.pose.vx, this.physics.pose.vz) > 0.3 || Math.abs(this.physics.pose.speed) > 0.3; }

  public getDoorPoint(side: 'left' | 'right' = 'left'): { x: number; z: number; yaw: number } {
    const p = this.physics.pose;
    const sign = side === 'left' ? 1 : -1;
    const lateral = (this.config.width * 0.62 + 0.45) * sign;
    // local left is +X in our vehicle model convention used by seats
    return {
      x: p.x + Math.cos(p.yaw) * lateral + Math.sin(p.yaw) * 0.1,
      z: p.z - Math.sin(p.yaw) * lateral + Math.cos(p.yaw) * 0.1,
      yaw: p.yaw + (side === 'left' ? Math.PI / 2 : -Math.PI / 2),
    };
  }

  public setDoorOpen(side: 'left' | 'right', open: boolean): void {
    this.model.setDoorOpen(side, open);
  }

  /** Kinematic pose update for autonomous traffic (no player physics). */
  public setKinematicPose(x: number, z: number, yaw: number, speed: number, dt: number, groundY = 0): void {
    const p = this.physics.pose;
    p.x = x;
    p.z = z;
    p.y = groundY;
    p.yaw = yaw;
    p.speed = speed;
    p.vx = Math.sin(yaw) * speed;
    p.vz = Math.cos(yaw) * speed;
    p.yawRate = 0;
    p.slip = 0;
    this.model.setPose(p.x, p.y, p.z, p.yaw);
    this.model.animateWheels(speed, 0, dt);
  }

  public getExitPoint(): { x: number; y: number; z: number; yaw: number } {
    const p = this.physics.pose;
    // exit to left side of car
    const side = p.yaw + Math.PI / 2;
    const dist = this.config.width * 0.7 + 0.5;
    return { x: p.x + Math.sin(side) * dist, y: p.y, z: p.z + Math.cos(side) * dist, yaw: p.yaw + Math.PI / 2 };
  }
}
