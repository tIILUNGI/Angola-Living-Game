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
    const steps = Math.max(1, Math.ceil((Math.abs(p.speed) * clampedDt) / 0.25));
    const stepDt = clampedDt / steps;
    for (let i = 0; i < steps; i++) this.step(stepDt, input, world);
  }

  private step(dt: number, input: VehicleInput, world: StaticCollisionWorld): void {
    const cfg = this.config;
    const p = this.pose;
    const maxSpeed = cfg.maxSpeedKmh / 3.6;
    const maxReverse = cfg.reverseMaxKmh / 3.6;

    const speedNorm = Math.min(1, Math.abs(p.speed) / Math.max(1, maxSpeed));
    const targetSteer = input.steer * cfg.maxSteer;
    const steerRate = cfg.steeringRate * (1.1 - speedNorm * 0.55);
    const steerLerp = 1 - Math.exp(-steerRate * dt);
    p.steerAngle += (targetSteer - p.steerAngle) * steerLerp;

    const throttle = Math.max(-1, Math.min(1, input.throttle));
    if (input.handbrake) {
      p.speed = approach(p.speed, 0, cfg.brakeDecel * 2.2 * dt);
    } else if (throttle > 0) {
      if (p.speed < -0.2) p.speed = approach(p.speed, 0, cfg.brakeDecel * dt);
      else p.speed = Math.min(maxSpeed, p.speed + cfg.acceleration * throttle * dt);
    } else if (throttle < 0) {
      if (p.speed > 0.2) p.speed = approach(p.speed, 0, cfg.brakeDecel * dt);
      else p.speed = Math.max(-maxReverse, p.speed + cfg.acceleration * throttle * dt);
    } else {
      const rolling = cfg.friction * (0.65 + speedNorm * 0.35);
      p.speed = approach(p.speed, 0, rolling * dt);
    }
    if (Math.abs(p.speed) < 0.04 && throttle === 0 && !input.handbrake) p.speed = 0;

    if (Math.abs(p.speed) > 0.001) {
      // Low-speed turn-in feels stable; high-speed turns are gentler.
      const steerEffect = p.steerAngle * (0.35 + 0.65 * speedNorm);
      const turn = steerEffect * (p.speed >= 0 ? 1 : -1);
      p.yaw += turn * dt * 1.15;
      const nx = p.x + Math.sin(p.yaw) * p.speed * dt;
      const nz = p.z + Math.cos(p.yaw) * p.speed * dt;
      const resolved = this.resolveBody(nx, nz, world);
      const moved = Math.hypot(resolved.x - p.x, resolved.z - p.z);
      const intended = Math.abs(p.speed * dt);
      if (intended > 0.001 && moved < intended * 0.45) {
        p.speed *= 0.25;
        // small slide damping on collision
      } else if (intended > 0.001 && moved < intended * 0.85) {
        p.speed *= 0.85;
      }
      p.x = resolved.x; p.z = resolved.z; p.y = world.groundY;
    } else {
      const resolved = this.resolveBody(p.x, p.z, world);
      p.x = resolved.x; p.z = resolved.z; p.y = world.groundY;
    }
  }

  /**
   * Approximate oriented body collision using multiple circular probes.
   * This is stronger than a single center circle (prevents easy corner clipping).
   */
  private resolveBody(x: number, z: number, world: StaticCollisionWorld): { x: number; z: number } {
    const cfg = this.config;
    const hw = cfg.width * 0.45;
    const hl = cfg.length * 0.42;
    const r = Math.max(cfg.width * 0.28, 0.45);
    const cos = Math.cos(this.pose.yaw);
    const sin = Math.sin(this.pose.yaw);
    const local = [
      { lx: -hw, lz: -hl }, { lx: hw, lz: -hl }, { lx: -hw, lz: hl }, { lx: hw, lz: hl }, { lx: 0, lz: 0 },
    ];
    let ax = x;
    let az = z;
    // Two passes: push body out of obstacles by resolving each probe and accumulating correction.
    for (let pass = 0; pass < 2; pass++) {
      let dx = 0;
      let dz = 0;
      for (const p of local) {
        const wx = ax + sin * p.lz + cos * p.lx;
        const wz = az + cos * p.lz - sin * p.lx;
        const probe = { x: wx, y: world.groundY, z: wz };
        world.resolve(probe, r);
        dx += probe.x - wx;
        dz += probe.z - wz;
      }
      ax += dx / local.length;
      az += dz / local.length;
      // final center clamp
      const center = { x: ax, y: world.groundY, z: az };
      world.resolve(center, r);
      ax = center.x; az = center.z;
    }
    return { x: ax, z: az };
  }

  public getSpeedKmh(): number { return Math.abs(this.pose.speed) * 3.6; }
}

function approach(v: number, target: number, delta: number): number {
  if (v < target) return Math.min(target, v + delta);
  if (v > target) return Math.max(target, v - delta);
  return target;
}
