import { describe, expect, it } from 'vitest';
import { Vehicle } from '../../src/vehicles/core/Vehicle';
import { COMPACT_SEDAN, WAWA_MINIBUS, CITY_BUS } from '../../src/vehicles/config/DefaultVehicles';
import { createNPCSharedResources } from '../../src/npc/NPCRig';

describe('Vehicle occupants', () => {
  it('adds visible driver and passengers attached to vehicle group', () => {
    const shared = createNPCSharedResources();
    const car = new Vehicle({ ...COMPACT_SEDAN }, { id: 't1', x: 0, z: 0, yaw: 0, y: 0 });
    car.addOccupant(shared, { skinColor: 0x6b4a35, shirtColor: 0x2244aa, pantsColor: 0x333333, shoesColor: 0x222222, hairColor: 0x111111, hairStyle: 'short' } as any, 'driver', 0);
    car.addOccupant(shared, { skinColor: 0x6b4a35, shirtColor: 0x884422, pantsColor: 0x333333, shoesColor: 0x222222, hairColor: 0x111111, hairStyle: 'afro' } as any, 'passenger', 1);
    expect(car.occupants.length).toBe(2);
    expect(car.hasDriver()).toBe(true);
    // rigs attached to vehicle model group
    for (const o of car.occupants) {
      expect(o.rig.object3D.parent).toBe(car.model.group);
      expect(o.rig.object3D.visible).toBe(true);
      // should be near seat (not buried far below)
      expect(o.rig.object3D.position.y).toBeGreaterThan(-1);
      expect(o.rig.object3D.position.y).toBeLessThan(3);
    }
  });

  it('supports wawa/bus passenger counts', () => {
    const shared = createNPCSharedResources();
    const bus = new Vehicle({ ...CITY_BUS }, { id: 'bus', x: 0, z: 0, yaw: 0, y: 0 });
    bus.addOccupant(shared, { skinColor: 0x6b4a35, shirtColor: 0x2244aa, pantsColor: 0x333333, shoesColor: 0x222222, hairColor: 0x111111, hairStyle: 'short' } as any, 'driver', 0);
    for (let i=0;i<4;i++) bus.addOccupant(shared, { skinColor: 0x6b4a35, shirtColor: 0x884422, pantsColor: 0x333333, shoesColor: 0x222222, hairColor: 0x111111, hairStyle: 'afro' } as any, 'passenger', 1+i);
    expect(bus.occupants.length).toBe(5);
    expect(bus.occupants.some(o=>o.role==='driver')).toBe(true);
  });

  it('clearOccupants detaches rigs', () => {
    const shared = createNPCSharedResources();
    const car = new Vehicle({ ...WAWA_MINIBUS }, { id: 'w1', x: 0, z: 0, yaw: 0, y: 0 });
    car.addOccupant(shared, { skinColor: 0x6b4a35, shirtColor: 0x2244aa, pantsColor: 0x333333, shoesColor: 0x222222, hairColor: 0x111111, hairStyle: 'short' } as any, 'driver', 0);
    car.clearOccupants();
    expect(car.occupants.length).toBe(0);
  });
});
