import { describe, expect, it } from 'vitest';
import { worldToMap, mapToWorld, worldToMinimap } from '../../src/interface/map/MapProjection';

describe('MapProjection', () => {
  it('maps world origin to canvas center in north-up mode', () => {
    const p = worldToMap(0, 0, { worldSize: 480, canvasSize: 480 });
    expect(p.x).toBeCloseTo(240);
    expect(p.y).toBeCloseTo(240);
  });

  it('maps east/south to right/down', () => {
    const p = worldToMap(240, 240, { worldSize: 480, canvasSize: 480 });
    expect(p.x).toBeCloseTo(480);
    expect(p.y).toBeCloseTo(480);
  });

  it('round-trips mapToWorld', () => {
    const opt = { worldSize: 480, canvasSize: 500, padding: 10 };
    const w = mapToWorld(260, 100, opt, { x: 0, y: 0 }, 1);
    const p = worldToMap(w.x, w.z, opt, { x: 0, y: 0 }, 1);
    expect(p.x).toBeCloseTo(260);
    expect(p.y).toBeCloseTo(100);
  });

  it('places a point ahead of player at top of rotating minimap', () => {
    // facingYaw = PI means facing north (-Z). Point north of player should appear above center.
    const p = worldToMinimap(0, -20, { centerX: 0, centerZ: 0, rotation: Math.PI, zoom: 1 }, 200, 60);
    expect(p.x).toBeCloseTo(100);
    expect(p.y).toBeLessThan(100);
  });
});
