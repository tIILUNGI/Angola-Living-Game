import { describe, expect, it } from 'vitest';
import { assessVehicleThreat } from '../../src/npc/NPCVehicleReaction';
import type { VehicleThreat } from '../../src/npc/NPCVehicleReaction';

function threat(overrides: Partial<VehicleThreat> = {}): VehicleThreat {
  return {
    id: 'car-1',
    x: 0,
    z: 0,
    yaw: 0, // facing +Z
    speed: 12,
    vx: 0,
    vz: 12,
    halfWidth: 0.9,
    halfLength: 2.05,
    ...overrides,
  };
}

describe('NPC vehicle threat assessment', () => {
  it('returns null when no vehicle is a danger', () => {
    expect(assessVehicleThreat(0, 0, [])).toBeNull();
    // Car moving away.
    expect(assessVehicleThreat(0, -10, [threat({ x: 0, z: 0, vx: 0, vz: 12 })])).toBeNull();
    // Car far to the side.
    expect(assessVehicleThreat(20, 10, [threat()])).toBeNull();
    // Parked car.
    expect(assessVehicleThreat(0, 8, [threat({ speed: 0, vx: 0, vz: 0 })])).toBeNull();
  });

  it('detects an oncoming car in the same lane/corridor', () => {
    // Pedestrian is 10m ahead of a car moving +Z at 12 m/s.
    const a = assessVehicleThreat(0.4, 10, [threat()]);
    expect(a).not.toBeNull();
    expect(a!.dodge).toBe(true);
    expect(a!.vehicleId).toBe('car-1');
    expect(a!.timeToImpact).toBeGreaterThan(0);
    expect(a!.timeToImpact).toBeLessThan(2);
    // Dodge should move the pedestrian away from the car centerline.
    expect(a!.dodgeDistance).toBeGreaterThan(0.5);
    expect(Math.hypot(a!.dodgeX, a!.dodgeZ)).toBeCloseTo(1, 3);
  });

  it('does not ask to dodge when pedestrian is already outside the danger corridor', () => {
    // Well outside car halfWidth+margin corridor.
    const a = assessVehicleThreat(4.5, 10, [threat()]);
    expect(a).toBeNull();
  });

  it('picks the most urgent threat', () => {
    const far = threat({ id: 'far', x: 0, z: 0, speed: 10, vx: 0, vz: 10 });
    const near = threat({ id: 'near', x: 1.5, z: 0, speed: 14, vx: 0, vz: 14 });
    // Pedestrian ahead of both; nearer/laterally closer threat should win.
    const a = assessVehicleThreat(0.6, 6, [far, near]);
    expect(a).not.toBeNull();
    expect(a!.vehicleId).toBe('near');
  });

  it('flags immediate proximity as an emergency startle', () => {
    // Car almost on top of pedestrian.
    const a = assessVehicleThreat(0.2, 1.2, [threat({ z: 0, speed: 8, vx: 0, vz: 8 })]);
    expect(a).not.toBeNull();
    expect(a!.urgency).toBeGreaterThan(0.5);
  });
});
