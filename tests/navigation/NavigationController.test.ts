import { describe, expect, it } from 'vitest';
import { NavigationGrid } from '../../src/navigation/NavigationGrid';
import { DEFAULT_NAVIGATION_CONFIGURATION } from '../../src/navigation/NavigationConfiguration';
import { NavigationController } from '../../src/navigation/NavigationController';

function makeController() {
  const grid = new NavigationGrid({
    halfExtent: 60,
    boxes: [{ id: 'wall', minX: -2, maxX: 2, minZ: -15, maxZ: 10 }],
    circles: [],
    config: { ...DEFAULT_NAVIGATION_CONFIGURATION, cellSize: 2, clearance: 0.45 },
  });
  return new NavigationController(grid, { ...DEFAULT_NAVIGATION_CONFIGURATION, arrivalDistance: 1.5, rerouteDistance: 3 });
}

describe('NavigationController', () => {
  it('selects destination and computes a route', () => {
    const nav = makeController();
    const state = nav.setDestination({ x: 20, z: 0 }, { x: -20, z: 0 }, 'Ponto teste');
    expect(state.status).toBe('active');
    expect(state.destination).toEqual({ x: 20, z: 0 });
    expect(state.route.length).toBeGreaterThan(2);
    expect(state.destinationLabel).toBe('Ponto teste');
    expect(state.remainingDistance).toBeGreaterThan(0);
    expect(state.adjusted).toBe(false);
  });

  it('marks arrival and can be cancelled', () => {
    const nav = makeController();
    nav.setDestination({ x: 10, z: 20 }, { x: 9, z: 20 }, 'Chegada');
    let state = nav.update({ x: 10, z: 20 });
    expect(state.status).toBe('arrived');
    nav.cancel();
    state = nav.getState();
    expect(state.status).toBe('idle');
    expect(state.destination).toBeNull();
    expect(state.route.length).toBe(0);
    expect(state.destinationLabel).toBeNull();
    expect(state.remainingDistance).toBe(0);
  });

  it('recomputes when player deviates from route', () => {
    const nav = makeController();
    nav.setDestination({ x: 20, z: 0 }, { x: -20, z: 0 });
    const before = nav.getRoute().map((p) => ({ ...p }));
    const state = nav.update({ x: -20, z: 20 }); // far away from route
    expect(state.status === 'active' || state.status === 'blocked').toBe(true);
    expect(state.route.length).toBeGreaterThan(1);
    // route changed after recompute
    expect(JSON.stringify(state.route)).not.toBe(JSON.stringify(before));
  });
});
