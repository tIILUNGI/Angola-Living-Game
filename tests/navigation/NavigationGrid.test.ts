import { describe, expect, it } from 'vitest';
import { NavigationGrid } from '../../src/navigation/NavigationGrid';
import { DEFAULT_NAVIGATION_CONFIGURATION } from '../../src/navigation/NavigationConfiguration';

describe('NavigationGrid', () => {
  it('marks free space walkable and blocked cells inside obstacles', () => {
    const grid = new NavigationGrid({
      halfExtent: 50,
      boxes: [{ id: 'b', minX: -5, maxX: 5, minZ: -5, maxZ: 5 }],
      circles: [{ id: 'c', x: 20, z: 0, radius: 2 }],
      config: { ...DEFAULT_NAVIGATION_CONFIGURATION, cellSize: 2, clearance: 0.4 },
    });
    expect(grid.isWalkableWorld(-20, -20)).toBe(true);
    expect(grid.isWalkableWorld(0, 0)).toBe(false);
    expect(grid.isWalkableWorld(20, 0)).toBe(false);
    expect(grid.isWalkableWorld(49.9, 0)).toBe(true); // inside bounds
    expect(grid.isWalkableWorld(50.1, 0)).toBe(false); // outside bounds
  });

  it('finds nearest walkable point near an obstacle', () => {
    const grid = new NavigationGrid({
      halfExtent: 30,
      boxes: [{ id: 'b', minX: -4, maxX: 4, minZ: -4, maxZ: 4 }],
      circles: [],
      config: { ...DEFAULT_NAVIGATION_CONFIGURATION, cellSize: 2, clearance: 0.4 },
    });
    const p = grid.findNearestWalkable(0, 0);
    expect(p).not.toBeNull();
    expect(grid.isWalkableWorld(p!.x, p!.z)).toBe(true);
    expect(Math.hypot(p!.x, p!.z)).toBeGreaterThan(3);
  });
});
