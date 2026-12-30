import { describe, expect, it } from 'vitest';
import { VehicleManager } from '../../src/vehicles/systems/VehicleManager';

function makeWorld() {
  return {
    groundY: 0,
    resolve(_pos: { x: number; y: number; z: number }) {
      // no obstacles
      return { hitHorizontalX: false, hitHorizontalZ: false, onGround: true, groundHeight: 0 };
    },
  } as any;
}

describe('VehicleManager', () => {
  it('spawns a default car', () => {
    const m = new VehicleManager();
    const car = m.spawnDefault(0);
    expect(m.vehicles.length).toBe(1);
    expect(car.config.name).toBeTruthy();
    expect(car.state).toBe('parked');
  });

  it('enters when near and exits when stopped', () => {
    const m = new VehicleManager();
    const car = m.spawnDefault(0);
    const world = makeWorld();
    const door = car.getDoorPoint();
    const entered = m.tryEnter({ x: door.x, z: door.z });
    expect(entered?.id).toBe(car.id);
    expect(m.isDriving()).toBe(true);
    const exit = m.exit(world);
    expect(exit).not.toBeNull();
    expect(m.isDriving()).toBe(false);
    expect(car.state).toBe('parked');
  });

  it('does not exit while moving', () => {
    const m = new VehicleManager();
    const car = m.spawnDefault(0);
    const world = makeWorld();
    const door = car.getDoorPoint();
    m.tryEnter({ x: door.x, z: door.z });
    car.physics.pose.speed = 5;
    const exit = m.exit(world);
    expect(exit).toBeNull();
    expect(m.isDriving()).toBe(true);
  });
});
