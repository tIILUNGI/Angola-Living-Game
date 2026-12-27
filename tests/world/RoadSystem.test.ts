import { afterAll, describe, expect, it } from 'vitest';
import { Mesh } from 'three';
import { ROADS } from '../../src/data/world/prenda';
import { MaterialLibrary } from '../../src/environment/materials/MaterialLibrary';
import { computeRoadLayout } from '../../src/environment/roads/RoadLayout';
import { RoadSystem } from '../../src/environment/roads/RoadSystem';
import { DISTRICT_HALF_EXTENT, SIDEWALK_HEIGHT } from '../../src/world/WorldConfiguration';

const library = new MaterialLibrary();
const registered: { id: string; rect: { minX: number; maxX: number; minZ: number; maxZ: number }; height: number }[] = [];
const group = new RoadSystem(library).build(ROADS, {
  halfExtent: DISTRICT_HALF_EXTENT,
  sidewalkHeight: SIDEWALK_HEIGHT,
  registerGround: (id, rect, height) => registered.push({ id, rect, height }),
});
const layout = computeRoadLayout(ROADS, DISTRICT_HALF_EXTENT);

function findGroup(name: string) {
  const found = group.children.find((child) => child.name === name);
  expect(found, `grupo ${name}`).toBeDefined();
  return found!;
}
function meshOf(parent: { children: unknown[] }): Mesh {
  const mesh = parent.children.find((child) => (child as Mesh).isMesh) as Mesh | undefined;
  expect(mesh).toBeDefined();
  return mesh!;
}
function positionArray(mesh: Mesh): ArrayLike<number> {
  return mesh.geometry.getAttribute('position').array as ArrayLike<number>;
}
function hasVertexNear(mesh: Mesh, predicate: (x: number, y: number, z: number) => boolean): boolean {
  const array = positionArray(mesh);
  for (let i = 0; i < array.length; i += 3) if (predicate(array[i], array[i + 1], array[i + 2])) return true;
  return false;
}

afterAll(() => { group.traverse((o) => { const m = o as Mesh; if (m.isMesh) m.geometry.dispose(); }); library.dispose(); });

describe('RoadSystem — built geometry', () => {
  it('emits asphalt/sidewalk/curb geometry plus merged white and yellow marking groups', () => {
    expect(group.name).toBe('roads');
    const base = meshOf(group);
    const white = meshOf(findGroup('markings-white'));
    const yellow = meshOf(findGroup('markings-yellow'));
    expect(base.geometry.getAttribute('position').count).toBeGreaterThan(0);
    expect(white.geometry.getAttribute('position').count).toBeGreaterThan(0);
    expect(yellow.geometry.getAttribute('position').count).toBeGreaterThan(0);
  });

  it('registers ground regions for sidewalks', () => {
    expect(registered.length).toBe(layout.sidewalks.length);
    expect(registered.every((r) => r.height === SIDEWALK_HEIGHT)).toBe(true);
  });

  it('paints markings over asphalt (not floating far above)', () => {
    const white = meshOf(findGroup('markings-white'));
    const yellow = meshOf(findGroup('markings-yellow'));
    for (const mesh of [white, yellow]) {
      const pos = mesh.geometry.getAttribute('position');
      let minY = Infinity, maxY = -Infinity;
      for (let i = 0; i < pos.count; i++) { minY = Math.min(minY, pos.getY(i)); maxY = Math.max(maxY, pos.getY(i)); }
      expect(minY).toBeGreaterThan(0);
      expect(maxY).toBeLessThan(SIDEWALK_HEIGHT);
    }
  });

  it('includes white crosswalk/edge markings and yellow centre markings', () => {
    const white = meshOf(findGroup('markings-white'));
    const yellow = meshOf(findGroup('markings-yellow'));
    // some marking exists near each road centerline
    for (const road of ROADS) {
      if (!('axis' in road)) continue;
      if (road.axis === 'ns') {
        expect(hasVertexNear(yellow, (x) => Math.abs(x - road.center) < road.width / 2), `${road.id} yellow`).toBe(true);
        expect(hasVertexNear(white, (x) => Math.abs(x - road.center) < road.width / 2 + 1), `${road.id} white`).toBe(true);
      } else {
        expect(hasVertexNear(yellow, (_x, _y, z) => Math.abs(z - road.center) < road.width / 2), `${road.id} yellow`).toBe(true);
        expect(hasVertexNear(white, (_x, _y, z) => Math.abs(z - road.center) < road.width / 2 + 1), `${road.id} white`).toBe(true);
      }
    }
  });

  it('renders polyline roads as oriented segments', () => {
    const polyRoads = [
      { id: 'diag', name: 'Diagonal', points: [{ x: -20, z: -20 }, { x: 0, z: 10 }, { x: 30, z: 20 }], width: 8, sidewalkWidth: 2.5, kind: 'secondary' as const, provenance: 'approximate' as const },
    ] as const;
    const localLayout = computeRoadLayout(polyRoads, DISTRICT_HALF_EXTENT);
    const localGroup = new RoadSystem(library).build(polyRoads, { halfExtent: DISTRICT_HALF_EXTENT, sidewalkHeight: SIDEWALK_HEIGHT });
    const asphalt = meshOf(localGroup);
    expect(asphalt).toBeDefined();
    expect(localLayout.asphalt.length).toBe(2);
    expect(localLayout.sidewalks.length).toBe(4);
    asphalt.geometry.computeBoundingBox();
    const bb = asphalt.geometry.boundingBox!;
    expect(bb.min.x).toBeLessThan(-15);
    expect(bb.max.x).toBeGreaterThan(25);
    expect(bb.max.z).toBeGreaterThan(15);
    localGroup.traverse((o) => { const m = o as Mesh; if (m.isMesh) m.geometry.dispose(); });
  });

});
