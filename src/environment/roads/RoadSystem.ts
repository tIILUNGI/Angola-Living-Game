import type { Group, MeshStandardMaterial } from 'three';
import type { MaterialLibrary } from '../materials/MaterialLibrary';
import { StaticMeshBuilder } from '../materials/StaticMeshBuilder';
import type { Rect } from '../../world/WorldCoordinates';
import {
  computeRoadLayout,
  dashIntervals,
  isPolylineRoad,
  markingIntervals,
  type AxisRoadDefinition,
  type RoadDefinition,
  type RoadLayout,
  type RoadPiece,
} from './RoadLayout';

export interface RoadBuildOptions {
  readonly halfExtent: number;
  readonly sidewalkHeight: number;
  readonly registerGround?: (id: string, rect: Rect, height: number) => void;
}

/**
 * Builds the modular street network: asphalt slabs, raised sidewalks, curbs,
 * lane markings, crosswalks and stop lines. Geometry is derived exclusively
 * from RoadDefinition data via computeRoadLayout, so surfaces cannot drift
 * apart or leave gaps at intersections.
 */
export class RoadSystem {
  private readonly materials: MaterialLibrary;

  public constructor(materials: MaterialLibrary) {
    this.materials = materials;
  }

  public build(roads: readonly RoadDefinition[], options: RoadBuildOptions): Group {
    const { halfExtent, sidewalkHeight, registerGround } = options;
    const layout: RoadLayout = computeRoadLayout(roads, halfExtent);
    const builder = new StaticMeshBuilder();

    this.addAsphalt(builder, layout);
    this.addSidewalks(builder, layout, sidewalkHeight, registerGround);
    this.addCurbs(builder, layout);

    const group = builder.build({ name: 'roads', castShadow: false, receiveShadow: true });
    const white = new StaticMeshBuilder();
    const yellow = new StaticMeshBuilder();
    this.addMarkings(white, yellow, roads, halfExtent);
    group.add(
      white.build({ name: 'markings-white', castShadow: false, receiveShadow: true }),
      yellow.build({ name: 'markings-yellow', castShadow: false, receiveShadow: true }),
    );
    return group;
  }

  private addAsphalt(builder: StaticMeshBuilder, layout: RoadLayout): void {
    const material = this.materials.get('asphalt');
    for (const piece of layout.asphalt) {
      this.addPieceBox(builder, material, piece, 0.04, -0.02, 5);
    }
  }

  private addSidewalks(
    builder: StaticMeshBuilder,
    layout: RoadLayout,
    sidewalkHeight: number,
    registerGround: RoadBuildOptions['registerGround'],
  ): void {
    const material = this.materials.get('sidewalk');
    for (const piece of layout.sidewalks) {
      const thickness = sidewalkHeight + 0.04;
      this.addPieceBox(builder, material, piece, thickness, sidewalkHeight - thickness / 2, 2);
      registerGround?.(piece.id, piece.rect, sidewalkHeight);
    }
  }

  private addCurbs(builder: StaticMeshBuilder, layout: RoadLayout): void {
    const material = this.materials.get('curb');
    for (const piece of layout.curbs) {
      this.addPieceBox(builder, material, piece, 0.19, 0.075, 1);
    }
  }

  private addPieceBox(
    builder: StaticMeshBuilder,
    material: MeshStandardMaterial,
    piece: RoadPiece,
    height: number,
    y: number,
    uvTile: number,
  ): void {
    if (piece.oriented) {
      const o = piece.oriented;
      builder.addBox(material, o.width, height, o.length, o.centerX, y, o.centerZ, { uvTile, ry: o.yaw });
      return;
    }
    const { rect } = piece;
    builder.addBox(
      material,
      rect.maxX - rect.minX,
      height,
      rect.maxZ - rect.minZ,
      (rect.minX + rect.maxX) / 2,
      y,
      (rect.minZ + rect.maxZ) / 2,
      { uvTile },
    );
  }

