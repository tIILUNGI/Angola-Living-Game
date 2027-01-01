import { describe, expect, it } from 'vitest';
import { LOT_CATALOG, MAP_LOT_CATALOG } from '../../src/data/world/prenda';

describe('Prenda lot catalog', () => {
  it('contains exactly 24 lots with unique ids', () => {
    expect(LOT_CATALOG).toHaveLength(24);
    expect(MAP_LOT_CATALOG).toHaveLength(24);
    const ids = new Set(LOT_CATALOG.map((l) => l.id));
    expect(ids.size).toBe(24);
  });

  it('keeps Lote 1-22 and marks 23/24 as Lote Sujo', () => {
    const names = LOT_CATALOG.map((l) => l.name);
    for (let i = 1; i <= 22; i++) {
      expect(names.some((n) => n.startsWith(`Lote ${i}`))).toBe(true);
    }
    const sujos = LOT_CATALOG.filter((l) => l.kind === 'lote-sujo');
    expect(sujos).toHaveLength(2);
    expect(sujos[0].id).toBe('lote-23-lote-sujo');
    expect(sujos[1].id).toBe('lote-24-lote-sujo');
    expect(sujos[0].name).toContain('Lote 23');
    expect(sujos[0].name).toContain('Lote Sujo');
    expect(sujos[1].name).toContain('Lote 24');
    expect(sujos[1].name).toContain('Lote Sujo');
  });

  it('keeps pending lots explicitly procedural-fill (no fake confirmed geography) while placing them in-world', () => {
    const pending = MAP_LOT_CATALOG.filter((l) => l.status === 'pending');
    expect(pending.length).toBeGreaterThan(0);
    for (const lot of pending) {
      // Playable placement exists, but geographic provenance remains honest.
      expect(lot.navigable).toBe(true);
      expect(typeof lot.x).toBe('number');
      expect(typeof lot.z).toBe('number');
      expect(lot.provenance).toBe('procedural-fill');
    }
  });

  it('keeps lotes 1-6 as localized approximate entries', () => {
    for (let i = 1; i <= 6; i++) {
      const lot = MAP_LOT_CATALOG.find((l) => l.id === `lote-0${i}`);
      expect(lot).toBeDefined();
      expect(lot?.navigable).toBe(true);
      expect(typeof lot?.x).toBe('number');
      expect(typeof lot?.z).toBe('number');
    }
  });
});
