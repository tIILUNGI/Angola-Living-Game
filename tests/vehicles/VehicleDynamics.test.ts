import { describe, expect, it } from 'vitest';
import { VehiclePhysics } from '../../src/vehicles/physics/VehiclePhysics';
import {
  COMPACT_SEDAN,
  STREET_SPORTS,
  URBAN_SUV,
  VEHICLE_CATALOG,
  getVehicleCategory,
  getVehicleConfig,
} from '../../src/vehicles/config/DefaultVehicles';
import { resolveVehicleConfig } from '../../src/vehicles/config/VehicleConfig';
import type { VehicleConfig, VehicleInput } from '../../src/vehicles/config/VehicleTypes';
import { StaticCollisionWorld } from '../../src/physics/StaticCollisionWorld';

const OPEN = new StaticCollisionWorld({ halfExtent: 50000 });
const DT = 1 / 60;

const COAST: VehicleInput = { throttle: 0, steer: 0, brake: false, handbrake: false };
const FULL: VehicleInput = { throttle: 1, steer: 0, brake: false, handbrake: false };
const BRAKE: VehicleInput = { throttle: -1, steer: 0, brake: false, handbrake: false };

function simulate(physics: VehiclePhysics, seconds: number, input: VehicleInput, each?: (t: number) => void): void {
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i += 1) {
    physics.update(DT, input, OPEN);
    each?.(i * DT);
  }
}

function speedKmhAfter(config: VehicleConfig, seconds: number): number {
  const p = new VehiclePhysics(config, 0, 0, 0, 0);
  simulate(p, seconds, FULL);
  return p.getSpeedKmh();
}

/** Accelerates straight for `seconds`, then runs `input` for `duration` seconds. */
function launch(
  config: VehicleConfig,
  seconds: number,
  input: VehicleInput,
  each?: (p: VehiclePhysics, t: number) => void,
  duration = 2.4,
): VehiclePhysics {
  const p = new VehiclePhysics(config, 0, 0, 0, 0);
  simulate(p, seconds, FULL);
  const steps = Math.round(duration / DT);
  for (let i = 0; i < steps; i += 1) {
    p.update(DT, input, OPEN);
    each?.(p, i * DT);
  }
  return p;
}

describe('Stage 5.3 — per-vehicle configuration', () => {
  it('catalog covers sedan, SUV and sports with configured top-speed ranges', () => {
    expect(getVehicleConfig('compact-sedan')).toBe(COMPACT_SEDAN);
    expect(getVehicleConfig('urban-suv')).toBe(URBAN_SUV);
    expect(getVehicleConfig('street-sports')).toBe(STREET_SPORTS);
    expect(getVehicleConfig('missing')).toBeNull();
    expect(getVehicleCategory(COMPACT_SEDAN)).toBe('sedan');
    expect(getVehicleCategory(URBAN_SUV)).toBe('suv');
    expect(getVehicleCategory(STREET_SPORTS)).toBe('sports');
    expect(COMPACT_SEDAN.maxSpeedKmh).toBeGreaterThanOrEqual(160);
    expect(COMPACT_SEDAN.maxSpeedKmh).toBeLessThanOrEqual(180);
    expect(URBAN_SUV.maxSpeedKmh).toBeGreaterThanOrEqual(150);
    expect(URBAN_SUV.maxSpeedKmh).toBeLessThanOrEqual(180);
    expect(STREET_SPORTS.maxSpeedKmh).toBeGreaterThanOrEqual(200);
    expect(STREET_SPORTS.maxSpeedKmh).toBeLessThanOrEqual(260);
    expect(Object.keys(VEHICLE_CATALOG).length).toBe(3);
  });

  it('resolves category defaults for legacy configs so every car uses the same model', () => {
    const legacy: VehicleConfig = {
      id: 'legacy', name: 'Legacy', width: 1.8, length: 4.2, height: 1.4, wheelRadius: 0.34, wheelBase: 2.5,
      maxSpeedKmh: 150, acceleration: 4, brakeDecel: 8, reverseMaxKmh: 25, friction: 0.8, steeringRate: 2.5, maxSteer: 0.5, color: 0xffffff,
    };
    const r = resolveVehicleConfig(legacy);
    expect(r.category).toBe('sedan');
    expect(r.maxSpeed).toBeCloseTo(150 / 3.6, 5);
    expect(r.massKg).toBeGreaterThan(1000);
    expect(r.powerKw).toBeGreaterThan(50);
    expect(r.structuralStrength).toBeGreaterThan(0);
    expect(r.damageThreshold).toBeGreaterThan(0);
    expect(r.cogToFront + r.cogToRear).toBeCloseTo(legacy.wheelBase, 5);
    expect(r.yawInertia).toBeGreaterThan(0);
    expect(r.damageProfile.front).toBeGreaterThan(0);

    // Each vehicle has its own handling identity.
    const sedan = resolveVehicleConfig(COMPACT_SEDAN);
    const suv = resolveVehicleConfig(URBAN_SUV);
    const sports = resolveVehicleConfig(STREET_SPORTS);
    expect(suv.massKg).toBeGreaterThan(sedan.massKg);
    expect(sports.powerKw).toBeGreaterThan(sedan.powerKw);
    expect(sports.acceleration).toBeGreaterThan(sedan.acceleration);
    expect(sports.brakeDecel).toBeGreaterThan(suv.brakeDecel);
    expect(sports.maxLateralGrip).toBeGreaterThan(suv.maxLateralGrip);
    expect(suv.structuralStrength).toBeGreaterThan(sedan.structuralStrength);
  });
});

