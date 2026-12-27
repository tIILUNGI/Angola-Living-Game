import { describe, expect, it } from 'vitest';
import {
  BUILDINGS,
  CONTAINERS,
  GROUND_PATCHES,
  KIOSK,
  LANDMARK_CATALOG,
  LOT_CATALOG,
  NEIGHBORHOOD,
  PLAYER_START,
  ROADS,
  TREES,
} from '../../src/data/world/prenda';
import { computeRoadLayout } from '../../src/environment/roads/RoadLayout';
import { DISTRICT_HALF_EXTENT, DISTRICT_SIZE } from '../../src/world/WorldConfiguration';
import {
  footprintFor,
  overlapArea,
  pointInRect,
  rectArea,
  rectInside,
  type Rect,
} from '../../src/world/WorldCoordinates';

const HALF = DISTRICT_HALF_EXTENT;
const DISTRICT: Rect = { minX: -HALF, maxX: HALF, minZ: -HALF, maxZ: HALF };
const LAYOUT = computeRoadLayout(ROADS, HALF);

function rectPairwiseOverlap(rects: readonly { id: string; rect: Rect }[]): string[] {
  const conflicts: string[] = [];
  for (let i = 0; i < rects.length; i += 1) {
    for (let j = i + 1; j < rects.length; j += 1) {
      const area = overlapArea(rects[i].rect, rects[j].rect);
      if (area > 1e-6) conflicts.push(`${rects[i].id} x ${rects[j].id} (${area.toFixed(3)} m2)`);
    }
  }
  return conflicts;
}

describe('Prenda — catalog and identity', () => {
  it('identifies the district as Prenda, Luanda, Angola with configured size', () => {
    expect(NEIGHBORHOOD.id).toBe('prenda');
    expect(NEIGHBORHOOD.name).toBe('Prenda');
    expect(NEIGHBORHOOD.city).toBe('Luanda');
    expect(NEIGHBORHOOD.country).toBe('Angola');
    expect(NEIGHBORHOOD.sizeMeters).toBe(DISTRICT_SIZE);
    expect(DISTRICT_SIZE).toBe(480);
  });

  it('contains the 24 lot references including the two Lote Sujo entries', () => {
    expect(LOT_CATALOG).toHaveLength(24);
    const ids = LOT_CATALOG.map((l) => l.id);
    expect(new Set(ids).size).toBe(24);
    for (let n = 1; n <= 22; n += 1) {
      expect(ids).toContain(`lote-${String(n).padStart(2, '0')}`);
    }
    expect(ids).toContain('lote-23-lote-sujo');
    expect(ids).toContain('lote-24-lote-sujo');
    expect(LOT_CATALOG.filter((l) => l.kind === 'lote-sujo')).toHaveLength(2);
  });

  it('includes required Prenda references in the landmark/road catalog', () => {
    const names = LANDMARK_CATALOG.map((l) => l.name);
    expect(names).toContain('Campo do Felício');
    expect(names).toContain('Hospital do Prenda');
    expect(names).toContain('Igreja Metodista da Redentor do Prenda');
    expect(names).toContain('Posto 15');
    expect(names).toContain('Rua do Pedrofo');
    expect(names).toContain('Bangaçomo');
    expect(names).toContain('Paixão');
    expect(names).toContain('Rua Engenheiro Francisco Sales de Lemos');
    expect(names).toContain('Supermercado Arreiou Prenda');
    // no fabricated coordinates for pending references
    for (const entry of [...LOT_CATALOG, ...LANDMARK_CATALOG]) {
      expect(['confirmed', 'approximate', 'pending']).toContain(entry.status);
      expect(entry.name.length).toBeGreaterThan(2);
    }
  });
});

