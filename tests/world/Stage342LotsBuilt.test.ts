import { describe, expect, it } from 'vitest';
import { BUILDINGS } from '../../src/data/world/prenda';
import { LOT_WORLD_PLACEMENTS } from '../../src/data/world/prendaLots';

describe('Stage 3.4.2 lot buildings', () => {
  it('builds lotes 7-22 and Lote 11 cooperantes as buildings', () => {
    const ids = new Set(BUILDINGS.map((b) => b.id));
    for (let n = 7; n <= 22; n++) {
      const id = `lote-${String(n).padStart(2, '0')}`;
      if (n === 11) expect(ids.has('lote-11-predio-cooperantes')).toBe(true);
      else expect(ids.has(id)).toBe(true);
    }
  });

  it('keeps Lote 23/24 as empty lots (no conventional building)', () => {
    const ids = new Set(BUILDINGS.map((b) => b.id));
    expect(ids.has('lote-23-lote-sujo')).toBe(false);
    expect(ids.has('lote-24-lote-sujo')).toBe(false);
    const empty = LOT_WORLD_PLACEMENTS.filter((p) => p.kind === 'empty-lot');
    expect(empty.map((p) => p.lotId).sort()).toEqual(['lote-23-lote-sujo', 'lote-24-lote-sujo']);
  });

  it('gives Lote 11 a distinct larger multi-floor footprint', () => {
    const b = BUILDINGS.find((x) => x.id === 'lote-11-predio-cooperantes');
    expect(b).toBeTruthy();
    expect(b!.floors).toBeGreaterThanOrEqual(5);
    expect(b!.width).toBeGreaterThanOrEqual(30);
  });
});
