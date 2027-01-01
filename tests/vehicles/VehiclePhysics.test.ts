import { describe, expect, it } from 'vitest';
import { VehiclePhysics } from '../../src/vehicles/physics/VehiclePhysics';
import { COMPACT_SEDAN } from '../../src/vehicles/config/DefaultVehicles';

function makeWorld() {
  return {
    groundY: 0,
    resolve(pos: { x: number; y: number; z: number }) {
      // clamp to simple bounds
      pos.x = Math.max(-50, Math.min(50, pos.x));
      pos.z = Math.max(-50, Math.min(50, pos.z));
      return { hitHorizontalX: false, hitHorizontalZ: false, onGround: true, groundHeight: 0 };
    },
  } as any;
}

describe('VehiclePhysics', () => {
  it('accelerates forward', () => {
    const p = new VehiclePhysics(COMPACT_SEDAN, 0, 0, 0, 0);
    const w = makeWorld();
    for (let i = 0; i < 60; i++) p.update(1/60, { throttle: 1, steer: 0, brake: false, handbrake: false }, w);
    expect(p.pose.speed).toBeGreaterThan(1);
    expect(p.getSpeedKmh()).toBeGreaterThan(5);
    expect(p.pose.z).toBeGreaterThan(0.5);
  });

  it('brakes to stop', () => {
    const p = new VehiclePhysics(COMPACT_SEDAN, 0, 0, 0, 0);
    const w = makeWorld();
    for (let i = 0; i < 60; i++) p.update(1/60, { throttle: 1, steer: 0, brake: false, handbrake: false }, w);
    const speedBefore = p.pose.speed;
    for (let i = 0; i < 60; i++) p.update(1/60, { throttle: -1, steer: 0, brake: false, handbrake: false }, w);
    expect(p.pose.speed).toBeLessThan(speedBefore);
  });

  it('reverses', () => {
    const p = new VehiclePhysics(COMPACT_SEDAN, 0, 0, 0, 0);
    const w = makeWorld();
    for (let i = 0; i < 60; i++) p.update(1/60, { throttle: -1, steer: 0, brake: false, handbrake: false }, w);
    expect(p.pose.speed).toBeLessThan(-0.5);
    expect(p.pose.z).toBeLessThan(-0.1);
  });

  it('steers when moving', () => {
    const p = new VehiclePhysics(COMPACT_SEDAN, 0, 0, 0, 0);
    const w = makeWorld();
    for (let i = 0; i < 60; i++) p.update(1/60, { throttle: 1, steer: 1, brake: false, handbrake: false }, w);
    expect(Math.abs(p.pose.yaw)).toBeGreaterThan(0.05);
    expect(Math.abs(p.pose.x)).toBeGreaterThan(0.05);
  });

  it('handbrake slows vehicle', () => {
    const p = new VehiclePhysics(COMPACT_SEDAN, 0, 0, 0, 0);
    const w = makeWorld();
    for (let i = 0; i < 60; i++) p.update(1/60, { throttle: 1, steer: 0, brake: false, handbrake: false }, w);
    for (let i = 0; i < 120; i++) p.update(1/60, { throttle: 0, steer: 0, brake: false, handbrake: true }, w);
    expect(Math.abs(p.pose.speed)).toBeLessThan(0.2);
  });
});
