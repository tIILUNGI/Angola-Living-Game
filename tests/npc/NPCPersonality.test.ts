import { describe, expect, it } from 'vitest';
import { resolvePersonality } from '../../src/npc/NPCTypes';

describe('NPC personality resolution', () => {
  it('provides role-aware defaults', () => {
    const vendor = resolvePersonality(undefined, 'vendor');
    const elder = resolvePersonality(undefined, 'elder');
    expect(vendor.commerceInterest).toBeGreaterThan(elder.commerceInterest);
    expect(elder.restFrequency).toBeGreaterThan(vendor.restFrequency);
    expect(elder.patience).toBeGreaterThan(vendor.patience);
    expect(vendor.prefersBusyPlaces).toBeGreaterThan(0.7);
  });

  it('clamps and preserves explicit values', () => {
    const p = resolvePersonality({
      sociability: 2,
      movement: -1,
      talkativeness: 0.3,
      sitsOften: 0.4,
      commerceInterest: 0.5,
      curiosity: 0.9,
      energy: 0.1,
      patience: 0.8,
      individualActivityInterest: 0.6,
      prefersBusyPlaces: 0.2,
      restFrequency: 0.7,
      environmentAttention: 0.6,
    }, 'resident');
    expect(p.sociability).toBe(1);
    expect(p.movement).toBe(0);
    expect(p.talkativeness).toBe(0.3);
    expect(p.curiosity).toBe(0.9);
    expect(p.energy).toBe(0.1);
  });
});
