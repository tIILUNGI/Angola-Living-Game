import { describe, expect, it } from 'vitest';
import {
  angleDifference,
  mapToWorld,
  minimapNorthIndicatorAngle,
  normalizeAngle,
  playerArrowRotation,
  smoothAngle,
  worldToMap,
  worldToMinimap,
} from '../../src/interface/map/MapProjection';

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

  it('maps north/west to left/up', () => {
    const p = worldToMap(-240, -240, { worldSize: 480, canvasSize: 480 });
    expect(p.x).toBeCloseTo(0);
    expect(p.y).toBeCloseTo(0);
  });

  it('round-trips mapToWorld', () => {
    const opt = { worldSize: 480, canvasSize: 500, padding: 10 };
    const w = mapToWorld(260, 100, opt, { x: 0, y: 0 }, 1);
    const p = worldToMap(w.x, w.z, opt, { x: 0, y: 0 }, 1);
    expect(p.x).toBeCloseTo(260);
    expect(p.y).toBeCloseTo(100);
  });

  it('heading-up minimap: point ahead of player is always at top', () => {
    const size = 200;
    const radius = 60;
    const cases = [
      { yaw: Math.PI, ahead: { x: 0, z: -20 }, label: 'north' },
      { yaw: Math.PI / 2, ahead: { x: 20, z: 0 }, label: 'east' },
      { yaw: 0, ahead: { x: 0, z: 20 }, label: 'south' },
      { yaw: -Math.PI / 2, ahead: { x: -20, z: 0 }, label: 'west' },
    ];
    for (const c of cases) {
      const p = worldToMinimap(c.ahead.x, c.ahead.z, { centerX: 0, centerZ: 0, rotation: c.yaw, zoom: 1 }, size, radius);
      expect(p.x, `${c.label} x`).toBeCloseTo(100, 4);
      expect(p.y, `${c.label} y`).toBeLessThan(100);
    }
  });

  it('heading-up minimap keeps right-side points to the right of the player', () => {
    const size = 200;
    const radius = 60;
    // Facing north (yaw=PI), east is to the right.
    const east = worldToMinimap(20, 0, { centerX: 0, centerZ: 0, rotation: Math.PI, zoom: 1 }, size, radius);
    expect(east.x).toBeGreaterThan(100);
    expect(east.y).toBeCloseTo(100, 4);

    // Facing east (yaw=PI/2), south is to the right.
    const south = worldToMinimap(0, 20, { centerX: 0, centerZ: 0, rotation: Math.PI / 2, zoom: 1 }, size, radius);
    expect(south.x).toBeGreaterThan(100);
    expect(south.y).toBeCloseTo(100, 4);

    // Facing south (yaw=0), west is to the right.
    const west = worldToMinimap(-20, 0, { centerX: 0, centerZ: 0, rotation: 0, zoom: 1 }, size, radius);
    expect(west.x).toBeGreaterThan(100);
    expect(west.y).toBeCloseTo(100, 4);
  });

  it('keeps 8 directions correct relative to player heading (heading-up minimap)', () => {
    const size = 200;
    const radius = 60;
    // Player facing north (yaw=PI): world directions map to screen as expected.
    const yaw = Math.PI;
    const t = { centerX: 0, centerZ: 0, rotation: yaw, zoom: 1 };
    const center = { x: 100, y: 100 };
    const cases = [
      { name: 'N', x: 0, z: -20, dx: 0, dy: -1 },
      { name: 'S', x: 0, z: 20, dx: 0, dy: 1 },
      { name: 'E', x: 20, z: 0, dx: 1, dy: 0 },
      { name: 'O', x: -20, z: 0, dx: -1, dy: 0 },
      { name: 'NE', x: 20, z: -20, dx: 1, dy: -1 },
      { name: 'NO', x: -20, z: -20, dx: -1, dy: -1 },
      { name: 'SE', x: 20, z: 20, dx: 1, dy: 1 },
      { name: 'SO', x: -20, z: 20, dx: -1, dy: 1 },
    ] as const;
    for (const c of cases) {
      const p = worldToMinimap(c.x, c.z, t, size, radius);
      expect(Math.sign(p.x - center.x) || 0, `${c.name} x`).toBe(c.dx);
      expect(Math.sign(p.y - center.y) || 0, `${c.name} y`).toBe(c.dy);
    }
  });

  it('keeps 8 directions correct when player faces east (heading-up minimap)', () => {
    const size = 200;
    const radius = 60;
    // Facing east (yaw=PI/2): ahead=east (up), right=south (right), behind=west, left=north.
    const yaw = Math.PI / 2;
    const t = { centerX: 0, centerZ: 0, rotation: yaw, zoom: 1 };
    const c = { x: 100, y: 100 };
    const ahead = worldToMinimap(20, 0, t, size, radius); // east
    const right = worldToMinimap(0, 20, t, size, radius); // south
    const behind = worldToMinimap(-20, 0, t, size, radius); // west
    const left = worldToMinimap(0, -20, t, size, radius); // north
    expect(ahead.y).toBeLessThan(c.y); expect(Math.abs(ahead.x - c.x)).toBeLessThan(0.01);
    expect(right.x).toBeGreaterThan(c.x); expect(Math.abs(right.y - c.y)).toBeLessThan(0.01);
    expect(behind.y).toBeGreaterThan(c.y); expect(Math.abs(behind.x - c.x)).toBeLessThan(0.01);
    expect(left.x).toBeLessThan(c.x); expect(Math.abs(left.y - c.y)).toBeLessThan(0.01);
  });

  it('minimap north indicator rotates opposite to player heading', () => {
    const norm = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
    expect(norm(minimapNorthIndicatorAngle(Math.PI))).toBeCloseTo(0); // facing north => north indicator up
    expect(norm(minimapNorthIndicatorAngle(Math.PI / 2))).toBeCloseTo(-Math.PI / 2); // facing east => north is left
    expect(norm(minimapNorthIndicatorAngle(0))).toBeCloseTo(Math.PI); // facing south => north is behind/down
    expect(norm(minimapNorthIndicatorAngle(-Math.PI / 2))).toBeCloseTo(Math.PI / 2); // facing west => north is right
  });

  it('expanded map player arrow rotation matches facing on a north-up map', () => {
    const norm = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
    expect(norm(playerArrowRotation(Math.PI))).toBeCloseTo(0); // north = up
    expect(norm(playerArrowRotation(Math.PI / 2))).toBeCloseTo(Math.PI / 2); // east = right
    expect(norm(playerArrowRotation(0))).toBeCloseTo(Math.PI); // south = down
    expect(norm(playerArrowRotation(-Math.PI / 2))).toBeCloseTo(-Math.PI / 2); // west = left
  });

  it('normalizes angles and computes shortest difference across PI boundary', () => {
    const norm = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
    expect(norm(normalizeAngle(3 * Math.PI))).toBeCloseTo(Math.PI);
    expect(Math.abs(norm(normalizeAngle(-3 * Math.PI)))).toBeCloseTo(Math.PI);
    expect(angleDifference(Math.PI - 0.1, -Math.PI + 0.1)).toBeCloseTo(-0.2);
    expect(angleDifference(-Math.PI + 0.1, Math.PI - 0.1)).toBeCloseTo(0.2);
  });

  it('smoothAngle interpolates shortest arc and does not jump across the PI boundary', () => {
    const a = smoothAngle(Math.PI - 0.1, -Math.PI + 0.1, 10, 0.1);
    expect(Math.abs(a)).toBeGreaterThan(Math.PI / 2); // stays near PI, not near 0
    expect(angleDifference(a, Math.PI)).toBeLessThan(0.2);

    const b = smoothAngle(-Math.PI + 0.1, Math.PI - 0.1, 10, 0.1);
    expect(Math.abs(b)).toBeGreaterThan(Math.PI / 2);
  });

  it('smoothAngle converges toward target', () => {
    let v = 0;
    for (let i = 0; i < 120; i += 1) v = smoothAngle(v, Math.PI / 2, 8, 1 / 60);
    expect(v).toBeCloseTo(Math.PI / 2, 2);
  });
});