  private addMarkings(
    white: StaticMeshBuilder,
    yellow: StaticMeshBuilder,
    roads: readonly RoadDefinition[],
    halfExtent: number,
  ): void {
    const whiteMat = this.materials.get('paint-white');
    const yellowMat = this.materials.get('paint-yellow');
    const y = 0.011;

    const axisRoads = roads.filter((road): road is AxisRoadDefinition => !isPolylineRoad(road));
    const nsRoads = axisRoads.filter((road) => road.axis === 'ns');
    const ewRoads = axisRoads.filter((road) => road.axis === 'ew');
    const polylineRoads = roads.filter(isPolylineRoad);

    // --- N–S roads: edge lines + centre/lane dividers ---
    for (const road of nsRoads) {
      const crossings = ewRoads.map((ew) => ({ center: ew.center, width: ew.width }));
      const intervals = markingIntervals(halfExtent, crossings, 4.7);
      const half = road.width / 2;

      for (const side of [-1, 1] as const) {
        for (const interval of intervals) {
          white.addBox(
            whiteMat,
            0.12,
            0.018,
            interval.max - interval.min,
            road.center + side * (half - 0.42),
            y,
            (interval.min + interval.max) / 2,
            { uvTile: 0 },
          );
        }
      }

      if (road.kind === 'main') {
        // Double solid yellow centre line.
        for (const side of [-1, 1] as const) {
          for (const interval of intervals) {
            yellow.addBox(
              yellowMat,
              0.11,
              0.018,
              interval.max - interval.min,
              road.center + side * 0.13,
              y,
              (interval.min + interval.max) / 2,
              { uvTile: 0 },
            );
          }
        }
        // Two lanes per direction: dashed white separators at ±3.0 m.
        for (const side of [-1, 1] as const) {
          for (const interval of intervals) {
            for (const dash of dashIntervals(interval, 2.4, 3.6, 0.3)) {
              white.addBox(
                whiteMat,
                0.11,
                0.018,
                dash.max - dash.min,
                road.center + side * 3.0,
                y,
                (dash.min + dash.max) / 2,
                { uvTile: 0 },
              );
            }
          }
        }
      } else {
        for (const interval of intervals) {
          for (const dash of dashIntervals(interval, 2.4, 3.4, 0.2)) {
            yellow.addBox(
              yellowMat,
              0.12,
              0.018,
              dash.max - dash.min,
              road.center,
              y,
              (dash.min + dash.max) / 2,
              { uvTile: 0 },
            );
          }
        }
      }
    }

    // --- E–W roads: edge lines + dashed centre line ---
    for (const road of ewRoads) {
      const crossings = nsRoads.map((ns) => ({ center: ns.center, width: ns.width }));
      const intervals = markingIntervals(halfExtent, crossings, 4.7);
      const half = road.width / 2;

      for (const side of [-1, 1] as const) {
        for (const interval of intervals) {
          white.addBox(
            whiteMat,
            interval.max - interval.min,
            0.018,
            0.12,
            (interval.min + interval.max) / 2,
            y,
            road.center + side * (half - 0.42),
            { uvTile: 0 },
          );
        }
      }
      for (const interval of intervals) {
        for (const dash of dashIntervals(interval, 2.4, 3.4, 0.2)) {
          yellow.addBox(
            yellowMat,
            dash.max - dash.min,
            0.018,
            0.12,
            (dash.min + dash.max) / 2,
            y,
            road.center,
            { uvTile: 0 },
          );
        }
      }
    }

    for (const road of polylineRoads) {
      this.addPolylineMarkings(white, yellow, whiteMat, yellowMat, road);
    }

    // --- Crosswalks and stop lines at every N-S x E-W intersection ---
    for (const ns of nsRoads) {
      for (const ew of ewRoads) {
        this.addIntersectionMarkings(white, whiteMat, ns, ew);
      }
    }
  }

