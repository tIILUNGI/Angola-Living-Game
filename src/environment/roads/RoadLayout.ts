import type { Rect } from '../../world/WorldCoordinates';

export type RoadAxis = 'ns' | 'ew';
export type RoadKind = 'main' | 'secondary';

export type RoadProvenance = 'confirmed' | 'approximate' | 'procedural-fill';

export interface RoadPoint {
  readonly x: number;
  readonly z: number;
}

/** Legacy axis-aligned full-span road (kept for compatibility). */
export interface AxisRoadDefinition {
  readonly id: string;
  readonly name: string;
  readonly axis: RoadAxis;
  readonly center: number;
  /** Asphalt width (metres). */
  readonly width: number;
  /** Sidewalk width on each side (metres). */
  readonly sidewalkWidth: number;
  readonly kind: RoadKind;
  readonly provenance?: RoadProvenance;
}

/** Arbitrary road polyline (supports real traced roads/curves approximated as segments). */
export interface PolylineRoadDefinition {
  readonly id: string;
  readonly name: string;
  /** Two or more world points (metres), in order. */
  readonly points: readonly [RoadPoint, RoadPoint, ...RoadPoint[]];
  readonly width: number;
  readonly sidewalkWidth: number;
  readonly kind: RoadKind;
  readonly provenance?: RoadProvenance;
  /** Draw dashed center line (default true for secondary). */
  readonly dashedCenter?: boolean;
}

export type RoadDefinition = AxisRoadDefinition | PolylineRoadDefinition;

export function isPolylineRoad(road: RoadDefinition): road is PolylineRoadDefinition {
  return Array.isArray((road as PolylineRoadDefinition).points);
}

export function axisRoadToPolyline(road: AxisRoadDefinition, halfExtent: number): PolylineRoadDefinition {
  const points: [RoadPoint, RoadPoint] = road.axis === 'ns'
    ? [{ x: road.center, z: -halfExtent }, { x: road.center, z: halfExtent }]
    : [{ x: -halfExtent, z: road.center }, { x: halfExtent, z: road.center }];
  return {
    id: road.id,
    name: road.name,
    points,
    width: road.width,
    sidewalkWidth: road.sidewalkWidth,
    kind: road.kind,
    provenance: road.provenance,
    dashedCenter: road.kind !== 'main',
  };
}

export function normalizeRoad(road: RoadDefinition, halfExtent: number): PolylineRoadDefinition {
  return isPolylineRoad(road) ? road : axisRoadToPolyline(road, halfExtent);
}

export interface OrientedBox {
  readonly centerX: number;
  readonly centerZ: number;
  /** Size along local X axis (width across road for a segment aligned to length). */
  readonly width: number;
  /** Size along local Z axis. */
  readonly length: number;
  /** Rotation around Y in radians. */
  readonly yaw: number;
}

export interface RoadPiece {
  readonly id: string;
  readonly roadId: string;
  /** Axis-aligned bounding rect (conservative for oriented pieces). */
  readonly rect: Rect;
  /** Present for non-axis-aligned road segments. */
  readonly oriented?: OrientedBox;
}

export interface RoadLayout {
  readonly asphalt: readonly RoadPiece[];
  readonly sidewalks: readonly RoadPiece[];
  readonly curbs: readonly RoadPiece[];
}

export function orientedToAabb(box: OrientedBox): Rect {
  const cos = Math.abs(Math.cos(box.yaw));
  const sin = Math.abs(Math.sin(box.yaw));
  const hx = (box.width * cos + box.length * sin) / 2;
  const hz = (box.width * sin + box.length * cos) / 2;
  return { minX: box.centerX - hx, maxX: box.centerX + hx, minZ: box.centerZ - hz, maxZ: box.centerZ + hz };
}

export interface Interval {
  readonly min: number;
  readonly max: number;
}

/** Subtracts sorted/unsorted cut intervals from a base interval. */
export function subtractIntervals(base: Interval, cuts: readonly Interval[]): Interval[] {
  const sorted = [...cuts]
    .filter((cut) => cut.max > base.min && cut.min < base.max)
    .sort((a, b) => a.min - b.min);
  const result: Interval[] = [];
  let cursor = base.min;
  for (const cut of sorted) {
    if (cut.min > cursor) {
      result.push({ min: cursor, max: Math.min(cut.min, base.max) });
    }
    cursor = Math.max(cursor, cut.max);
    if (cursor >= base.max) {
      break;
    }
  }
  if (cursor < base.max) {
    result.push({ min: cursor, max: base.max });
  }
  return result;
}

/** Evenly spaced dashes along [min, max] inside one interval. */
export function dashIntervals(interval: Interval, dash: number, gap: number, phase = 0): Interval[] {
  const result: Interval[] = [];
  const period = dash + gap;
  let start = interval.min + phase;
  while (start < interval.max) {
    const end = Math.min(interval.max, start + dash);
    if (end - start > 0.05) {
      result.push({ min: start, max: end });
    }
    start += period;
  }
  return result;
}

