import { NavigationGrid } from './NavigationGrid';
import type { NavPoint } from './NavigationTypes';

interface NodeRecord {
  cx: number;
  cz: number;
  g: number;
  f: number;
  parent: number;
}

function heuristic(ax: number, az: number, bx: number, bz: number): number {
  const dx = Math.abs(ax - bx);
  const dz = Math.abs(az - bz);
  // octile distance
  const dMin = Math.min(dx, dz);
  const dMax = Math.max(dx, dz);
  return dMin * Math.SQRT2 + (dMax - dMin);
}

function key(cx: number, cz: number, cols: number): number {
  return cz * cols + cx;
}

/**
 * A* pathfinding on a NavigationGrid. Returns world-space points from start to
 * goal (inclusive) or null when no path exists.
 */
export function findPath(grid: NavigationGrid, start: NavPoint, goal: NavPoint): NavPoint[] | null {
  const s = grid.worldToCell(start.x, start.z);
  const g = grid.worldToCell(goal.x, goal.z);

  // resolve actual walkable start/goal
  const startResolved = grid.isWalkableCell(s.cx, s.cz)
    ? s
    : (() => {
        const p = grid.findNearestWalkable(start.x, start.z);
        return p ? grid.worldToCell(p.x, p.z) : null;
      })();
  const goalResolved = grid.isWalkableCell(g.cx, g.cz)
    ? g
    : (() => {
        const p = grid.findNearestWalkable(goal.x, goal.z);
        return p ? grid.worldToCell(p.x, p.z) : null;
      })();

  if (!startResolved || !goalResolved) return null;
  if (startResolved.cx === goalResolved.cx && startResolved.cz === goalResolved.cz) {
    return [grid.cellToWorld(startResolved.cx, startResolved.cz), grid.cellToWorld(goalResolved.cx, goalResolved.cz)];
  }

  const cols = grid.cols;
  const rows = grid.rows;
  const total = cols * rows;
  const closed = new Uint8Array(total);
  const gScore = new Float32Array(total);
  gScore.fill(Number.POSITIVE_INFINITY);
  const parents = new Int32Array(total);
  parents.fill(-1);

  const open: NodeRecord[] = [];
  const startIdx = key(startResolved.cx, startResolved.cz, cols);
  gScore[startIdx] = 0;
  open.push({ cx: startResolved.cx, cz: startResolved.cz, g: 0, f: heuristic(startResolved.cx, startResolved.cz, goalResolved.cx, goalResolved.cz), parent: -1 });

  const dirs = [
    [1, 0, 1],
    [-1, 0, 1],
    [0, 1, 1],
    [0, -1, 1],
    [1, 1, Math.SQRT2],
    [-1, 1, Math.SQRT2],
    [1, -1, Math.SQRT2],
    [-1, -1, Math.SQRT2],
  ] as const;

  let safety = 0;
  const maxSafety = total * 4;

  while (open.length > 0) {
    if (++safety > maxSafety) break;
    // pick lowest f (small open list typical for this map size; simple scan is fine)
    let bestI = 0;
    for (let i = 1; i < open.length; i += 1) {
      if (open[i].f < open[bestI].f) bestI = i;
    }
    const current = open.splice(bestI, 1)[0];
    const cIdx = key(current.cx, current.cz, cols);
    if (closed[cIdx]) continue;
    closed[cIdx] = 1;

    if (current.cx === goalResolved.cx && current.cz === goalResolved.cz) {
      return reconstructPath(grid, parents, current.cx, current.cz);
    }

    for (const [dx, dz, cost] of dirs) {
      const nx = current.cx + dx;
      const nz = current.cz + dz;
      if (nx < 0 || nz < 0 || nx >= cols || nz >= rows) continue;
      const nIdx = key(nx, nz, cols);
      if (closed[nIdx]) continue;
      if (!grid.isWalkableCell(nx, nz)) continue;
      // prevent diagonal corner cutting
      if (dx !== 0 && dz !== 0) {
        if (!grid.isWalkableCell(current.cx + dx, current.cz) || !grid.isWalkableCell(current.cx, current.cz + dz)) {
          continue;
        }
      }
      const tentative = gScore[cIdx] + cost;
      if (tentative < gScore[nIdx]) {
        parents[nIdx] = cIdx;
        gScore[nIdx] = tentative;
        const f = tentative + heuristic(nx, nz, goalResolved.cx, goalResolved.cz);
        open.push({ cx: nx, cz: nz, g: tentative, f, parent: cIdx });
      }
    }
  }

  return null;
}

function reconstructPath(grid: NavigationGrid, parents: Int32Array, endCx: number, endCz: number): NavPoint[] {
  const cols = grid.cols;
  const cells: Array<{ cx: number; cz: number }> = [];
  let cx = endCx;
  let cz = endCz;
  let guard = 0;
  while (cx !== -1 && cz !== -1 && guard++ < cols * grid.rows + 2) {
    cells.push({ cx, cz });
    const p = parents[key(cx, cz, cols)];
    if (p === -1) break;
    const pcx = p % cols;
    const pcz = Math.floor(p / cols);
    cx = pcx;
    cz = pcz;
  }
  cells.reverse();
  const raw = cells.map((c) => grid.cellToWorld(c.cx, c.cz));
  return simplifyPath(grid, raw);
}

function hasLineOfSight(grid: NavigationGrid, a: NavPoint, b: NavPoint): boolean {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 1e-6) return true;
  const steps = Math.max(2, Math.ceil(dist / (grid.cellSize * 0.5)));
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const x = a.x + dx * t;
    const z = a.z + dz * t;
    const c = grid.worldToCell(x, z);
    if (!grid.isWalkableCell(c.cx, c.cz)) return false;
  }
  return true;
}

function simplifyPath(grid: NavigationGrid, points: NavPoint[]): NavPoint[] {
  if (points.length <= 2) return points;
  const out: NavPoint[] = [points[0]];
  let i = 0;
  while (i < points.length - 1) {
    let j = points.length - 1;
    while (j > i + 1) {
      if (hasLineOfSight(grid, points[i], points[j])) break;
      j -= 1;
    }
    out.push(points[j]);
    i = j;
  }
  return out;
}

export function pathLength(points: readonly NavPoint[]): number {
  let len = 0;
  for (let i = 1; i < points.length; i += 1) {
    len += Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z);
  }
  return len;
}