describe('Prenda — road layout', () => {
  it('defines named roads including Rua Comandante Arguelles and Rua Eng. Francisco Sales de Lemos', () => {
    expect(ROADS.length).toBeGreaterThanOrEqual(4);
    expect(ROADS.map((r) => r.name)).toContain('Rua Comandante Arguelles');
    expect(ROADS.map((r) => r.name)).toContain('Rua Eng. Francisco Sales de Lemos');
  });

  it('produces non-overlapping asphalt/sidewalks/curbs inside the district', () => {
    expect(rectPairwiseOverlap(LAYOUT.asphalt)).toEqual([]);
    expect(rectPairwiseOverlap(LAYOUT.sidewalks)).toEqual([]);
    expect(rectPairwiseOverlap(LAYOUT.curbs)).toEqual([]);
    for (const piece of [...LAYOUT.asphalt, ...LAYOUT.sidewalks, ...LAYOUT.curbs]) {
      expect(rectInside(piece.rect, DISTRICT), piece.id).toBe(true);
    }
  });

  it('keeps sidewalks off asphalt', () => {
    for (const sidewalk of LAYOUT.sidewalks) {
      for (const asphalt of LAYOUT.asphalt) {
        expect(overlapArea(sidewalk.rect, asphalt.rect), `${sidewalk.id} x ${asphalt.id}`).toBeLessThanOrEqual(1e-9);
      }
    }
  });
});

describe('Prenda — buildings and placement', () => {
  it('places buildings inside the district with valid footprints', () => {
    expect(BUILDINGS.length).toBeGreaterThanOrEqual(8);
    for (const building of BUILDINGS) {
      const footprint = footprintFor(building.center, building.width, building.depth, building.facing);
      expect(rectInside(footprint, DISTRICT), `${building.id} outside district`).toBe(true);
      expect(rectArea(footprint)).toBeGreaterThan(40);
    }
  });

  it('has no overlapping building footprints', () => {
    const footprints = BUILDINGS.map((b) => ({ id: b.id, rect: footprintFor(b.center, b.width, b.depth, b.facing) }));
    expect(rectPairwiseOverlap(footprints)).toEqual([]);
  });

  it('keeps buildings clear of roads and sidewalks', () => {
    const clearance = [...LAYOUT.asphalt, ...LAYOUT.sidewalks, ...LAYOUT.curbs];
    for (const building of BUILDINGS) {
      const footprint = footprintFor(building.center, building.width, building.depth, building.facing);
      for (const piece of clearance) {
        expect(overlapArea(footprint, piece.rect), `${building.id} overlaps ${piece.id}`).toBeLessThanOrEqual(1e-9);
      }
    }
  });

  it('includes key named references as built landmarks', () => {
    const ids = BUILDINGS.map((b) => b.id);
    expect(ids).toContain('hospital-do-prenda');
    expect(ids).toContain('mesquita-do-prenda');
    expect(ids).toContain('supermercado-arreiou-prenda');
    expect(ids).toContain('lote-4');
    expect(ids).toContain('lote-6');
  });
});

describe('Prenda — navigation and props sanity', () => {
  it('places the player spawn on walkable ground inside district and clear of buildings', () => {
    expect(pointInRect(PLAYER_START.x, PLAYER_START.z, DISTRICT)).toBe(true);
    expect(LAYOUT.asphalt.some((piece) => pointInRect(PLAYER_START.x, PLAYER_START.z, piece.rect))).toBe(true);
    for (const building of BUILDINGS) {
      const footprint = footprintFor(building.center, building.width, building.depth, building.facing);
      expect(pointInRect(PLAYER_START.x, PLAYER_START.z, footprint), building.id).toBe(false);
    }
  });

  it('keeps trees and props inside the district and clear of building footprints', () => {
    const footprints = BUILDINGS.map((b) => footprintFor(b.center, b.width, b.depth, b.facing));
    for (const tree of TREES) {
      expect(pointInRect(tree.x, tree.z, DISTRICT), `tree ${tree.variant}`).toBe(true);
      for (const footprint of footprints) {
        expect(pointInRect(tree.x, tree.z, footprint), `tree ${tree.variant} inside building`).toBe(false);
      }
    }
    for (const container of CONTAINERS) {
      const rect: Rect = { minX: container.x - 3.2, maxX: container.x + 3.2, minZ: container.z - 1.4, maxZ: container.z + 1.4 };
      expect(rectInside(rect, DISTRICT)).toBe(true);
    }
    const kioskRect: Rect = { minX: KIOSK.x - KIOSK.width / 2, maxX: KIOSK.x + KIOSK.width / 2, minZ: KIOSK.z - KIOSK.depth / 2, maxZ: KIOSK.z + KIOSK.depth / 2 };
    expect(rectInside(kioskRect, DISTRICT)).toBe(true);
  });

  it('keeps ground patches inside district', () => {
    for (const patch of GROUND_PATCHES) {
      expect(rectInside(patch.rect, DISTRICT), patch.id).toBe(true);
    }
  });
});

