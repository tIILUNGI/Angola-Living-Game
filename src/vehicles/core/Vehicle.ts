import type { StaticCollisionWorld } from '../../physics/StaticCollisionWorld';
import { resolveVehicleConfig, type ResolvedVehicleConfig } from '../config/VehicleConfig';
import type { VehicleConfig, VehicleInput, VehicleState } from '../config/VehicleTypes';
import { VehicleDamage, type VehicleDamageSnapshot } from '../damage/VehicleDamage';
import type { VehicleImpact, VehicleObstacle } from '../physics/VehicleCollision';
import { VehiclePhysics } from '../physics/VehiclePhysics';
import { VehicleModel } from '../rendering/VehicleModel';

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

  public getExitPoint(): { x: number; y: number; z: number; yaw: number } {
    const p = this.physics.pose;
    // exit to left side of car
    const side = p.yaw + Math.PI / 2;
    const dist = this.config.width * 0.7 + 0.5;
    return { x: p.x + Math.sin(side) * dist, y: p.y, z: p.z + Math.cos(side) * dist, yaw: p.yaw + Math.PI / 2 };
  }

  public getDoorPoint(): { x: number; z: number } {
    const p = this.physics.pose;
    const side = p.yaw + Math.PI / 2;
    const dist = this.config.width * 0.65;
    return { x: p.x + Math.sin(side) * dist, z: p.z + Math.cos(side) * dist };
  }
}
