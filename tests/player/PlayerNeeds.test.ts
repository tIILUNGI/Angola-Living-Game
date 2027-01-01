import { describe, expect, it } from 'vitest';
import { PlayerNeeds } from '../../src/player/PlayerNeeds';

describe('PlayerNeeds', () => {
  it('drains hunger/hydration and recovers energy when resting', () => {
    const needs = new PlayerNeeds();
    const before = needs.getState();
    needs.update(60, { running: false, resting: false, moving: false });
    const after = needs.getState();
    expect(after.hunger).toBeLessThan(before.hunger);
    expect(after.hydration).toBeLessThan(before.hydration);
    expect(after.energy).toBeGreaterThanOrEqual(before.energy - 0.001);
  });

  it('running drains energy and rest recovers it', () => {
    const needs = new PlayerNeeds();
    needs.update(600, { running: true, resting: false, moving: true });
    const tired = needs.getState().energy;
    needs.update(600, { running: false, resting: true, moving: false });
    const rested = needs.getState().energy;
    expect(tired).toBeLessThan(100);
    expect(rested).toBeGreaterThan(tired);
  });
});
