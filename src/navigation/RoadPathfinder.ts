import type { NavPoint } from './NavigationTypes';
import type { RoadGraph } from './RoadGraph';
import { nearestRoadNode, snapToRoad } from './RoadGraph';

interface Rec { id: number; g: number; f: number; parent: number; }

function h(a: NavPoint, b: NavPoint): number { return Math.hypot(a.x - b.x, a.z - b.z); }

export function findRoadPath(graph: RoadGraph, start: NavPoint, goal: NavPoint): NavPoint[] | null {
  if (graph.nodes.length === 0) return null;
  const startSnap = snapToRoad(graph, start);
  const goalSnap = snapToRoad(graph, goal);
  if (!startSnap.nodeId && startSnap.edgeId === null) return null;
  if (!goalSnap.nodeId && goalSnap.edgeId === null) return null;

  const startNode = startSnap.nodeId ?? nearestRoadNode(graph, startSnap.point);
  const goalNode = goalSnap.nodeId ?? nearestRoadNode(graph, goalSnap.point);
  if (startNode === null || goalNode === null) return null;

  const nodes = graph.nodes;
  const edges = graph.edges;
  const total = nodes.length;
  const gScore = new Float32Array(total);
  gScore.fill(Number.POSITIVE_INFINITY);
  const parent = new Int32Array(total);
  parent.fill(-1);
  const closed = new Uint8Array(total);
  const open: Rec[] = [];
  const goalN = nodes[goalNode]!;
  gScore[startNode] = 0;
  open.push({ id: startNode, g: 0, f: h(nodes[startNode]!, goalN), parent: -1 });

  let safety = 0;
  const maxSafety = Math.max(2000, total * total);

  while (open.length > 0) {
    if (++safety > maxSafety) break;
    let bestIdx = 0;
    for (let i = 1; i < open.length; i++) if (open[i]!.f < open[bestIdx]!.f) bestIdx = i;
    const cur = open.splice(bestIdx, 1)[0]!;
    if (closed[cur.id]) continue;
    closed[cur.id] = 1;
    parent[cur.id] = cur.parent;
    if (cur.id === goalNode) {
      const rev: number[] = [];
      let p: number = cur.id;
      while (p !== -1) { rev.push(p); p = parent[p]!; }
      rev.reverse();
      const out: NavPoint[] = [];
      out.push({ x: startSnap.point.x, z: startSnap.point.z });
      for (const nid of rev) {
        const n = nodes[nid]!;
        const last = out[out.length - 1]!;
        if (Math.hypot(last.x - n.x, last.z - n.z) > 0.2) out.push({ x: n.x, z: n.z });
      }
      const last = out[out.length - 1]!;
      if (Math.hypot(last.x - goalSnap.point.x, last.z - goalSnap.point.z) > 0.2) out.push({ x: goalSnap.point.x, z: goalSnap.point.z });
      return out.length >= 2 ? out : [{ x: startSnap.point.x, z: startSnap.point.z }, { x: goalSnap.point.x, z: goalSnap.point.z }];
    }
    const n = nodes[cur.id]!;
    for (const ei of n.edges) {
      const e = edges[ei]!;
      const nid = e.a === cur.id ? e.b : e.a;
      if (closed[nid]) continue;
      const ng = cur.g + e.length;
      if (ng >= gScore[nid]) continue;
      gScore[nid] = ng;
      open.push({ id: nid, g: ng, f: ng + h(nodes[nid]!, goalN), parent: cur.id });
    }
  }
  return null;
}