describe('Stage 5.3 Phase B — acceleration, top speed, braking, reverse', () => {
  it('accelerates progressively (diminishing gains as speed rises)', () => {
    const p = new VehiclePhysics(COMPACT_SEDAN, 0, 0, 0, 0);
    const speeds: number[] = [0];
    for (let s = 1; s <= 6; s += 1) {
      simulate(p, 1, FULL);
      speeds.push(p.pose.speed);
    }
    const gains = speeds.slice(1).map((v, i) => v - speeds[i]!);
    expect(gains[0]).toBeGreaterThan(3);
    expect(gains[1]).toBeGreaterThan(2.5);
    expect(gains[0]).toBeGreaterThan(gains[3]!);
    expect(gains[3]).toBeGreaterThan(gains[5]!);
    expect(p.pose.z).toBeGreaterThan(50);
    // rpm climbs with speed
    expect(p.pose.rpm).toBeGreaterThan(1000);
  });

  it('respects each vehicle configured top speed (limiter, drag and rolling resistance)', () => {
    const sedan = speedKmhAfter(COMPACT_SEDAN, 110);
    const suv = speedKmhAfter(URBAN_SUV, 110);
    const sports = speedKmhAfter(STREET_SPORTS, 110);
    expect(sedan).toBeGreaterThan(160);
    expect(sedan).toBeLessThanOrEqual(COMPACT_SEDAN.maxSpeedKmh + 0.5);
    expect(suv).toBeGreaterThan(150);
    expect(suv).toBeLessThanOrEqual(URBAN_SUV.maxSpeedKmh + 0.5);
    expect(sports).toBeGreaterThan(200);
    expect(sports).toBeLessThanOrEqual(STREET_SPORTS.maxSpeedKmh + 0.5);
    expect(sports).toBeGreaterThan(sedan);
    expect(sedan).toBeGreaterThan(suv);
    // Sports accelerates much faster than the SUV.
    expect(speedKmhAfter(STREET_SPORTS, 5)).toBeGreaterThan(speedKmhAfter(URBAN_SUV, 5) + 10);
  });

  it('brakes progressively to a stop and faster than coasting', () => {
    const setup = () => {
      const p = new VehiclePhysics(COMPACT_SEDAN, 0, 0, 0, 0);
      simulate(p, 60, FULL);
      return p;
    };
    const braking = setup();
    const coasting = setup();
    const startSpeed = braking.pose.speed;
    let stopTime = -1;
    const z0 = braking.pose.z;
    simulate(braking, 6, BRAKE, (t) => {
      if (stopTime < 0 && Math.abs(braking.pose.speed) < 0.05) stopTime = t + DT;
    });
    simulate(coasting, 1, COAST);
    expect(stopTime).toBeGreaterThan(3);
    expect(stopTime).toBeLessThan(6);
    // 9.5 m/s^2 from ~47 m/s is ~4.9s; the car must not instantly stop.
    expect(Math.abs(coasting.pose.speed)).toBeGreaterThan(startSpeed * 0.8);
    // Holding the brake/reverse key after stopping only engages a slow reverse creep.
    expect(braking.pose.speed).toBeGreaterThan(-3.5);
    expect(braking.pose.speed).toBeLessThan(0);
    expect(Math.abs(braking.pose.z - z0)).toBeLessThan(160);

    // Braking distance scales with speed (compare 60 vs 100 km/h).
    const distanceFrom = (kmh: number): number => {
      const p = new VehiclePhysics(COMPACT_SEDAN, 0, 0, 0, 0);
      const v = kmh / 3.6;
      p.pose.vz = v;
      p.pose.speed = v;
      let stoppedAt = -1;
      simulate(p, 8, BRAKE, (t) => {
        if (stoppedAt < 0 && Math.abs(p.pose.speed) < 0.05) stoppedAt = t + DT;
      });
      return stoppedAt;
    };
    expect(distanceFrom(100)).toBeGreaterThan(distanceFrom(60));
  });

  it('reverses up to the configured reverse limit and steers while reversing', () => {
    for (const cfg of [COMPACT_SEDAN, URBAN_SUV, STREET_SPORTS]) {
      const p = new VehiclePhysics(cfg, 0, 0, 0, 0);
      simulate(p, 25, BRAKE);
      expect(p.pose.speed).toBeLessThan(-2);
      expect(p.pose.z).toBeLessThan(-5);
      expect(Math.abs(p.pose.speed)).toBeLessThanOrEqual(cfg.reverseMaxKmh / 3.6 + 0.3);
    }
    const turning = new VehiclePhysics(COMPACT_SEDAN, 0, 0, 0, 0);
    simulate(turning, 3, BRAKE);
    const yaw0 = turning.pose.yaw;
    simulate(turning, 1.5, { throttle: -1, steer: 1, brake: false, handbrake: false });
    // Reversing with left steer rotates the nose the opposite way (positive yaw goes negative).
    expect(Math.abs(turning.pose.yaw - yaw0)).toBeGreaterThan(0.15);
    expect(turning.pose.yaw - yaw0).toBeLessThan(0);
  });

  it('coasts to a stop with engine braking and rolling resistance', () => {
    const p = new VehiclePhysics(COMPACT_SEDAN, 0, 0, 0, 0);
    simulate(p, 6, FULL);
    const v0 = p.pose.speed;
    simulate(p, 2, COAST);
    expect(p.pose.speed).toBeLessThan(v0 - 2);
    simulate(p, 30, COAST);
    expect(Math.abs(p.pose.speed)).toBeLessThan(0.05);
  });

  it('stays stable under large timesteps (substeps, no NaN, bounded yaw rate)', () => {
    const p = new VehiclePhysics(STREET_SPORTS, 0, 0, 0, 0);
    for (let i = 0; i < 300; i += 1) {
      p.update(0.05, { throttle: 1, steer: Math.sin(i * 0.3), brake: false, handbrake: i % 40 > 30 }, OPEN);
    }
    const pose = p.pose;
    for (const value of [pose.x, pose.z, pose.yaw, pose.vx, pose.vz, pose.speed, pose.yawRate, pose.steerAngle]) {
      expect(Number.isFinite(value)).toBe(true);
    }
    expect(Math.abs(pose.yawRate)).toBeLessThanOrEqual(3.2 + 1e-6);
    expect(p.getSpeedKmh()).toBeLessThan(STREET_SPORTS.maxSpeedKmh + 1);
  });
});

