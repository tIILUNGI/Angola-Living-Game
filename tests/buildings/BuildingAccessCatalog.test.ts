import { describe, expect, it } from 'vitest';
import { BUILDINGS, WORLD_DATA } from '../../src/data/world/prenda';
import { LOT_WORLD_PLACEMENTS } from '../../src/data/world/prendaLots';
import {
  BUILDING_ACCESS_CATALOG,
  BUILDING_ACCESS_COLOR,
  BUILDING_ACCESS_LABEL,
  BUILDING_ACCESS_SHORT,
  FIRST_ROOFTOP_BUILDING_ID,
  buildBuildingAccessCatalog,
  createPrendaAccessSources,
  getBuildingAccessClass,
  type BuildingAccessClass,
} from '../../src/buildings/access/BuildingAccessCatalog';
import { resolveBuildingExterior } from '../../src/environment/buildings/BuildingEntrance';
import { createCantinaInteraction } from '../../src/world/properties/CantinaMamadou';
import { LOTE11_ROOFTOP, createLote11RooftopInteraction } from '../../src/world/properties/Lote11Rooftop';
import { createPlayerHomeInteraction } from '../../src/world/properties/PlayerHome';
import { createSupermarketInteraction } from '../../src/world/properties/PublicBuildings';

const ALL_CLASSES: readonly BuildingAccessClass[] = [
  'accessible',
  'rooftop-access',
  'interior-access',
  'restricted',
  'landmark',
];