function segmentPieces(road: PolylineRoadDefinition): RoadLayout {
  const asphalt: RoadPiece[] = [];
  const sidewalks: RoadPiece[] = [];
  const curbs: RoadPiece[] = [];
  const pts = road.points;
  for (let i = 0; i < pts.length - 1; i += 1) {
    const a = pts[i];
    const b = pts[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz);
    if (len < 0.05) continue;
    // yaw so local +Z aligns with segment direction (a->b)
    const yaw = Math.atan2(dx, dz);
    const cx = (a.x + b.x) / 2;
    const cz = (a.z + b.z) / 2;
    const baseId = `${road.id}-s${i}`;
    const asphaltBox: OrientedBox = { centerX: cx, centerZ: cz, width: road.width, length: len, yaw };
    asphalt.push({ id: `asphalt-${baseId}`, roadId: road.id, rect: orientedToAabb(asphaltBox), oriented: asphaltBox });

    const sw = road.sidewalkWidth;
    const curbW = 0.18;
    for (const side of [-1, 1] as const) {
      const offset = side * (road.width / 2 + sw / 2);
      const scx = cx + Math.cos(yaw) * offset;
      const scz = cz - Math.sin(yaw) * offset;
      const swBox: OrientedBox = { centerX: scx, centerZ: scz, width: sw, length: len, yaw };
      sidewalks.push({ id: `sidewalk-${baseId}-${side < 0 ? 'l' : 'r'}`, roadId: road.id, rect: orientedToAabb(swBox), oriented: swBox });

      const curbOffset = side * (road.width / 2 + curbW / 2);
      const ccx = cx + Math.cos(yaw) * curbOffset;
      const ccz = cz - Math.sin(yaw) * curbOffset;
      const curbBox: OrientedBox = { centerX: ccx, centerZ: ccz, width: curbW, length: len, yaw };
      curbs.push({ id: `curb-${baseId}-${side < 0 ? 'l' : 'r'}`, roadId: road.id, rect: orientedToAabb(curbBox), oriented: curbBox });
    }
  }
  return { asphalt, sidewalks, curbs };
}

/**
 * Derives all non-overlapping asphalt, sidewalk and curb rectangles from the
 * road definitions. N-S roads run continuously; E-W roads are cut where they
 * cross an N-S corridor. Sidewalk strips stop at cross-street corridors and
 * corner pads fill the four corners of every intersection exactly once.
 * Polyline roads are rendered as oriented per-segment pieces (no automatic
 * intersection trimming against the axis grid; place them to avoid overlap).
 */
