import { describe, expect, it } from 'vitest';
import { canEnterBuilding } from '../../src/buildings/access/BuildingAccess';

describe('BuildingAccess', () => {
  it('allows public building with implemented interior', () => {
    expect(canEnterBuilding({ id: 's', kind: 'public', label: 'Super', interiorImplemented: true })).toEqual({ allowed: true });
  });

  it('allows player home when implemented', () => {
    expect(canEnterBuilding({ id: 'h', kind: 'player-home', label: 'Minha Casa', interiorImplemented: true })).toEqual({ allowed: true });
  });

  it('denies private house', () => {
    const r = canEnterBuilding({ id: 'p', kind: 'private', label: 'Casa', interiorImplemented: false });
    expect(r.allowed).toBe(false);
  });

  it('denies unimplemented interior', () => {
    const r = canEnterBuilding({ id: 'x', kind: 'public', label: 'X', interiorImplemented: false });
    expect(r.allowed).toBe(false);
  });
});
