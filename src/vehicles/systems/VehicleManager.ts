import type { StaticCollisionWorld } from '../../physics/StaticCollisionWorld';
import type { VehicleInput } from '../config/VehicleTypes';
import { Vehicle } from '../core/Vehicle';
import { COMPACT_SEDAN } from '../config/DefaultVehicles';

export class VehicleManager {
  public readonly vehicles: Vehicle[] = [];
  private active: Vehicle | null = null;

  public spawnDefault(worldY: number): Vehicle {
    // Parked on a side street area (Prenda coordinates), off main road, plausible.
    const car = new Vehicle({ ...COMPACT_SEDAN }, { id: 'car-1', x: 18, z: -22, yaw: Math.PI * 0.5, y: worldY });
    this.vehicles.push(car);
    return car;
  }

  public getActive(): Vehicle | null { return this.active; }
  public isDriving(): boolean { return this.active !== null; }

  public tryEnter(playerPos: { x: number; z: number }): Vehicle | null {
    let best: { v: Vehicle; d: number } | null = null;
    for (const v of this.vehicles) {
      if (v.state === 'disabled') continue;
      const door = v.getDoorPoint();
      const d = Math.hypot(playerPos.x - door.x, playerPos.z - door.z);
      if (d < 2.2 && (!best || d < best.d)) best = { v, d };
    }
    if (!best) return null;
    this.active = best.v;
    best.v.state = 'driving';
    return best.v;
  }

  public exit(world: StaticCollisionWorld): { x: number; y: number; z: number; yaw: number } | null {
    const v = this.active;
    if (!v) return null;
    if (v.isMoving()) return null; // must stop first
    const exit = v.getExitPoint();
    const probe = { x: exit.x, y: exit.y, z: exit.z };
    world.resolve(probe, 0.34);
    // ensure exit is not inside vehicle footprint
    this.active = null;
    v.state = 'parked';
    v.physics.pose.speed = 0;
    return { x: probe.x, y: probe.y, z: probe.z, yaw: exit.yaw };
  }

  public update(dt: number, input: VehicleInput, world: StaticCollisionWorld): void {
    for (const v of this.vehicles) {
      const active = this.active?.id === v.id;
      v.update(dt, active ? input : { throttle: 0, steer: 0, brake: false, handbrake: true }, world, active);
    }
  }

  public getNearest(playerPos: { x: number; z: number }): { vehicle: Vehicle; distance: number } | null {
    let best: { vehicle: Vehicle; distance: number } | null = null;
    for (const v of this.vehicles) {
      const d = Math.hypot(playerPos.x - v.physics.pose.x, playerPos.z - v.physics.pose.z);
      if (!best || d < best.distance) best = { vehicle: v, distance: d };
    }
    return best;
  }
}
