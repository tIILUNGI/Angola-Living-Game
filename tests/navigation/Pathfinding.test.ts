import { describe, expect, it } from 'vitest';
import { NavigationGrid } from '../../src/navigation/NavigationGrid';
import { DEFAULT_NAVIGATION_CONFIGURATION } from '../../src/navigation/NavigationConfiguration';
import { findPath } from '../../src/navigation/Pathfinding';

function pointBlocked(point: { x: number; z: number }, boxes: Array<{ minX: number; maxX: number; minZ: number; maxZ: number }>, clearance: number): boolean {
  return boxes.some((box) => point.x >= box.minX - clearance && point.x <= box.maxX + clearance && point.z >= box.minZ - clearance && point.z <= box.maxZ + clearance);
}

describe('Pathfinding', () => {
  it('finds a path around an obstacle without crossing it', () => {
    const boxes = [{ id: 'wall', minX: -2, maxX: 2, minZ: -20, maxZ: 10 }];
    const grid = new NavigationGrid({
      halfExtent: 40,
      boxes,
      circles: [],
      config: { ...DEFAULT_NAVIGATION_CONFIGURATION, cellSize: 2, clearance: 0.5 },
    });
    const path = findPath(grid, { x: -10, z: 0 }, { x: 10, z: 0 });
    expect(path).not.toBeNull();
    expect(path!.length).toBeGreaterThanOrEqual(2);
    expect(path![0].x).toBeLessThan(0);
    expect(path![path!.length - 1].x).toBeGreaterThan(0);
    for (const p of path!) {
      expect(pointBlocked(p, boxes, 0.5)).toBe(false);
    }
  });

  it('returns null when destination is unreachable', () => {
    const boxes = [
      { id: 'n', minX: -10, maxX: 10, minZ: -10, maxZ: -9 },
      { id: 's', minX: -10, maxX: 10, minZ: 9, maxZ: 10 },
      { id: 'w', minX: -10, maxX: -9, minZ: -10, maxZ: 10 },
      { id: 'e', minX: 9, maxX: 10, minZ: -10, maxZ: 10 },
    ];
    const grid = new NavigationGrid({
      halfExtent: 20,
      boxes,
      circles: [],
      config: { ...DEFAULT_NAVIGATION_CONFIGURATION, cellSize: 2, clearance: 0.4 },
    });
    const path = findPath(grid, { x: -15, z: -15 }, { x: 0, z: 0 });
    expect(path).toBeNull();
  });
});
