import { describe, expect, it } from 'vitest';
import {
  BENCHES,
  BOLLARDS,
  BUILDINGS,
  CONTAINERS,
  KIOSK,
  LAMPS,
  MARKET_STALLS,
  NEIGHBORHOOD,
  PLANTERS,
  PROPERTY_WALLS,
  ROADS,
  SHRUBS,
  TREES,
  WORLD_DATA,
} from '../../src/data/world/prenda';
import { pointInExpandedRect } from '../../src/data/world/prendaUrbanism';
import { BUILDING_ACCESS_CATALOG } from '../../src/buildings/access/BuildingAccessCatalog';
import { resolveBuildingExterior } from '../../src/environment/buildings/BuildingEntrance';
import {
  computeRoadLayout,
  isPolylineRoad,
  type AxisRoadDefinition,
} from '../../src/environment/roads/RoadLayout';
import { LOTE11_ROOFTOP } from '../../src/world/properties/Lote11Rooftop';
import { expandRect, pointInRect, type Rect } from '../../src/world/WorldCoordinates';

const HALF = NEIGHBORHOOD.sizeMeters / 2;
const LAYOUT = computeRoadLayout(ROADS, HALF);

interface Zone {
  readonly id: string;
  readonly rect: Rect;
}

const CORRIDORS: readonly Zone[] = [...LAYOUT.asphalt, ...LAYOUT.sidewalks, ...LAYOUT.curbs].map(
  (piece) => ({ id: piece.id, rect: piece.rect }),
);
const ASPHALT: readonly Zone[] = LAYOUT.asphalt.map((piece) => ({ id: piece.id, rect: piece.rect }));

/**
 * Crosswalk zones mirror RoadSystem.addIntersectionMarkings: at every N-S x E-W
 * intersection each arm gets a 3.0 m deep zebra crossing set 0.4 m outside the
 * crossing street's carriageway, spanning (road.width - 1.0) m across the road.
 */
function buildCrossingZones(): Zone[] {
  const nsRoads = ROADS.filter((r): r is AxisRoadDefinition => !isPolylineRoad(r) && r.axis === 'ns');
  const ewRoads = ROADS.filter((r): r is AxisRoadDefinition => !isPolylineRoad(r) && r.axis === 'ew');
  const CROSS_LENGTH = 3.0;
  const CROSS_OFFSET = 0.4;
  const zones: Zone[] = [];
  for (const ns of nsRoads) {
    for (const ew of ewRoads) {
      for (const arm of [-1, 1] as const) {
        // Crossing the N-S carriageway: north/south arm of the E-W road.
        const nearZ = ew.center + arm * (ew.width / 2 + CROSS_OFFSET);
        const z0 = Math.min(nearZ, nearZ + arm * CROSS_LENGTH);
        const spanNs = ns.width - 1.0;
        zones.push({
          id: `crossing-${ns.id}-x-${ew.id}-arm${arm < 0 ? 'n' : 's'}`,
          rect: {
            minX: ns.center - spanNs / 2,
            maxX: ns.center + spanNs / 2,
            minZ: z0,
            maxZ: z0 + CROSS_LENGTH,
          },
        });
        // Crossing the E-W carriageway: west/east arm of the N-S road.
        const nearX = ns.center + arm * (ns.width / 2 + CROSS_OFFSET);
        const x0 = Math.min(nearX, nearX + arm * CROSS_LENGTH);
        const spanEw = ew.width - 1.0;
        zones.push({
          id: `crossing-${ew.id}-z-${ns.id}-arm${arm < 0 ? 'w' : 'e'}`,
          rect: {
            minX: x0,
            maxX: x0 + CROSS_LENGTH,
            minZ: ew.center - spanEw / 2,
            maxZ: ew.center + spanEw / 2,
          },
        });
      }
    }
  }
  return zones;
}

const CROSSINGS = buildCrossingZones();

function rectsOverlap(a: Rect, b: Rect, eps = 1e-6): boolean {
  return a.minX < b.maxX - eps && a.maxX > b.minX + eps && a.minZ < b.maxZ - eps && a.maxZ > b.minZ + eps;
}

/** Conservative axis-aligned bounds of a rotated box (rotation around Y). */
function orientedRect(cx: number, cz: number, width: number, depth: number, rotation: number): Rect {
  const c = Math.abs(Math.cos(rotation));
  const s = Math.abs(Math.sin(rotation));
  const hx = (width * c + depth * s) / 2;
  const hz = (width * s + depth * c) / 2;
  return { minX: cx - hx, maxX: cx + hx, minZ: cz - hz, maxZ: cz + hz };
}

