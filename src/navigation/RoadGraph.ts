import type { NavPoint } from './NavigationTypes';
import { normalizeRoad, type RoadDefinition } from '../environment/roads/RoadLayout';

export interface RoadNode {
  readonly id: number;
  readonly x: number;
  readonly z: number;
  readonly edges: number[]; // edge indices
}

export interface RoadEdge {
  readonly id: number;
  readonly a: number; // node id
  readonly b: number; // node id
  readonly length: number;
  readonly roadId: string;
  readonly roadName: string;
}

export interface RoadGraph {
  readonly nodes: readonly RoadNode[];
  readonly edges: readonly RoadEdge[];
}

function nodeKey(x: number, z: number): string {
  return `${Math.round(x * 10)}:${Math.round(z * 10)}`; // 0.1m precision
}

function dist(a: NavPoint, b: NavPoint): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

function addNode(nodes: RoadNode[], map: Map<string, number>, x: number, z: number): number {
  const k = nodeKey(x, z);
  const existing = map.get(k);
  if (existing !== undefined) return existing;
  const id = nodes.length;
  nodes.push({ id, x, z, edges: [] });
  map.set(k, id);
  return id;
}

function addEdge(edges: RoadEdge[], nodes: RoadNode[], a: number, b: number, roadId: string, roadName: string): void {
  if (a === b) return;
  const na = nodes[a]!;
  const nb = nodes[b]!;
  // avoid duplicate
  for (const ei of na.edges) {
    const e = edges[ei]!;
    if ((e.a === a && e.b === b) || (e.a === b && e.b === a)) return;
  }
  const edge: RoadEdge = { id: edges.length, a, b, length: dist(na, nb), roadId, roadName };
  edges.push(edge);
  (na.edges as number[]).push(edge.id);
  (nb.edges as number[]).push(edge.id);
}

function segmentIntersection(
  ax: number, az: number, bx: number, bz: number,
  cx: number, cz: number, dx: number, dz: number,
): NavPoint | null {
  const rpx = bx - ax; const rpz = bz - az;
  const spx = dx - cx; const spz = dz - cz;
  const denom = rpx * spz - rpz * spx;
  if (Math.abs(denom) < 1e-6) return null;
  const t = ((cx - ax) * spz - (cz - az) * spx) / denom;
  const u = ((cx - ax) * rpz - (cz - az) * rpx) / denom;
  if (t < -0.001 || t > 1.001 || u < -0.001 || u > 1.001) return null;
  return { x: ax + t * rpx, z: az + t * rpz };
}

function projectToSegment(p: NavPoint, a: NavPoint, b: NavPoint): { point: NavPoint; t: number; d: number } {
  const abx = b.x - a.x; const abz = b.z - a.z;
  const ab2 = abx * abx + abz * abz;
  const t = ab2 <= 1e-9 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * abx + (p.z - a.z) * abz) / ab2));
  const point = { x: a.x + abx * t, z: a.z + abz * t };
  return { point, t, d: dist(p, point) };
}

/** Builds a road graph from road definitions. Includes intersection nodes. */
export function buildRoadGraph(roads: readonly RoadDefinition[], halfExtent: number): RoadGraph {
  const nodes: RoadNode[] = [];
  const edges: RoadEdge[] = [];
  const map = new Map<string, number>();

  type Seg = { a: NavPoint; b: NavPoint; roadId: string; roadName: string };
  const baseSegs: Seg[] = [];
  for (const road of roads) {
    const poly = normalizeRoad(road, halfExtent);
    for (let i = 0; i < poly.points.length - 1; i++) {
      const a = poly.points[i]!;
      const b = poly.points[i + 1]!;
      if (dist(a, b) < 0.01) continue;
      baseSegs.push({ a: { x: a.x, z: a.z }, b: { x: b.x, z: b.z }, roadId: road.id, roadName: road.name });
    }
  }

  // For each segment collect split points (endpoints + intersections)
  const splits: Map<number, NavPoint[]> = new Map();
  for (let i = 0; i < baseSegs.length; i++) splits.set(i, [baseSegs[i]!.a, baseSegs[i]!.b]);

  for (let i = 0; i < baseSegs.length; i++) {
    for (let j = i + 1; j < baseSegs.length; j++) {
      const s1 = baseSegs[i]!;
      const s2 = baseSegs[j]!;
      const hit = segmentIntersection(s1.a.x, s1.a.z, s1.b.x, s1.b.z, s2.a.x, s2.a.z, s2.b.x, s2.b.z);
      if (hit) {
        splits.get(i)!.push(hit);
        splits.get(j)!.push(hit);
      }
    }
  }

  for (let i = 0; i < baseSegs.length; i++) {
    const seg = baseSegs[i]!;
    const pts = splits.get(i)!;
    // sort by t along segment
    const sorted = pts
      .map((p) => ({ p, t: projectToSegment(p, seg.a, seg.b).t }))
      .sort((p1, p2) => p1.t - p2.t)
      .map((e) => e.p);
    // dedupe
    const chain: NavPoint[] = [];
    for (const p of sorted) {
      if (chain.length === 0 || dist(chain[chain.length - 1]!, p) > 0.15) chain.push(p);
    }
    for (let k = 0; k < chain.length - 1; k++) {
      const na = addNode(nodes, map, chain[k]!.x, chain[k]!.z);
      const nb = addNode(nodes, map, chain[k + 1]!.x, chain[k + 1]!.z);
      addEdge(edges, nodes, na, nb, seg.roadId, seg.roadName);
    }
  }

  return { nodes, edges };
}

export interface RoadSnap {
  readonly point: NavPoint;
  readonly nodeId: number | null;
  readonly edgeId: number | null;
  readonly distance: number;
  readonly roadName: string | null;
}

/** Snaps a world point to the nearest road segment/node. */
export function snapToRoad(graph: RoadGraph, point: NavPoint): RoadSnap {
  let best: RoadSnap = { point, nodeId: null, edgeId: null, distance: Number.POSITIVE_INFINITY, roadName: null };
  for (const edge of graph.edges) {
    const a = graph.nodes[edge.a]!;
    const b = graph.nodes[edge.b]!;
    const proj = projectToSegment(point, a, b);
    if (proj.d < best.distance) {
      // if projection is very close to node, snap to node
      const da = dist(proj.point, a);
      const db = dist(proj.point, b);
      if (da < 1.0) best = { point: { x: a.x, z: a.z }, nodeId: a.id, edgeId: edge.id, distance: proj.d, roadName: edge.roadName };
      else if (db < 1.0) best = { point: { x: b.x, z: b.z }, nodeId: b.id, edgeId: edge.id, distance: proj.d, roadName: edge.roadName };
      else best = { point: proj.point, nodeId: null, edgeId: edge.id, distance: proj.d, roadName: edge.roadName };
    }
  }
  return best;
}

export function nearestRoadNode(graph: RoadGraph, point: NavPoint): number | null {
  let best: number | null = null;
  let bestD = Number.POSITIVE_INFINITY;
  for (const n of graph.nodes) {
    const d = dist(point, n);
    if (d < bestD) { bestD = d; best = n.id; }
  }
  return best;
}