  private addPolylineMarkings(
    white: StaticMeshBuilder,
    yellow: StaticMeshBuilder,
    whiteMat: MeshStandardMaterial,
    yellowMat: MeshStandardMaterial,
    road: import('./RoadLayout').PolylineRoadDefinition,
  ): void {
    const y = 0.011;
    const pts = road.points;
    for (let i = 0; i < pts.length - 1; i += 1) {
      const a = pts[i];
      const b = pts[i + 1];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const len = Math.hypot(dx, dz);
      if (len < 0.5) continue;
      const yaw = Math.atan2(dx, dz);
      const cx = (a.x + b.x) / 2;
      const cz = (a.z + b.z) / 2;
      const half = road.width / 2;
      for (const side of [-1, 1] as const) {
        const off = side * (half - 0.42);
        white.addBox(whiteMat, 0.12, 0.018, Math.max(0.2, len - 0.4), cx + Math.cos(yaw) * off, y, cz - Math.sin(yaw) * off, { uvTile: 0, ry: yaw });
      }
      if (road.kind === 'main') {
        for (const side of [-1, 1] as const) {
          const off = side * 0.13;
          yellow.addBox(yellowMat, 0.11, 0.018, Math.max(0.2, len - 0.4), cx + Math.cos(yaw) * off, y, cz - Math.sin(yaw) * off, { uvTile: 0, ry: yaw });
        }
      } else {
        const dash = 2.4;
        const gap = 3.4;
        for (let t = 0.6; t < len - 0.2; t += dash + gap) {
          const dLen = Math.min(dash, len - 0.2 - t);
          if (dLen < 0.2) continue;
          const localZ = -len / 2 + t + dLen / 2;
          white.addBox(whiteMat, 0.12, 0.018, dLen, cx + Math.sin(yaw) * localZ, y, cz + Math.cos(yaw) * localZ, { uvTile: 0, ry: yaw });
        }
      }
    }
  }

  private addIntersectionMarkings(
    builder: StaticMeshBuilder,
    material: MeshStandardMaterial,
    ns: AxisRoadDefinition,
    ew: AxisRoadDefinition,
  ): void {
    const x0 = ns.center;
    const z0 = ew.center;
    const halfNs = ns.width / 2;
    const halfEw = ew.width / 2;
    const stripe = 0.5;
    const gap = 0.38;
    const crossLength = 3.0;
    const y = 0.012;
    const markX = (x: number, z: number, width: number, depth: number): void => {
      builder.addBox(material, width, 0.018, depth, x, y, z, { uvTile: 0 });
    };

    // North and south arms: pedestrians cross the N–S road.
    for (const arm of [-1, 1] as const) {
      const near = z0 + arm * (halfEw + 0.4);
      const centerZ = near + arm * (crossLength / 2);
      const span = ns.width - 1.0;
      const count = Math.floor((span + gap) / (stripe + gap));
      const total = count * stripe + (count - 1) * gap;
      const startX = x0 - total / 2 + stripe / 2;
      for (let i = 0; i < count; i += 1) {
        markX(startX + i * (stripe + gap), centerZ, stripe, crossLength);
      }
    }

    // West and east arms: pedestrians cross the E–W road.
    for (const arm of [-1, 1] as const) {
      const near = x0 + arm * (halfNs + 0.4);
      const centerX = near + arm * (crossLength / 2);
      const span = ew.width - 1.0;
      const count = Math.floor((span + gap) / (stripe + gap));
      const total = count * stripe + (count - 1) * gap;
      const startZ = z0 - total / 2 + stripe / 2;
      for (let i = 0; i < count; i += 1) {
        markX(centerX, startZ + i * (stripe + gap), crossLength, stripe);
      }
    }

    // Stop lines on the approach half of each arm (right-hand traffic).
    const stopOffset = 3.75;
    const stopThickness = 0.32;
    markX(
      x0 - (ns.width / 4 + 0.125),
      z0 - halfEw - stopOffset,
      ns.width / 2 - 0.6,
      stopThickness,
    );
    markX(
      x0 + (ns.width / 4 + 0.125),
      z0 + halfEw + stopOffset,
      ns.width / 2 - 0.6,
      stopThickness,
    );
    markX(
      x0 - halfNs - stopOffset,
      z0 + (ew.width / 4 + 0.125),
      stopThickness,
      ew.width / 2 - 0.6,
    );
    markX(
      x0 + halfNs + stopOffset,
      z0 - (ew.width / 4 + 0.125),
      stopThickness,
      ew.width / 2 - 0.6,
    );
  }
}