function segmentBounds(from: { x: number; z: number }, to: { x: number; z: number }): Rect {
  return {
    minX: Math.min(from.x, to.x),
    maxX: Math.max(from.x, to.x),
    minZ: Math.min(from.z, to.z),
    maxZ: Math.max(from.z, to.z),
  };
}

function distancePointSegment(
  px: number,
  pz: number,
  from: { x: number; z: number },
  to: { x: number; z: number },
): number {
  // All wall segments are axis-aligned; clamp the point to the segment box.
  const cx = Math.min(Math.max(px, Math.min(from.x, to.x)), Math.max(from.x, to.x));
  const cz = Math.min(Math.max(pz, Math.min(from.z, to.z)), Math.max(from.z, to.z));
  return Math.hypot(px - cx, pz - cz);
}

interface FurniturePiece {
  readonly id: string;
  readonly rect: Rect;
}

/** Static street furniture footprints (same sizes as the PropSystem meshes/colliders). */
function furniturePieces(): FurniturePiece[] {
  return [
    ...BENCHES.map((b, i) => ({
      id: `bench-${i}@${b.x},${b.z}`,
      rect: orientedRect(b.x, b.z, 1.72, 0.52, b.rotation),
    })),
    ...PLANTERS.map((p, i) => ({
      id: `planter-${i}@${p.x},${p.z}`,
      rect: { minX: p.x - p.width / 2, maxX: p.x + p.width / 2, minZ: p.z - p.depth / 2, maxZ: p.z + p.depth / 2 },
    })),
    ...BOLLARDS.map((b, i) => ({
      id: `bollard-${i}@${b.x},${b.z}`,
      rect: { minX: b.x - 0.22, maxX: b.x + 0.22, minZ: b.z - 0.22, maxZ: b.z + 0.22 },
    })),
    ...MARKET_STALLS.map((s) => ({
      id: `stall-${s.id}`,
      rect: orientedRect(s.x, s.z, s.width, s.depth, s.rotation),
    })),
    {
      id: 'kiosk',
      rect: orientedRect(KIOSK.x, KIOSK.z, KIOSK.width, KIOSK.depth, KIOSK.rotation),
    },
    ...CONTAINERS.map((c, i) => ({
      id: `container-${i}@${c.x},${c.z}`,
      rect: orientedRect(c.x, c.z, 6.0, 2.4, c.rotation),
    })),
  ];
}