describe('Stage 5.3 Phase C — steering, grip, drift and handbrake', () => {
  it('steers with progressive rate and speed-sensitive steering range', () => {
    // Progressive: the steering angle takes time to build up.
    const p = new VehiclePhysics(COMPACT_SEDAN, 0, 0, 0, 0);
    simulate(p, 1.5, { throttle: 0.4, steer: 0, brake: false, handbrake: false });
    p.update(DT, { throttle: 0.4, steer: 1, brake: false, handbrake: false }, OPEN);
    const firstStep = p.pose.steerAngle;
    simulate(p, 0.6, { throttle: 0.4, steer: 1, brake: false, handbrake: false });
    const settledSlow = p.pose.steerAngle;
    expect(firstStep).toBeGreaterThan(0);
    expect(settledSlow).toBeGreaterThan(firstStep * 2);
    expect(settledSlow).toBeLessThanOrEqual(COMPACT_SEDAN.maxSteer + 1e-6);
    // Self-centering when released.
    simulate(p, 0.6, { throttle: 0.4, steer: 0, brake: false, handbrake: false });
    expect(Math.abs(p.pose.steerAngle)).toBeLessThan(0.05);

    // Speed-sensitive: at high speed the steering lock is reduced.
    const fast = new VehiclePhysics(COMPACT_SEDAN, 0, 0, 0, 0);
    simulate(fast, 40, FULL);
    simulate(fast, 0.6, { throttle: 1, steer: 1, brake: false, handbrake: false });
    expect(Math.abs(fast.pose.steerAngle)).toBeLessThan(settledSlow * 0.7);
    expect(Math.abs(fast.pose.yawRate)).toBeGreaterThan(0.05);
  });

  it('turns normally with front/rear grip and limited lateral acceleration', () => {
    const p = new VehiclePhysics(COMPACT_SEDAN, 0, 0, 0, 0);
    simulate(p, 6, FULL);
    let maxLatAccel = 0;
    let prevLat = p.pose.lateralSpeed;
    simulate(p, 1.2, { throttle: 0.5, steer: 1, brake: false, handbrake: false }, () => {
      // Actual lateral acceleration of the velocity vector = d(vLat)/dt + vLong * yawRate.
      const latAccel = (p.pose.lateralSpeed - prevLat) / DT + p.pose.speed * p.pose.yawRate;
      prevLat = p.pose.lateralSpeed;
      maxLatAccel = Math.max(maxLatAccel, Math.abs(latAccel));
    });
    expect(Math.abs(p.pose.yaw)).toBeGreaterThan(0.15);
    expect(Math.abs(p.pose.x)).toBeGreaterThan(0.5);
    // Grip limit: total lateral force per mass must stay around mu * g.
    const limit = resolveVehicleConfig(COMPACT_SEDAN).maxLateralGrip * 9.81 * 1.15;
    expect(maxLatAccel).toBeLessThan(limit);
    expect(maxLatAccel).toBeGreaterThan(3);
  });

  it('handbrake drops rear grip, produces controlled drift and recovers when released', () => {
    const normal = launch(COMPACT_SEDAN, 6, { throttle: 0.2, steer: 1, brake: false, handbrake: false }, undefined, 0.5);
    const drift = launch(COMPACT_SEDAN, 6, { throttle: 0, steer: 1, brake: false, handbrake: true }, undefined, 0.5);
    expect(Math.abs(drift.pose.lateralSpeed)).toBeGreaterThan(Math.abs(normal.pose.lateralSpeed) * 1.5);
    expect(Math.abs(drift.pose.yawRate)).toBeGreaterThan(Math.abs(normal.pose.yawRate) * 1.5);
    expect(drift.pose.slip).toBeGreaterThan(normal.pose.slip);
    expect(drift.pose.slip).toBeGreaterThan(0.5);
    // Handbrake also slows the car (rear brakes lock).
    expect(drift.getSpeedKmh()).toBeLessThan(normal.getSpeedKmh());
    // No absurd instantaneous spin.
    expect(Math.abs(drift.pose.yawRate)).toBeLessThanOrEqual(3.2);

    // Release handbrake, straighten and accelerate gently: the car must regain grip.
    const steps = Math.round(6 / DT);
    let recoveredAt = -1;
    for (let i = 0; i < steps; i += 1) {
      drift.update(DT, { throttle: 0.35, steer: 0, brake: false, handbrake: false }, OPEN);
      if (recoveredAt < 0 && drift.pose.slip < 0.15 && Math.abs(drift.pose.lateralSpeed) < 1.0) recoveredAt = i * DT;
    }
    expect(recoveredAt).toBeGreaterThan(0.2);
    expect(recoveredAt).toBeLessThan(5.5);
    expect(Math.abs(drift.pose.yawRate)).toBeLessThan(0.1);
    // Body still points where it was heading (rotation persisted, not snapped back).
    expect(Math.abs(drift.pose.yaw)).toBeGreaterThan(0.3);
  });

  it('countersteer changes yaw direction during a slide', () => {
    const p = new VehiclePhysics(COMPACT_SEDAN, 0, 0, 0, 0);
    simulate(p, 7, FULL);
    simulate(p, 0.4, { throttle: 0, steer: 1, brake: false, handbrake: true });
    expect(p.pose.yawRate).toBeGreaterThan(0.8);
    // Countersteer right while still sliding: yaw rate must decay quickly and reverse.
    const before = p.pose.yawRate;
    simulate(p, 0.5, { throttle: 0.2, steer: -1, brake: false, handbrake: false });
    const mid = p.pose.yawRate;
    expect(mid).toBeLessThan(before * 0.85);
    simulate(p, 1.5, { throttle: 0.2, steer: -1, brake: false, handbrake: false });
    expect(p.pose.yawRate).toBeLessThan(before * 0.5);
    expect(Math.abs(p.pose.lateralSpeed)).toBeLessThan(12);
  });

  it('handbrake at standstill holds the car', () => {
    const p = new VehiclePhysics(COMPACT_SEDAN, 0, 0, 0, 0);
    simulate(p, 3, { throttle: 1, steer: 0, brake: false, handbrake: true });
    expect(Math.abs(p.pose.speed)).toBeLessThan(0.2);
    expect(Math.abs(p.pose.z)).toBeLessThan(0.2);
  });
});
