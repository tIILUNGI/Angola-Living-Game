import type { StaticCollisionWorld } from '../../physics/StaticCollisionWorld';
import type { VehicleConfig, VehicleInput } from '../config/VehicleTypes';

export interface VehiclePose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number; // m/s, signed (negative reverse)
  steerAngle: number;
}

export class VehiclePhysics {
  public readonly pose: VehiclePose;
  private readonly config: VehicleConfig;

  public constructor(config: VehicleConfig, x: number, z: number, yaw = 0, y = 0) {
    this.config = config;
    this.pose = { x, y, z, yaw, speed: 0, steerAngle: 0 };
  }

  public update(dt: number, input: VehicleInput, world: StaticCollisionWorld): void {
    const p = this.pose;
    const clampedDt = Math.min(dt, 0.05);
    const steps = Math.max(1, Math.ceil((Math.abs(p.speed) * clampedDt) / 0.35));
    const stepDt = clampedDt / steps;
    for (let i = 0; i < steps; i++) this.step(stepDt, input, world);
  }

  private step(dt: number, input: VehicleInput, world: StaticCollisionWorld): void {
    const cfg = this.config;
    const p = this.pose;
    const maxSpeed = cfg.maxSpeedKmh / 3.6;
    const maxReverse = cfg.reverseMaxKmh / 3.6;

    const targetSteer = input.steer * cfg.maxSteer;
    const steerLerp = 1 - Math.exp(-cfg.steeringRate * dt);
    p.steerAngle += (targetSteer - p.steerAngle) * steerLerp;

    const throttle = Math.max(-1, Math.min(1, input.throttle));
    if (input.handbrake) {
      p.speed = approach(p.speed, 0, cfg.brakeDecel * 1.8 * dt);
    } else if (throttle > 0) {
      if (p.speed < -0.2) p.speed = approach(p.speed, 0, cfg.brakeDecel * dt);
      else p.speed = Math.min(maxSpeed, p.speed + cfg.acceleration * throttle * dt);
    } else if (throttle < 0) {
      if (p.speed > 0.2) p.speed = approach(p.speed, 0, cfg.brakeDecel * dt);
      else p.speed = Math.max(-maxReverse, p.speed + cfg.acceleration * throttle * dt);
    } else {
      p.speed = approach(p.speed, 0, cfg.friction * dt);
    }
    if (Math.abs(p.speed) < 0.05 && throttle === 0) p.speed = 0;

    if (Math.abs(p.speed) > 0.001) {
      const turn = (p.steerAngle * (Math.min(1, Math.abs(p.speed) / Math.max(1, maxSpeed)))) * (p.speed >= 0 ? 1 : -1);
      p.yaw += turn * dt * 1.8;
      const probe = { x: p.x + Math.sin(p.yaw) * p.speed * dt, y: world.groundY, z: p.z + Math.cos(p.yaw) * p.speed * dt };
      world.resolve(probe, Math.max(cfg.width, cfg.length) * 0.35);
      const moved = Math.hypot(probe.x - p.x, probe.z - p.z);
      const intended = Math.abs(p.speed * dt);
      if (intended > 0.001 && moved < intended * 0.35) p.speed *= 0.4;
      p.x = probe.x; p.z = probe.z; p.y = world.groundY;
    } else {
      const probe = { x: p.x, y: world.groundY, z: p.z };
      world.resolve(probe, Math.max(cfg.width, cfg.length) * 0.35);
      p.x = probe.x; p.z = probe.z; p.y = world.groundY;
    }
  }

  public getSpeedKmh(): number { return Math.abs(this.pose.speed) * 3.6; }
}

function approach(v: number, target: number, delta: number): number {
  if (v < target) return Math.min(target, v + delta);
  if (v > target) return Math.max(target, v - delta);
  return target;
}
