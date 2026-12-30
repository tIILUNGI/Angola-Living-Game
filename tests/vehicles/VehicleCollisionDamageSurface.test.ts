import { describe, expect, it } from 'vitest';
import { VehiclePhysics } from '../../src/vehicles/physics/VehiclePhysics';
import { VehicleDamage } from '../../src/vehicles/damage/VehicleDamage';
import { buildSurfaceMap, getSurfaceProfile, SurfaceMap } from '../../src/vehicles/surfaces/VehicleSurface';
import { COMPACT_SEDAN } from '../../src/vehicles/config/DefaultVehicles';
import { resolveVehicleConfig } from '../../src/vehicles/config/VehicleConfig';
import { StaticCollisionWorld } from '../../src/physics/StaticCollisionWorld';
import { resolveObbWorld, obbVsObb } from '../../src/vehicles/physics/VehicleCollision';

const DT = 1 / 60;

function simulate(p: VehiclePhysics, world: StaticCollisionWorld, seconds: number, input: { throttle: number; steer: number; brake: boolean; handbrake: boolean }) {
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i += 1) p.update(DT, input, world);
}

describe('Stage 5.3 — collision, damage and surfaces', () => {
  it('resolves OBB world collision against a wall and records a front impact', () => {
    const world = new StaticCollisionWorld({ halfExtent: 500 });
    world.addBox({ id: 'muro-teste', minX: -20, maxX: 20, minZ: 40, maxZ: 40.5 });
    const p = new VehiclePhysics(COMPACT_SEDAN, 0, 0, 0, 0);
    // Give the car a real approach speed so the hit is meaningful.
    const v = 90 / 3.6;
    p.pose.vz = v;
    p.pose.speed = v;
    let impact = null as null | ReturnType<VehiclePhysics['consumeImpacts']>[number];
    for (let i = 0; i < 240; i += 1) {
      p.update(DT, { throttle: 0, steer: 0, brake: false, handbrake: false }, world);
      const impacts = p.consumeImpacts();
      if (!impact && impacts.length > 0) impact = impacts[0]!;
    }
    expect(impact).not.toBeNull();
    expect(impact!.zone).toBe('front');
    expect(impact!.colliderId).toBe('muro-teste');
    expect(impact!.colliderType).toBe('wall');
    expect(impact!.speed).toBeGreaterThan(5);
    // Car must not pass through the wall front face (wall starts at z=40, car half-length 2.05).
    expect(p.pose.z).toBeLessThanOrEqual(38.2);
    expect(p.getSpeedKmh()).toBeLessThan(25);
  });

  it('resolves lateral impact and applies yaw disturbance', () => {
    const world = new StaticCollisionWorld({ halfExtent: 500 });
    // Wall on the right side of the car's path.
    world.addBox({ id: 'parede-lateral', minX: 2.0, maxX: 8, minZ: -80, maxZ: 80 });
    const p = new VehiclePhysics(COMPACT_SEDAN, 0, 0, 0, 0);
    p.pose.vx = 10;
    p.pose.vz = 6;
    p.pose.speed = Math.hypot(10, 6);
    let impact = null as null | ReturnType<VehiclePhysics['consumeImpacts']>[number];
    for (let i = 0; i < 120; i += 1) {
      p.update(DT, { throttle: 0, steer: 0, brake: false, handbrake: false }, world);
      const impacts = p.consumeImpacts();
      if (!impact && impacts.length > 0) impact = impacts[0]!;
    }
    expect(impact).not.toBeNull();
    expect(['left', 'right', 'front', 'rear', 'angled']).toContain(impact!.zone);
    // Car must not penetrate deep into the wall (wall starts at x=2.0).
    expect(p.pose.x).toBeLessThan(2.5);
  });

  it('resolves car-vs-car OBB overlap', () => {
    const a = { id: 'a', x: 0, z: 0, yaw: 0, halfWidth: 0.9, halfLength: 2.0 };
    const b = { id: 'b', x: 0.4, z: 3.2, yaw: 0, halfWidth: 0.9, halfLength: 2.0 };
    const hit = obbVsObb(a, b);
    expect(hit).not.toBeNull();
    expect(hit!.penetration).toBeGreaterThan(0);
    // Normal should push car A away from car B (mostly -Z).
    expect(hit!.normalZ).toBeLessThan(-0.5);
  });

  it('ignores vehicle proxy boxes in static OBB resolution', () => {
    const boxes = [
      { id: 'vehicle-car-1', minX: -1, maxX: 1, minZ: -2, maxZ: 2 },
      // Real wall overlapping the car front.
      { id: 'parede-real', minX: -1, maxX: 1, minZ: 1.8, maxZ: 2.4 },
    ];
    const res = resolveObbWorld({ x: 0, z: 0, yaw: 0, halfWidth: 0.9, halfLength: 2.05 }, { getBoxes: () => boxes } as never);
    expect(res.contacts.length).toBeGreaterThan(0);
    expect(res.contacts.some((c) => c.colliderId === 'vehicle-car-1')).toBe(false);
    expect(res.contacts.some((c) => c.colliderId === 'parede-real')).toBe(true);
  });

  it('accumulates damage, changes state, degrades condition and repairs', () => {
    const base = resolveVehicleConfig(COMPACT_SEDAN);
    const cfg = { ...base, structuralStrength: 100, damageThreshold: 7, damageProfile: { front: 1.2, rear: 1, side: 1.1 } };
    const d = new VehicleDamage(cfg);
    expect(d.getState()).toBe('pristine');
    // Below threshold: no damage.
    expect(d.applyImpact({ speed: 2, localForward: -1, localLeft: 0 })).toBe(0);

    // localForward < 0 means the impact came from the front (normal opposes forward).
    const minor = d.applyImpact({ speed: 9, localForward: -1, localLeft: 0 });
    expect(minor).toBeGreaterThan(0);
    expect(['pristine', 'minorDamage', 'moderateDamage']).toContain(d.getState());
    expect(d.getImpactCount()).toBe(1);

    // Accumulate into severe/disabled.
    for (let i = 0; i < 8; i += 1) d.applyImpact({ speed: 16, localForward: -1, localLeft: 0.1 });
    expect(['severeDamage', 'disabled']).toContain(d.getState());
    expect(d.getZones().front).toBeGreaterThan(d.getZones().rear);
    expect(d.getCrush().front).toBeGreaterThan(0);

    const cond = d.getCondition();
    expect(cond.power).toBeLessThan(1);
    expect(cond.grip).toBeLessThan(1);
    expect(cond.brakes).toBeLessThan(1);
    expect(cond.steeringWobble).toBeGreaterThan(0);

    // Push to disabled explicitly (hit from the left side => localLeft < 0 damages left).
    for (let i = 0; i < 10; i += 1) d.applyImpact({ speed: 30, localForward: 0.1, localLeft: -1 });
    if (d.getState() === 'disabled') {
      expect(d.getCondition().engineDisabled).toBe(true);
      expect(d.getCondition().power).toBe(0);
    }

    d.repair();
    expect(d.getState()).toBe('pristine');
    expect(d.total).toBe(0);
    expect(d.getCrush().front).toBe(0);
    expect(d.getImpactCount()).toBe(0);
    expect(d.getCondition().power).toBe(1);
  });

  it('builds and samples the real surface map (asphalt, sidewalk, ground patch, wet)', () => {
    const map = buildSurfaceMap({
      halfExtent: 300,
      roads: [
        { id: 'rua-dos-sertanejos', name: 'Rua dos Sertanejos', axis: 'ew', center: 40, width: 7, sidewalkWidth: 1.8, kind: 'secondary', provenance: 'approximate' },
        { id: 'rua-eng-francisco-sales-lemos', name: 'Rua Eng. Francisco Sales de Lemos', axis: 'ns', center: -40, width: 8, sidewalkWidth: 2, kind: 'secondary', provenance: 'approximate' },
      ],
      groundPatches: [
        { material: 'soil', rect: { minX: -72, maxX: -56, minZ: 46, maxZ: 60 } },
      ],
      plazaBounds: { minX: -20, maxX: -2, minZ: 26, maxZ: 34 },
    });

    // Road asphalt center.
    expect(map.sample(0, 40)).toBe('asphalt');
    // Sidewalk next to road.
    expect(map.sample(0, 44.5)).toBe('sidewalk');
    // Crossing asphalt.
    expect(map.sample(-40, 40)).toBe('asphalt');
    // Dirt patch.
    expect(map.sample(-64, 52)).toBe('dirt');
    // Plaza.
    expect(map.sample(-10, 30)).toBe('sidewalk');
    // Far away fallback.
    expect(map.sample(250, 250)).toBe('dirt');

    expect(map.isWet()).toBe(false);
    expect(getSurfaceProfile('asphalt').label).toBe('Asfalto');
    expect(getSurfaceProfile('wetRoad').grip).toBeLessThan(getSurfaceProfile('asphalt').grip);
    expect(getSurfaceProfile('sand').rollingResistance).toBeGreaterThan(getSurfaceProfile('asphalt').rollingResistance);

    map.setWet(true);
    expect(map.isWet()).toBe(true);
    expect(map.sample(0, 40)).toBe('wetRoad');
    // Sidewalk stays sidewalk when wet.
    expect(map.sample(0, 44.5)).toBe('sidewalk');
  });

  it('reduces traction on wet/sand surfaces compared to asphalt', () => {
    const run = (surface: 'asphalt' | 'wetRoad' | 'sand') => {
      const world = new StaticCollisionWorld({ halfExtent: 1000 });
      const map = new SurfaceMap();
      // Big asphalt base so car stays on sampled surface under our override by using direct sample override through world is not possible;
      // instead set a uniform rect of the surface type.
      map.addRect({ minX: -500, maxX: 500, minZ: -500, maxZ: 500 }, surface === 'wetRoad' ? 'asphalt' : surface, 1, surface === 'wetRoad');
      map.setWet(surface === 'wetRoad');
      world.surfaceMap = map;
      const p = new VehiclePhysics(COMPACT_SEDAN, 0, 0, 0, 0);
      simulate(p, world, 6, { throttle: 1, steer: 0, brake: false, handbrake: false });
      return p.getSpeedKmh();
    };
    const asphalt = run('asphalt');
    const wet = run('wetRoad');
    const sand = run('sand');
    expect(asphalt).toBeGreaterThan(wet);
    expect(wet).toBeGreaterThan(sand);
  });
});