describe('Prenda — urban obstacles', () => {
  it('keeps trees and shrubs off carriageways, sidewalks, curbs and crosswalks', () => {
    const hits: string[] = [];
    for (const tree of TREES) {
      for (const piece of CORRIDORS) {
        if (pointInRect(tree.x, tree.z, piece.rect)) {
          hits.push(`tree(${tree.x},${tree.z}) on ${piece.id}`);
        }
      }
      for (const zone of CROSSINGS) {
        if (pointInRect(tree.x, tree.z, zone.rect)) {
          hits.push(`tree(${tree.x},${tree.z}) on ${zone.id}`);
        }
      }
    }
    for (const shrub of SHRUBS) {
      for (const piece of CORRIDORS) {
        if (pointInRect(shrub.x, shrub.z, piece.rect)) {
          hits.push(`shrub(${shrub.x},${shrub.z}) on ${piece.id}`);
        }
      }
      for (const zone of CROSSINGS) {
        if (pointInRect(shrub.x, shrub.z, zone.rect)) {
          hits.push(`shrub(${shrub.x},${shrub.z}) on ${zone.id}`);
        }
      }
    }
    expect(hits).toEqual([]);
    // Relocation only: urban vegetation is preserved, not removed.
    expect(TREES.length).toBeGreaterThanOrEqual(30);
    expect(SHRUBS.length).toBeGreaterThanOrEqual(13);
  });

  it('clears the four-crosswalk crossroads and keeps the relocated trees on nearby free ground', () => {
    const crossroads = CROSSINGS.filter(
      (zone) => zone.id.includes('via-local-poente') && zone.id.includes('via-local-norte-1'),
    );
    // via-local-poente x via-local-norte-1 has four pedestrian crossings.
    expect(crossroads).toHaveLength(4);
    for (const zone of crossroads) {
      expect(zone.rect.minX < zone.rect.maxX && zone.rect.minZ < zone.rect.maxZ, zone.id).toBe(true);
      const blocking = TREES.filter((t) => pointInRect(t.x, t.z, expandRect(zone.rect, 1.0)));
      expect(blocking, `${zone.id} blocked by tree`).toEqual([]);
    }
    // Nothing stands on the crossroads carriageway or its crossings.
    expect(TREES.filter((t) => Math.hypot(t.x - 160, t.z + 190) < 6)).toEqual([]);

    // Regression anchors: the palm that stood in the middle of the crossroads
    // (160,-190) and the tree on via-local-nascente (80,-170) are gone from the
    // roadway and were moved to nearby free verges, not deleted.
    expect(TREES.some((t) => t.x === 160 && t.z === -190)).toBe(false);
    expect(TREES.some((t) => t.x === 80 && t.z === -170)).toBe(false);
    expect(TREES.some((t) => t.x === 84 && t.z === -172)).toBe(true);
    expect(TREES.some((t) => t.x === 155 && t.z === -183.5)).toBe(true);
  });

  it('keeps lamps off carriageways and crosswalks', () => {
    const hits: string[] = [];
    for (const lamp of LAMPS) {
      const radius = lamp.style === 'plaza' ? 0.3 : 0.28;
      for (const piece of ASPHALT) {
        if (pointInExpandedRect(lamp.x, lamp.z, piece.rect, radius - 1e-3)) {
          hits.push(`lamp(${lamp.x},${lamp.z}) base on ${piece.id}`);
        }
      }
      for (const zone of CROSSINGS) {
        if (pointInExpandedRect(lamp.x, lamp.z, zone.rect, radius)) {
          hits.push(`lamp(${lamp.x},${lamp.z}) base on ${zone.id}`);
        }
      }
    }
    expect(hits).toEqual([]);
    // The three lamps removed from the middle of the carriageway now stand on
    // the curb-side edge of the adjacent sidewalk (still present, not deleted).
    for (const [x, z] of [
      [-55, -6.55],
      [-25, -6.55],
      [-180, 171.45],
    ] as const) {
      expect(LAMPS.some((lamp) => lamp.x === x && Math.abs(lamp.z - z) < 0.25), `lamp ${x},${z}`).toBe(true);
    }
  });

  it('clips every property wall and gate so none crosses a road corridor or crosswalk', () => {
    const hits: string[] = [];
    let segments = 0;
    let gates = 0;
    for (const wall of PROPERTY_WALLS) {
      const pieces = [
        ...wall.segments.map((seg) => ({ kind: 'wall' as const, from: seg.from, to: seg.to })),
        ...wall.gates.map((gate) => ({ kind: 'gate' as const, from: gate.from, to: gate.to })),
      ];
      for (const piece of pieces) {
        const bounds = segmentBounds(piece.from, piece.to);
        const length = Math.max(bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ);
        if (length < 0.1) {
          hits.push(`${wall.id} ${piece.kind} degenerate (${length.toFixed(3)} m)`);
        }
        if (piece.kind === 'wall') segments += 1;
        else gates += 1;
        for (const corridor of CORRIDORS) {
          if (rectsOverlap(bounds, corridor.rect)) {
            hits.push(`${wall.id} ${piece.kind} (${piece.from.x},${piece.from.z})->(${piece.to.x},${piece.to.z}) x ${corridor.id}`);
          }
        }
        for (const zone of CROSSINGS) {
          if (rectsOverlap(bounds, zone.rect)) {
            hits.push(`${wall.id} ${piece.kind} (${piece.from.x},${piece.from.z})->(${piece.to.x},${piece.to.z}) x ${zone.id}`);
          }
        }
      }
    }
    expect(hits).toEqual([]);
    // Walls and gates still exist elsewhere; clipping only removed road conflicts.
    expect(segments).toBeGreaterThan(20);
    expect(gates).toBeGreaterThan(5);
  });

  it('keeps street furniture, stalls, kiosk and containers off carriageways, sidewalks and crosswalks', () => {
    const hits: string[] = [];
    for (const item of furniturePieces()) {
      for (const corridor of CORRIDORS) {
        if (rectsOverlap(item.rect, corridor.rect)) {
          hits.push(`${item.id} x ${corridor.id}`);
        }
      }
      for (const zone of CROSSINGS) {
        if (rectsOverlap(item.rect, zone.rect)) {
          hits.push(`${item.id} x ${zone.id}`);
        }
      }
    }
    expect(hits).toEqual([]);
  });

  it('keeps the Lote 11 rooftop stairs and every access anchor off the carriageway', () => {
    const stairs = WORLD_DATA.staircases ?? [];
    const lote11 = stairs.find((st) => st.id === 'lote-11-rooftop-stairs');
    expect(lote11).toBeTruthy();

    const stairHits: string[] = [];
    for (const st of stairs) {
      // PropSystem.buildStaircases: stepW=1.4, stepD=0.32 per step.
      const rect = orientedRect(st.x, st.z, 1.4, (st.steps ?? 8) * 0.32, st.rotation);
      for (const corridor of CORRIDORS) {
        if (rectsOverlap(rect, corridor.rect)) stairHits.push(`${st.id} x ${corridor.id}`);
      }
      for (const zone of CROSSINGS) {
        if (rectsOverlap(rect, zone.rect)) stairHits.push(`${st.id} x ${zone.id}`);
      }
    }
    expect(stairHits).toEqual([]);

    // The rooftop interaction anchor and the descent point sit in the same
    // clear north strip of the Lote 11 plot, clear of asphalt and crosswalks.
    for (const [label, x, z] of [
      ['rooftop anchor', LOTE11_ROOFTOP.stairX, LOTE11_ROOFTOP.stairZ],
      ['rooftop ground', LOTE11_ROOFTOP.ground.x, LOTE11_ROOFTOP.ground.z],
    ] as const) {
      expect(
        [...CORRIDORS, ...CROSSINGS].some((zone) => pointInRect(x, z, zone.rect)),
        `${label} (${x},${z}) on a road corridor`,
      ).toBe(false);
    }
    // Interaction anchor sits just outside the staircase footprint at its foot,
    // and the staircase is within the interaction radius (1.5 m).
    const meshRect = orientedRect(lote11!.x, lote11!.z, 1.4, (lote11!.steps ?? 8) * 0.32, lote11!.rotation);
    const gapX = Math.max(meshRect.minX - LOTE11_ROOFTOP.stairX, 0, LOTE11_ROOFTOP.stairX - meshRect.maxX);
    const gapZ = Math.max(meshRect.minZ - LOTE11_ROOFTOP.stairZ, 0, LOTE11_ROOFTOP.stairZ - meshRect.maxZ);
    const anchorToMesh = Math.hypot(gapX, gapZ);
    expect(anchorToMesh).toBeGreaterThan(0);
    expect(anchorToMesh).toBeLessThanOrEqual(LOTE11_ROOFTOP.radius);
    expect(LOTE11_ROOFTOP.radius).toBe(1.5);
    // After descending, the landing spot sits beyond the interaction radius so
    // the climb prompt does not re-arm immediately behind the player.
    const landingToAnchor = Math.hypot(
      LOTE11_ROOFTOP.ground.x - LOTE11_ROOFTOP.stairX,
      LOTE11_ROOFTOP.ground.z - LOTE11_ROOFTOP.stairZ,
    );
    expect(landingToAnchor).toBeGreaterThan(LOTE11_ROOFTOP.radius);

    // The stairs are reachable on foot: from the public sidewalk of
    // via-local-poente (x=156.3..157.5) the player can walk west across the
    // open strip north of the plot wall, round the staircase and reach the
    // interaction anchor at its foot. Sample the path and require clearance
    // (player radius + margin) from every solid obstacle.
    const z = lote11!.z;
    const route: readonly { x: number; z: number }[] = [
      { x: 156.6, z: z - 1.6 }, // on the sidewalk
      { x: 156.0, z: z - 1.6 },
      { x: 145.0, z: z - 1.6 },
      { x: LOTE11_ROOFTOP.stairX, z: LOTE11_ROOFTOP.stairZ },
      { x: LOTE11_ROOFTOP.ground.x, z: LOTE11_ROOFTOP.ground.z },
    ];
    const CLEARANCE = 0.45;
    const pathHits: string[] = [];
    const furniture = furniturePieces();
    const stairColliders = stairs.map((st) => ({
      id: st.id,
      rect: orientedRect(st.x, st.z, 1.4 + 0.2, (st.steps ?? 8) * 0.32 + 0.2, st.rotation),
    }));
    for (let i = 0; i + 1 < route.length; i += 1) {
      const a = route[i];
      const b = route[i + 1];
      const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.1));
      for (let s = 0; s <= steps; s += 1) {
        const px = a.x + ((b.x - a.x) * s) / steps;
        const pz = a.z + ((b.z - a.z) * s) / steps;
        const at = `(${px.toFixed(2)},${pz.toFixed(2)})`;
        const probe: Rect = {
          minX: px - CLEARANCE,
          maxX: px + CLEARANCE,
          minZ: pz - CLEARANCE,
          maxZ: pz + CLEARANCE,
        };
        // Walking on/off the sidewalk edge is expected; only solid props and
        // walls matter for the path.
        for (const tree of TREES) {
          if (Math.hypot(tree.x - px, tree.z - pz) < CLEARANCE + 0.3) pathHits.push(`${at} tree(${tree.x},${tree.z})`);
        }
        for (const lamp of LAMPS) {
          const radius = lamp.style === 'plaza' ? 0.3 : 0.28;
          if (Math.hypot(lamp.x - px, lamp.z - pz) < CLEARANCE + radius) pathHits.push(`${at} lamp(${lamp.x},${lamp.z})`);
        }
        for (const item of [...furniture, ...stairColliders]) {
          if (rectsOverlap(probe, item.rect)) pathHits.push(`${at} ${item.id}`);
        }
        for (const wall of PROPERTY_WALLS) {
          for (const seg of wall.segments) {
            if (distancePointSegment(px, pz, seg.from, seg.to) < CLEARANCE) {
              pathHits.push(`${at} wall ${wall.id} (${seg.from.x},${seg.from.z})->(${seg.to.x},${seg.to.z})`);
            }
          }
        }
      }
    }
    expect(pathHits).toEqual([]);

    const anchorHits: string[] = [];
    for (const entry of BUILDING_ACCESS_CATALOG.entries) {
      for (const zone of [...ASPHALT, ...CROSSINGS]) {
        if (pointInRect(entry.x, entry.z, zone.rect)) {
          anchorHits.push(`${entry.id} (${entry.x},${entry.z}) on ${zone.id}`);
        }
      }
    }
    expect(anchorHits).toEqual([]);
  });

  it('keeps enterable-building doors and approaches clear of props and walls', () => {
    const enterable = BUILDINGS.filter((b) => b.entrance?.interiorId);
    expect(enterable.length).toBeGreaterThanOrEqual(3);

    const hits: string[] = [];
    const furniture = furniturePieces();
    for (const building of enterable) {
      const ext = resolveBuildingExterior(building);
      for (const [label, point] of [
        ['door', ext.door],
        ['approach', ext.approach],
        ['exit', ext.exitPoint],
      ] as const) {
        for (const zone of [...ASPHALT, ...CROSSINGS]) {
          if (pointInRect(point.x, point.z, zone.rect)) {
            hits.push(`${building.id} ${label} (${point.x},${point.z}) on ${zone.id}`);
          }
        }
      }

      // Doorstep clearance: no trunk, lamp base, furniture footprint or plot
      // wall may block the interaction/approach spot in front of the door.
      const clearance = 0.8;
      const box: Rect = {
        minX: ext.approach.x - clearance,
        maxX: ext.approach.x + clearance,
        minZ: ext.approach.z - clearance,
        maxZ: ext.approach.z + clearance,
      };
      for (const tree of TREES) {
        if (Math.hypot(tree.x - ext.approach.x, tree.z - ext.approach.z) < clearance + 0.35) {
          hits.push(`${building.id} approach blocked by tree(${tree.x},${tree.z})`);
        }
      }
      for (const lamp of LAMPS) {
        const radius = lamp.style === 'plaza' ? 0.3 : 0.28;
        if (Math.hypot(lamp.x - ext.approach.x, lamp.z - ext.approach.z) < clearance + radius) {
          hits.push(`${building.id} approach blocked by lamp(${lamp.x},${lamp.z})`);
        }
      }
      for (const item of furniture) {
        if (rectsOverlap(box, item.rect)) {
          hits.push(`${building.id} approach blocked by ${item.id}`);
        }
      }
      for (const wall of PROPERTY_WALLS) {
        for (const seg of wall.segments) {
          if (distancePointSegment(ext.approach.x, ext.approach.z, seg.from, seg.to) < 0.7) {
            hits.push(`${building.id} approach blocked by wall ${wall.id}`);
          }
        }
      }
    }
    expect(hits).toEqual([]);
  });
});