export function computeRoadLayout(
  roads: readonly RoadDefinition[],
  halfExtent: number,
): RoadLayout {
  const axisRoads = roads.filter((road): road is AxisRoadDefinition => !isPolylineRoad(road));
  const polylineRoads = roads.filter(isPolylineRoad);
  const nsRoads = axisRoads.filter((road) => road.axis === 'ns');
  const ewRoads = axisRoads.filter((road) => road.axis === 'ew');
  const asphalt: RoadPiece[] = [];
  const sidewalks: RoadPiece[] = [];
  const curbs: RoadPiece[] = [];

  const ewCorridors = ewRoads.map((road) => ({
    min: road.center - road.width / 2 - road.sidewalkWidth,
    max: road.center + road.width / 2 + road.sidewalkWidth,
  }));
  const nsCorridors = nsRoads.map((road) => ({
    min: road.center - road.width / 2 - road.sidewalkWidth,
    max: road.center + road.width / 2 + road.sidewalkWidth,
  }));
  const nsAsphalt = nsRoads.map((road) => ({
    min: road.center - road.width / 2,
    max: road.center + road.width / 2,
  }));

  // --- Asphalt: N-S continuous, E-W cut at N-S asphalt ---
  for (const road of nsRoads) {
    const xMin = road.center - road.width / 2;
    const xMax = road.center + road.width / 2;
    asphalt.push({
      id: `asphalt-${road.id}-full`,
      roadId: road.id,
      rect: { minX: xMin, maxX: xMax, minZ: -halfExtent, maxZ: halfExtent },
    });
  }
  for (const road of ewRoads) {
    const segments = subtractIntervals({ min: -halfExtent, max: halfExtent }, nsAsphalt);
    segments.forEach((segment, index) => {
      asphalt.push({
        id: `asphalt-${road.id}-${index}`,
        roadId: road.id,
        rect: {
          minX: segment.min,
          maxX: segment.max,
          minZ: road.center - road.width / 2,
          maxZ: road.center + road.width / 2,
        },
      });
    });
  }

  // --- Sidewalk strips along N-S roads (between E-W corridors) ---
  for (const road of nsRoads) {
    const zSegments = subtractIntervals({ min: -halfExtent, max: halfExtent }, ewCorridors);
    for (const side of [-1, 1] as const) {
      const edge = road.center + side * (road.width / 2);
      const xMin = side < 0 ? edge - road.sidewalkWidth : edge;
      const xMax = side < 0 ? edge : edge + road.sidewalkWidth;
      const label = side < 0 ? 'left' : 'right';
      zSegments.forEach((segment, index) => {
        sidewalks.push({
          id: `sidewalk-${road.id}-${label}-${index}`,
          roadId: road.id,
          rect: { minX: xMin, maxX: xMax, minZ: segment.min, maxZ: segment.max },
        });
      });
      // Curb on the road-facing edge of each strip.
      const curbWidth = 0.18;
      const curbX = side < 0 ? edge - curbWidth : edge;
      zSegments.forEach((segment, index) => {
        curbs.push({
          id: `curb-${road.id}-${label}-${index}`,
          roadId: road.id,
          rect: { minX: curbX, maxX: curbX + curbWidth, minZ: segment.min, maxZ: segment.max },
        });
      });
    }
  }

  // --- Sidewalk strips along E-W roads (between N-S corridors) ---
  for (const road of ewRoads) {
    const xSegments = subtractIntervals({ min: -halfExtent, max: halfExtent }, nsCorridors);
    for (const side of [-1, 1] as const) {
      const edge = road.center + side * (road.width / 2);
      const zMin = side < 0 ? edge - road.sidewalkWidth : edge;
      const zMax = side < 0 ? edge : edge + road.sidewalkWidth;
      const label = side < 0 ? 'north' : 'south';
      xSegments.forEach((segment, index) => {
        sidewalks.push({
          id: `sidewalk-${road.id}-${label}-${index}`,
          roadId: road.id,
          rect: { minX: segment.min, maxX: segment.max, minZ: zMin, maxZ: zMax },
        });
      });
      const curbWidth = 0.18;
      const curbZ = side < 0 ? edge - curbWidth : edge;
      xSegments.forEach((segment, index) => {
        curbs.push({
          id: `curb-${road.id}-${label}-${index}`,
          roadId: road.id,
          rect: { minX: segment.min, maxX: segment.max, minZ: curbZ, maxZ: curbZ + curbWidth },
        });
      });
    }
  }

  // --- Corner pads + corner curbs at every N-S x E-W intersection ---
  for (const ns of nsRoads) {
    for (const ew of ewRoads) {
      for (const nsSide of [-1, 1] as const) {
        const xEdge = ns.center + nsSide * (ns.width / 2);
        const xPadMin = nsSide < 0 ? xEdge - ns.sidewalkWidth : xEdge;
        const xPadMax = nsSide < 0 ? xEdge : xEdge + ns.sidewalkWidth;
        for (const ewSide of [-1, 1] as const) {
          const zEdge = ew.center + ewSide * (ew.width / 2);
          const zPadMin = ewSide < 0 ? zEdge - ew.sidewalkWidth : zEdge;
          const zPadMax = ewSide < 0 ? zEdge : zEdge + ew.sidewalkWidth;
          const cornerName = `${ns.id}-${nsSide < 0 ? 'w' : 'e'}-${ew.id}-${ewSide < 0 ? 'n' : 's'}`;
          sidewalks.push({
            id: `sidewalk-corner-${cornerName}`,
            roadId: ns.id,
            rect: { minX: xPadMin, maxX: xPadMax, minZ: zPadMin, maxZ: zPadMax },
          });

          const curbWidth = 0.18;
          // Curb facing the N-S asphalt (runs along Z over the pad depth).
          const xCurbMin = nsSide < 0 ? xEdge - curbWidth : xEdge;
          curbs.push({
            id: `curb-corner-${cornerName}-x`,
            roadId: ns.id,
            rect: {
              minX: xCurbMin,
              maxX: xCurbMin + curbWidth,
              minZ: zPadMin,
              maxZ: zPadMax,
            },
          });
          // Curb facing the E-W asphalt (runs along X, trimmed to avoid overlap).
          const zCurbMin = ewSide < 0 ? zEdge - curbWidth : zEdge;
          const hxMin = nsSide < 0 ? xPadMin : xEdge + curbWidth;
          const hxMax = nsSide < 0 ? xEdge - curbWidth : xPadMax;
          curbs.push({
            id: `curb-corner-${cornerName}-z`,
            roadId: ew.id,
            rect: { minX: hxMin, maxX: hxMax, minZ: zCurbMin, maxZ: zCurbMin + curbWidth },
          });
        }
      }
    }
  }

  for (const road of polylineRoads) {
    const pieces = segmentPieces(road);
    asphalt.push(...pieces.asphalt);
    sidewalks.push(...pieces.sidewalks);
    curbs.push(...pieces.curbs);
  }

  return { asphalt, sidewalks, curbs };
}

/** X/Z intervals that are free of cross-street asphalt for lane markings. */
export function markingIntervals(
  halfExtent: number,
  crossings: readonly { center: number; width: number }[],
  margin: number,
): Interval[] {
  const cuts = crossings.map((crossing) => ({
    min: crossing.center - crossing.width / 2 - margin,
    max: crossing.center + crossing.width / 2 + margin,
  }));
  return subtractIntervals({ min: -halfExtent, max: halfExtent }, cuts);
}
