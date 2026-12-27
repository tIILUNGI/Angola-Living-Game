import { describe, expect, it } from 'vitest';
import { resolveBuildingExterior, findBuilding } from '../../src/environment/buildings/BuildingEntrance';
import { footprintFor } from '../../src/world/WorldCoordinates';
import { BUILDINGS, LANDMARK_CATALOG, MAP_LOT_CATALOG, MAP_POIS } from '../../src/data/world/prenda';

function pointInFootprint(x: number, z: number, def: (typeof BUILDINGS)[number]): boolean {
  const fp = footprintFor(def.center, def.width, def.depth, def.facing);
  return x >= fp.minX && x <= fp.maxX && z >= fp.minZ && z <= fp.maxZ;
}

describe('Prenda Stage 3.3.1 anchors', () => {
  it('keeps key interactive building exits outside their own footprint', () => {
    for (const id of ['minha-casa', 'supermercado-arreiou-prenda']) {
      const def = findBuilding(BUILDINGS, id);
      const exterior = resolveBuildingExterior(def);
      expect(pointInFootprint(exterior.exitPoint.x, exterior.exitPoint.z, def)).toBe(false);
      // Exit is further out than the door along the approach axis.
      expect(exterior.exitPoint.x !== exterior.door.x || exterior.exitPoint.z !== exterior.door.z).toBe(true);
    }
  });

  it('marks POI provenance and keeps pending references explicit', () => {
    const byId = new Map(MAP_POIS.map((p) => [p.id, p]));
    expect(byId.get('poi-minha-casa')?.provenance).toBe('procedural-fill');
    expect(byId.get('poi-hospital-do-prenda')?.provenance).toBe('approximate');
    expect(byId.get('poi-supermercado-arreiou-prenda')?.status).toBe('pending');
    expect(byId.get('poi-supermercado-arreiou-prenda')?.provenance).toBe('procedural-fill');

    const pendingLots = MAP_LOT_CATALOG.filter((l) => l.status === 'pending');
    expect(pendingLots).toHaveLength(18); // lotes 7-22, 23, 24
    const pendingLandmarks = LANDMARK_CATALOG.filter((l) => l.status === 'pending');
    expect(pendingLandmarks.length).toBeGreaterThanOrEqual(4);
  });
});
