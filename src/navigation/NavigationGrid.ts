import type { BoxCollider, CircleCollider } from '../physics/StaticCollisionWorld';
import type { NavigationConfiguration } from './NavigationConfiguration';
import type { NavPoint } from './NavigationTypes';

export interface NavigationGridOptions {
  readonly halfExtent: number;
  readonly boxes: readonly BoxCollider[];
  readonly circles: readonly CircleCollider[];
  readonly config: NavigationConfiguration;
}

export interface GridCell {
  readonly cx: number;
  readonly cz: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Walkability grid baked from static collision obstacles.
 * Pure data structure (no DOM/Three dependency) used by A* pathfinding.
 */
export class NavigationGrid {
  public readonly cellSize: number;
  public readonly halfExtent: number;
  public readonly cols: number;
  public readonly rows: number;
  public readonly originX: number;
  public readonly originZ: number;
  private readonly walkable: Uint8Array;
  private readonly clearance: number;
  private readonly boxes: readonly BoxCollider[];
  private readonly circles: readonly CircleCollider[];

  public constructor(options: NavigationGridOptions) {
    this.halfExtent = options.halfExtent;
    this.cellSize = options.config.cellSize;
    this.clearance = options.config.clearance;
    this.boxes = options.boxes;
    this.circles = options.circles;
    this.originX = -options.halfExtent;
    this.originZ = -options.halfExtent;
    const size = options.halfExtent * 2;
    this.cols = Math.max(1, Math.ceil(size / this.cellSize));
    this.rows = Math.max(1, Math.ceil(size / this.cellSize));
    this.walkable = new Uint8Array(this.cols * this.rows);
    this.bake();
  }

  public isInside(x: number, z: number): boolean {
    return x >= -this.halfExtent && x <= this.halfExtent && z >= -this.halfExtent && z <= this.halfExtent;
  }

  public worldToCell(x: number, z: number): GridCell {
    const cx = clamp(Math.floor((x - this.originX) / this.cellSize), 0, this.cols - 1);
    const cz = clamp(Math.floor((z - this.originZ) / this.cellSize), 0, this.rows - 1);
    return { cx, cz };
  }

  public cellToWorld(cx: number, cz: number): NavPoint {
    return {
      x: this.originX + (cx + 0.5) * this.cellSize,
      z: this.originZ + (cz + 0.5) * this.cellSize,
    };
  }

  public index(cx: number, cz: number): number {
    return cz * this.cols + cx;
  }

  public inBounds(cx: number, cz: number): boolean {
    return cx >= 0 && cz >= 0 && cx < this.cols && cz < this.rows;
  }

  public isWalkableCell(cx: number, cz: number): boolean {
    if (!this.inBounds(cx, cz)) return false;
    return this.walkable[this.index(cx, cz)] === 1;
  }

  public isWalkableWorld(x: number, z: number): boolean {
    if (!this.isInside(x, z)) return false;
    const c = this.worldToCell(x, z);
    return this.isWalkableCell(c.cx, c.cz);
  }

  public findNearestWalkable(x: number, z: number, maxRadiusCells = 12): NavPoint | null {
    const start = this.worldToCell(x, z);
    if (this.isWalkableCell(start.cx, start.cz)) return this.cellToWorld(start.cx, start.cz);
    for (let r = 1; r <= maxRadiusCells; r += 1) {
      let best: NavPoint | null = null;
      let bestDist = Number.POSITIVE_INFINITY;
      for (let dz = -r; dz <= r; dz += 1) {
        for (let dx = -r; dx <= r; dx += 1) {
          if (Math.abs(dx) !== r && Math.abs(dz) !== r) continue;
          const cx = start.cx + dx;
          const cz = start.cz + dz;
          if (!this.isWalkableCell(cx, cz)) continue;
          const p = this.cellToWorld(cx, cz);
          const d = (p.x - x) * (p.x - x) + (p.z - z) * (p.z - z);
          if (d < bestDist) {
            bestDist = d;
            best = p;
          }
        }
      }
      if (best) return best;
    }
    return null;
  }

  private bake(): void {
    for (let cz = 0; cz < this.rows; cz += 1) {
      for (let cx = 0; cx < this.cols; cx += 1) {
        const p = this.cellToWorld(cx, cz);
        this.walkable[this.index(cx, cz)] = this.isPointWalkable(p.x, p.z) ? 1 : 0;
      }
    }
  }

  private isPointWalkable(x: number, z: number): boolean {
    const margin = 0.15;
    if (x < -this.halfExtent + margin || x > this.halfExtent - margin || z < -this.halfExtent + margin || z > this.halfExtent - margin) {
      return false;
    }
    const r = this.clearance;
    for (const box of this.boxes) {
      if (x >= box.minX - r && x <= box.maxX + r && z >= box.minZ - r && z <= box.maxZ + r) {
        return false;
      }
    }
    for (const circle of this.circles) {
      const dx = x - circle.x;
      const dz = z - circle.z;
      const rr = circle.radius + r;
      if (dx * dx + dz * dz <= rr * rr) {
        return false;
      }
    }
    return true;
  }
}
