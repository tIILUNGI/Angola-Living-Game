import type { StaticCollisionWorld } from '../../physics/StaticCollisionWorld';
import type { VehicleConfig, VehicleInput, VehicleState } from '../config/VehicleTypes';
import { VehiclePhysics } from '../physics/VehiclePhysics';
import { VehicleModel } from '../rendering/VehicleModel';

export class Vehicle {
  public readonly config: VehicleConfig;
  public readonly physics: VehiclePhysics;
  public readonly model: VehicleModel;
  public state: VehicleState = 'parked';
  public readonly id: string;

  public constructor(config: VehicleConfig, opts: { id: string; x: number; z: number; yaw?: number; y?: number }) {
    this.id = opts.id;
    this.config = config;
    this.physics = new VehiclePhysics(config, opts.x, opts.z, opts.yaw ?? 0, opts.y ?? 0);
    this.model = new VehicleModel(config);
    this.syncModel(0);
  }

  public update(dt: number, input: VehicleInput, world: StaticCollisionWorld, active: boolean): void {
    if (this.state === 'disabled') return;
    if (active) {
      this.state = input.handbrake ? 'braking' : (this.physics.pose.speed < -0.2 ? 'reversing' : 'driving');
      this.physics.update(dt, input, world);
    } else {
      // parked: settle to stop
      this.physics.update(dt, { throttle: 0, steer: 0, brake: false, handbrake: true }, world);
      if (this.state !== 'entering' && this.state !== 'exiting') this.state = 'parked';
    }
    this.syncModel(dt);
  }

  public syncModel(dt: number): void {
    const p = this.physics.pose;
    this.model.setPose(p.x, p.y, p.z, p.yaw);
    this.model.animateWheels(p.speed, p.steerAngle, dt);
  }

  public getPosition() { const p = this.physics.pose; return { x: p.x, y: p.y, z: p.z }; }
  public getYaw() { return this.physics.pose.yaw; }
  public getSpeedKmh() { return this.physics.getSpeedKmh(); }
  public isMoving() { return Math.abs(this.physics.pose.speed) > 0.3; }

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