describe('BuildingAccessCatalog — real access audit', () => {
  it('classifies only the three real interiors as interior-access', () => {
    const interiors = BUILDING_ACCESS_CATALOG.entries
      .filter((entry) => entry.accessClass === 'interior-access')
      .map((entry) => entry.buildingId)
      .sort();
    expect(interiors).toEqual([
      'cantina-mamadu',
      'minha-casa',
      'supermercado-arreiou-prenda',
    ]);
  });

  it('identifies Lote 11 (Prédio dos Cooperantes) as the first and only rooftop access', () => {
    expect(FIRST_ROOFTOP_BUILDING_ID).toBe('lote-11-predio-cooperantes');
    const rooftop = BUILDING_ACCESS_CATALOG.entries.filter((entry) => entry.accessClass === 'rooftop-access');
    expect(rooftop).toHaveLength(1);
    expect(rooftop[0].buildingId).toBe(FIRST_ROOFTOP_BUILDING_ID);
    expect(rooftop[0].accessLabel).toBe(BUILDING_ACCESS_LABEL['rooftop-access']);
    expect(rooftop[0].detail.toLowerCase()).toContain('terraço');
    expect(rooftop[0].detail.toLowerCase()).toContain('1.º edifício');

    // Real-world corroboration: only Lote 11 has rooftopAccess in the lot data,
    // it is built, and it is the only building with a physical staircase/deck.
    const lotRooftops = LOT_WORLD_PLACEMENTS.filter((lot) => lot.rooftopAccess).map((lot) => lot.lotId);
    expect(lotRooftops).toEqual(['lote-11']);
    const building = BUILDINGS.find((b) => b.id === FIRST_ROOFTOP_BUILDING_ID);
    expect(building).toBeTruthy();
    expect(building!.floors).toBeGreaterThanOrEqual(5);
    expect((WORLD_DATA.staircases ?? []).map((s) => s.id)).toEqual(['lote-11-rooftop-stairs']);
  });

  it('classifies reference landmarks without inventing player access', () => {
    const landmarks = BUILDING_ACCESS_CATALOG.entries
      .filter((entry) => entry.accessClass === 'landmark')
      .map((entry) => entry.buildingId)
      .sort();
    expect(landmarks).toEqual(['hospital-do-prenda', 'mesquita-do-prenda']);
    for (const entry of BUILDING_ACCESS_CATALOG.entries.filter((e) => e.accessClass === 'landmark')) {
      expect(entry.interiorId).toBeUndefined();
      expect(entry.detail.toLowerCase()).toContain('sem acesso');
    }
  });

  it('does not advertise public/accessible access without a real implemented access', () => {
    // No building currently exposes a public walk-in access that is not an
    // interior or the Lote 11 rooftop.
    expect(BUILDING_ACCESS_CATALOG.entries.filter((entry) => entry.accessClass === 'accessible')).toEqual([]);
  });

  it('marks every other building as restricted', () => {
    const nonRestricted = new Set(BUILDING_ACCESS_CATALOG.entries.map((entry) => entry.buildingId));
    const restricted = BUILDINGS.filter((b) => !nonRestricted.has(b.id));
    expect(restricted.length).toBeGreaterThan(50);
    for (const building of restricted) {
      expect(getBuildingAccessClass(BUILDING_ACCESS_CATALOG, building.id), building.id).toBe('restricted');
    }
    expect(getBuildingAccessClass(BUILDING_ACCESS_CATALOG, 'does-not-exist')).toBe('restricted');
  });

  it('derives every entry from a real building and real gameplay interaction anchor', () => {
    const home = createPlayerHomeInteraction();
    const market = createSupermarketInteraction();
    const cantina = createCantinaInteraction();
    const rooftop = createLote11RooftopInteraction();
    const buildingsById = new Map(BUILDINGS.map((b) => [b.id, b]));

    expect(BUILDING_ACCESS_CATALOG.entries).toHaveLength(6);
    for (const entry of BUILDING_ACCESS_CATALOG.entries) {
      const building = buildingsById.get(entry.buildingId);
      expect(building, entry.buildingId).toBeTruthy();
      expect(entry.name).toBe(building!.name);
      expect(entry.buildingX).toBe(building!.center.x);
      expect(entry.buildingZ).toBe(building!.center.z);
      expect(entry.accessLabel).toBe(BUILDING_ACCESS_LABEL[entry.accessClass]);
      expect(entry.detail.length).toBeGreaterThan(8);
      expect(entry.navigable).toBe(true);
      expect(Number.isFinite(entry.x) && Number.isFinite(entry.z)).toBe(true);
      // Any interior access must point at an implemented building entrance.
      if (entry.accessClass === 'interior-access') {
        expect(entry.interiorId).toBe(building!.entrance?.interiorId);
        expect(entry.interiorId).toBeTruthy();
      }
    }

    // Interior anchors are the real interaction points used by the game.
    const byBuilding = BUILDING_ACCESS_CATALOG.byBuildingId;
    const homeEntry = byBuilding.get('minha-casa')!;
    expect([homeEntry.x, homeEntry.z]).toEqual([home.x, home.z]);
    expect(homeEntry.interiorId).toBe(home.interiorId);
    const marketEntry = byBuilding.get('supermercado-arreiou-prenda')!;
    expect([marketEntry.x, marketEntry.z]).toEqual([market.x, market.z]);
    expect(marketEntry.interiorId).toBe(market.interiorId);
    const cantinaEntry = byBuilding.get('cantina-mamadu')!;
    expect([cantinaEntry.x, cantinaEntry.z]).toEqual([cantina.x, cantina.z]);
    expect(cantinaEntry.interiorId).toBe(cantina.interiorId);

    // Rooftop anchor is the Lote 11 stair access point shared with gameplay.
    const roofEntry = byBuilding.get(FIRST_ROOFTOP_BUILDING_ID)!;
    expect(roofEntry.interiorId).toBeUndefined();
    expect(roofEntry.x).toBe(LOTE11_ROOFTOP.stairX);
    expect(roofEntry.z).toBe(LOTE11_ROOFTOP.stairZ);
    expect(roofEntry.x).toBe(rooftop.x);
    expect(roofEntry.z).toBe(rooftop.z);

    // Landmark anchors are the visible front doors of those buildings.
    for (const id of ['hospital-do-prenda', 'mesquita-do-prenda']) {
      const entry = byBuilding.get(id)!;
      const building = buildingsById.get(id)!;
      const exterior = resolveBuildingExterior(building);
      expect(entry.x).toBe(exterior.door.x);
      expect(entry.z).toBe(exterior.door.z);
    }
  });

  it('never creates access for a building that is not built (no invented entries)', () => {
    const empty = buildBuildingAccessCatalog([], [
      {
        id: 'ghost',
        buildingId: 'ghost-building',
        accessClass: 'interior-access',
        detail: 'invented',
        x: 0,
        z: 0,
      },
    ]);
    expect(empty.entries).toEqual([]);
    expect(empty.byId.size).toBe(0);
    expect(empty.byBuildingId.size).toBe(0);
    expect(getBuildingAccessClass(empty, 'ghost-building')).toBe('restricted');
  });

  it('keeps the source list in sync with the catalog and provides labels/colors for all classes', () => {
    const sources = createPrendaAccessSources(BUILDINGS);
    expect(sources.map((s) => s.buildingId)).toEqual(BUILDING_ACCESS_CATALOG.entries.map((e) => e.buildingId));
    expect(sources.map((s) => s.accessClass)).toEqual(BUILDING_ACCESS_CATALOG.entries.map((e) => e.accessClass));
    for (const cls of ALL_CLASSES) {
      expect(BUILDING_ACCESS_LABEL[cls].length).toBeGreaterThan(3);
      expect(BUILDING_ACCESS_SHORT[cls].length).toBeGreaterThan(2);
      expect(BUILDING_ACCESS_COLOR[cls]).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });
});
