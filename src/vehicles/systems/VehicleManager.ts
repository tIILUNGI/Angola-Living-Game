import type { StaticCollisionWorld } from '../../physics/StaticCollisionWorld';
import type { VehicleConfig, VehicleInput } from '../config/VehicleTypes';
import { Vehicle } from '../core/Vehicle';
import { COMPACT_SEDAN, STREET_SPORTS, URBAN_SUV } from '../config/DefaultVehicles';
import type { VehicleObstacle } from '../physics/VehicleCollision';
import type { VehicleThreat } from '../../npc/NPCVehicleReaction';

export interface VehicleSpawnSpec {
  readonly config: VehicleConfig;
  readonly id: string;
  readonly x: number;
  readonly z: number;
  readonly yaw?: number;
}

export class VehicleManager {
  public readonly vehicles: Vehicle[] = [];
  private active: Vehicle | null = null;

  /** Sedan parked beside the player spawn on Rua dos Sertanejos. */
  public spawnDefault(worldY: number): Vehicle {
    // Parked on Rua dos Sertanejos (asphalt), facing east.
    const car = new Vehicle({ ...COMPACT_SEDAN }, { id: 'car-1', x: -30, z: 41.6, yaw: Math.PI / 2, y: worldY });
    this.vehicles.push(car);
    return car;
  }

  /**
   * Spawns the rest of the Prenda fleet so every configured category (sedan,
   * SUV, sports) can be driven. Coordinates sit on real streets of the
   * district: the SUV on Rua dos Sertanejos and the sports car on Rua Eng.
   * Francisco Sales de Lemos, both parked against the curb.
   */
  public spawnFleet(worldY: number): Vehicle[] {
    const specs: VehicleSpawnSpec[] = [
      { config: URBAN_SUV, id: 'car-2', x: -66, z: 41.6, yaw: Math.PI / 2 },
      { config: STREET_SPORTS, id: 'car-3', x: -42.2, z: 78, yaw: 0 },
    ];
    const spawned: Vehicle[] = [];
    for (const spec of specs) {
      const car = new Vehicle({ ...spec.config }, { id: spec.id, x: spec.x, z: spec.z, yaw: spec.yaw, y: worldY });
      this.vehicles.push(car);
      spawned.push(car);
    }
    return spawned;
  }

  public spawn(spec: VehicleSpawnSpec, worldY: number): Vehicle {
    const car = new Vehicle({ ...spec.config }, { id: spec.id, x: spec.x, z: spec.z, yaw: spec.yaw ?? 0, y: worldY });
    this.vehicles.push(car);
    return car;
  }

  public getActive(): Vehicle | null { return this.active; }
  public isDriving(): boolean { return this.active !== null; }

  /** Pushes night / brake / reverse lamp state to every spawned vehicle. */
  public setLights(nightFactor: number, braking = false, reversing = false): void {
    for (const v of this.vehicles) {
      const active = this.active?.id === v.id;
      v.setLights(nightFactor, active && braking, active && reversing);
    }
  }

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

  /** QA/scripted entry into a specific vehicle without proximity checks. */
  public forceEnter(id: string): Vehicle | null {
    const v = this.getById(id);
    if (!v || v.state === 'disabled') return null;
    this.active = v;
    v.state = 'driving';
    return v;
  }

  /** Vehicle threat snapshots for pedestrian awareness (Stage 5.3 Phase F). */
  public getThreats(): VehicleThreat[] {
    return this.vehicles.map((v) => {
      const p = v.physics.pose;
      return {
        id: v.id,
        x: p.x,
        z: p.z,
        yaw: p.yaw,
        speed: p.speed,
        vx: p.vx,
        vz: p.vz,
        halfWidth: v.config.width * 0.5,
        halfLength: v.config.length * 0.5,
      };
    });
  }

  public exit(world: StaticCollisionWorld): { x: number; y: number; z: number; yaw: number } | null {
    const v = this.active;
    if (!v) return null;
    if (v.isMoving()) return null; // must stop first
    const p = v.physics.pose;
    const candidates = [
      { angle: p.yaw + Math.PI / 2, dist: v.config.width * 0.75 + 0.55, yaw: p.yaw + Math.PI / 2 },
      { angle: p.yaw - Math.PI / 2, dist: v.config.width * 0.75 + 0.55, yaw: p.yaw - Math.PI / 2 },
      { angle: p.yaw + Math.PI, dist: v.config.length * 0.65 + 0.55, yaw: p.yaw + Math.PI },
    ];
    for (const c of candidates) {
      const probe = { x: p.x + Math.sin(c.angle) * c.dist, y: world.groundY, z: p.z + Math.cos(c.angle) * c.dist };
      world.resolve(probe, 0.34);
      // reject if resolution shoved point back into car footprint
      const dx = probe.x - p.x;
      const dz = probe.z - p.z;
      const localForward = Math.sin(p.yaw) * dx + Math.cos(p.yaw) * dz;
      const localSide = Math.cos(p.yaw) * dx - Math.sin(p.yaw) * dz;
      const insideCar = Math.abs(localForward) < v.config.length * 0.55 && Math.abs(localSide) < v.config.width * 0.6;
      if (!insideCar) {
        this.active = null;
        if (v.state !== 'disabled') v.state = 'parked';
        v.physics.pose.speed = 0;
        return { x: probe.x, y: probe.y, z: probe.z, yaw: c.yaw };
      }
    }
    return null;
  }

  public update(dt: number, input: VehicleInput, world: StaticCollisionWorld, extraObstacles: readonly VehicleObstacle[] = []): void {
    for (const v of this.vehicles) {
      const active = this.active?.id === v.id;
      // Every other vehicle is a solid OBB obstacle (parked cars are static).
      const obstacles: VehicleObstacle[] = [];
      for (const other of this.vehicles) {
        if (other === v) continue;
        const p = other.physics.pose;
        obstacles.push({
          id: other.id,
          x: p.x,
          z: p.z,
          yaw: p.yaw,
          halfWidth: other.config.width * 0.5,
          halfLength: other.config.length * 0.5,
          vx: p.vx,
          vz: p.vz,
        });
      }
      if (extraObstacles.length) obstacles.push(...extraObstacles);
      v.update(dt, active ? input : { throttle: 0, steer: 0, brake: false, handbrake: true }, world, active, obstacles);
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

  public getById(id: string): Vehicle | null {
    return this.vehicles.find((v) => v.id === id) ?? null;
  }

  /** Repairs every vehicle (workshop service / QA helper). */
  public repairAll(): void {
    for (const v of this.vehicles) v.repair();
  }
}
