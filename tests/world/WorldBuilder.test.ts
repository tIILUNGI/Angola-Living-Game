import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Mesh } from 'three';
import { WorldBuilder } from '../../src/world/WorldBuilder';
import { BUILDINGS, CONTAINERS, LAMPS, MARKET_STALLS, NEIGHBORHOOD, PLAYER_START, ROADS, SHRUBS, TREES } from '../../src/data/world/prenda';

describe('WorldBuilder — Prenda composition', () => {
  let world: ReturnType<WorldBuilder['build']>;

  beforeAll(() => {
    world = new WorldBuilder().build();
  }, 30000);

  afterAll(() => {
    world.dispose();
  });

  it('reports the district identity and real content counts', () => {
    const stats = world.stats;
    expect(stats.districtName).toBe(NEIGHBORHOOD.name);
    expect(stats.sizeMeters).toBe(NEIGHBORHOOD.sizeMeters);
    expect(stats.buildingCount).toBe(BUILDINGS.length);
    expect(stats.roadCount).toBe(ROADS.length);
    expect(stats.treeCount).toBe(TREES.length);
    expect(stats.shrubCount).toBe(SHRUBS.length);
    expect(stats.marketStallCount).toBe(MARKET_STALLS.length);
    expect(stats.lampCount).toBe(LAMPS.length);
    expect(stats.containerCount).toBe(CONTAINERS.length);
    expect(stats.spawn).toEqual({ x: PLAYER_START.x, z: PLAYER_START.z, facingYaw: PLAYER_START.facingYaw });
    expect(stats.buildTimeMs).toBeGreaterThan(0);
  });

  it('registers a matching collision model', () => {
    const stats = world.stats;
    expect(stats.colliderCount).toBe(BUILDINGS.length + stats.propColliderCount + stats.treeCount);
    expect(world.collision.boxCount).toBeGreaterThanOrEqual(BUILDINGS.length);
    expect(world.collision.circleCount).toBeGreaterThanOrEqual(stats.treeCount);
    expect(stats.propColliderCount).toBeGreaterThan(0);
  });

  it('exposes camera occluders for buildings and large props', () => {
    expect(world.cameraBoxes.length).toBe(world.stats.cameraColliderCount);
    expect(world.stats.cameraColliderCount).toBeGreaterThanOrEqual(BUILDINGS.length);
  });

  it('keeps the district inside bounds and build is deterministic', { timeout: 30000 }, () => {
    world.root.updateWorldMatrix(true, true);
    let maxAbs = 0;
    world.root.traverse((obj) => {
      const mesh = obj as Mesh;
      if (!mesh.isMesh) return;
      const pos = mesh.geometry.getAttribute('position');
      for (let i = 0; i < pos.count; i++) {
        maxAbs = Math.max(maxAbs, Math.abs(pos.getX(i)), Math.abs(pos.getZ(i)));
      }
    });
    expect(maxAbs).toBeLessThanOrEqual(NEIGHBORHOOD.sizeMeters / 2 + 120);
    // Reuse beforeAll build as baseline; build only one fresh world to prove determinism.
    const fresh = new WorldBuilder().build();
    const { buildTimeMs: _a, ...base } = world.stats as any;
    const { buildTimeMs: _b, ...next } = fresh.stats as any;
    expect(next).toEqual(base);
    fresh.dispose();
  });

  it('disposes owned geometries once', { timeout: 30000 }, () => {
    const own = new WorldBuilder().build();
    let disposed = 0;
    own.root.traverse((obj) => { const mesh = obj as Mesh; if (mesh.isMesh) mesh.geometry.dispose = () => { disposed += 1; }; });
    const meshCount = own.stats.meshCount;
    own.dispose();
    expect(disposed).toBe(meshCount);
    own.dispose();
    expect(disposed).toBe(meshCount);
  });
});

