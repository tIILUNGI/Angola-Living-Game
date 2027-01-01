import { describe, expect, it } from 'vitest';
import { LOT_CATALOG, MAP_LOT_CATALOG } from '../../src/data/world/prenda';
import { LOT_WORLD_PLACEMENTS, LANDMARK_WORLD_PLACEMENTS } from '../../src/data/world/prendaLots';
import { BUILDING_ACCESS_CONFIG } from '../../src/data/world/prendaBuildingConfig';

describe('Stage 3.4.1 lot/catalog preparation', () => {
  it('keeps 24 unique lots with Lote 23/24 as Lote Sujo', () => {
    expect(LOT_CATALOG).toHaveLength(24);
    expect(new Set(LOT_CATALOG.map((l) => l.id)).size).toBe(24);
    const sujo = LOT_CATALOG.filter((l) => l.kind === 'lote-sujo').map((l) => l.id).sort();
    expect(sujo).toEqual(['lote-23-lote-sujo', 'lote-24-lote-sujo']);
  });

  it('provides world placements for all 24 lots with explicit provenance', () => {
    expect(LOT_WORLD_PLACEMENTS).toHaveLength(24);
    expect(new Set(LOT_WORLD_PLACEMENTS.map((l) => l.lotId)).size).toBe(24);
    for (const p of LOT_WORLD_PLACEMENTS) {
      expect(['approximate', 'procedural-fill']).toContain(p.placementProvenance);
      expect(['approximate', 'pending']).toContain(p.geoStatus);
      expect(Number.isFinite(p.center.x)).toBe(true);
      expect(Number.isFinite(p.center.z)).toBe(true);
    }
    const l23 = LOT_WORLD_PLACEMENTS.find((l) => l.lotId === 'lote-23-lote-sujo');
    const l24 = LOT_WORLD_PLACEMENTS.find((l) => l.lotId === 'lote-24-lote-sujo');
    expect(l23?.kind).toBe('empty-lot');
    expect(l24?.kind).toBe('empty-lot');
    expect(l23?.rooftopAccess).toBe(false);
  });

  it('marks Lote 11 as Predio dos Cooperantes with rooftop access planned', () => {
    const l11 = LOT_WORLD_PLACEMENTS.find((l) => l.lotId === 'lote-11');
    expect(l11?.kind).toBe('cooperantes');
    expect(l11?.name).toContain('Cooperantes');
    expect(l11?.rooftopAccess).toBe(true);
    expect(l11?.placementProvenance).toBe('procedural-fill');
  });

  it('exposes all 24 lots on the map catalog with placement/provenance', () => {
    expect(MAP_LOT_CATALOG).toHaveLength(24);
    for (const lot of MAP_LOT_CATALOG) {
      expect(typeof lot.x).toBe('number');
      expect(typeof lot.z).toBe('number');
      expect(lot.navigable).toBe(true);
      expect(['confirmed', 'approximate', 'procedural-fill']).toContain(lot.provenance ?? 'procedural-fill');
    }
  });

  it('keeps pending landmark references configured for procedural-fill placement', () => {
    const ids = LANDMARK_WORLD_PLACEMENTS.map((l) => l.id);
    expect(ids).toContain('igreja-metodista-redentor-do-prenda');
    expect(ids).toContain('posto-15');
    expect(ids).toContain('rua-do-pedrofo');
    expect(ids).toContain('banga-somu');
    expect(ids).toContain('paixao');
    expect(ids).toContain('cantina-mamadu');
    for (const l of LANDMARK_WORLD_PLACEMENTS) {
      expect(l.placementProvenance).toBe('procedural-fill');
      expect(l.geoStatus).toBe('pending');
    }
  });

  it('defines explicit building access config', () => {
    expect(BUILDING_ACCESS_CONFIG.find((c) => c.buildingId === 'lote-11-predio-cooperantes')?.rooftopAccess).toBe(true);
  });
});
