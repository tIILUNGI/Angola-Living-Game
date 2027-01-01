import { describe, expect, it } from 'vitest';
import { BUILDINGS, MAP_POIS, MARKET_STALLS } from '../../src/data/world/prenda';

describe('Stage 3.4.3 Banga Somu / Cantina Mamadu', () => {
  it('includes Cantina Mamadu as a building with entrance and Banga Somu stalls', () => {
    const cantina = BUILDINGS.find((b) => b.id === 'cantina-mamadu');
    expect(cantina).toBeTruthy();
    expect(cantina?.entrance?.interiorId).toBe('interior-cantina-mamadu');
    expect(MARKET_STALLS.filter((s) => s.id.startsWith('banga-somu-')).length).toBeGreaterThanOrEqual(6);
  });

  it('includes dense popular housing around Banga Somu (procedural-fill)', () => {
    const houses = BUILDINGS.filter((b) => b.id.startsWith('banga-somu-casa-'));
    expect(houses.length).toBeGreaterThanOrEqual(6);
    for (const h of houses) expect(h.provenance).toBe('procedural-fill');
  });

  it('exposes Banga Somu and pending landmarks on the map as procedural-fill pending', () => {
    const ids = new Set(MAP_POIS.map((p) => p.id));
    for (const id of ['poi-banga-somu','poi-cantina-mamadu','poi-igreja-metodista-redentor-do-prenda','poi-posto-15','poi-rua-do-pedrofo','poi-paixao']) {
      expect(ids.has(id)).toBe(true);
    }
    const banga = MAP_POIS.find((p) => p.id === 'poi-banga-somu');
    expect(banga?.status).toBe('pending');
    expect(banga?.provenance).toBe('procedural-fill');
  });
});
