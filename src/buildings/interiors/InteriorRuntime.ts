import { Group, PointLight } from 'three';
import type { Aabb3D } from '../../physics/CameraCollision';
import { StaticCollisionWorld } from '../../physics/StaticCollisionWorld';
import type { MaterialKey } from '../../environment/materials/MaterialKeys';
import { MaterialLibrary } from '../../environment/materials/MaterialLibrary';
import { StaticMeshBuilder } from '../../environment/materials/StaticMeshBuilder';
import type { InteriorDefinition } from './InteriorTypes';

export interface InteriorInstance {
  readonly definition: InteriorDefinition;
  readonly group: Group;
  readonly collision: StaticCollisionWorld;
  /** Structural walls and ceiling used as third-person camera occluders indoors. */
  readonly cameraBoxes: readonly Aabb3D[];
  dispose(): void;
}

interface LightSpec {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly intensity?: number;
  readonly distance?: number;
}

class InteriorBuild {
  public readonly builder = new StaticMeshBuilder();
  public readonly collision: StaticCollisionWorld;
  public readonly cameraBoxes: Aabb3D[] = [];
  public readonly materials: MaterialLibrary;

  public constructor(halfExtent: number, materials: MaterialLibrary) {
    this.collision = new StaticCollisionWorld({ halfExtent, groundY: 0 });
    this.materials = materials;
  }

  public box(
    key: MaterialKey,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    opts: { rx?: number; ry?: number; rz?: number; uvTile?: number } = {},
  ): void {
    this.builder.addBox(this.materials.get(key), w, h, d, x, y, z, opts);
  }

  public cylinder(
    key: MaterialKey,
    radiusTop: number,
    radiusBottom: number,
    height: number,
    x: number,
    y: number,
    z: number,
    opts: { segments?: number; rx?: number; rz?: number } = {},
  ): void {
    this.builder.addCylinder(
      this.materials.get(key),
      radiusTop,
      radiusBottom,
      height,
      opts.segments ?? 10,
      x,
      y,
      z,
      { rx: opts.rx, rz: opts.rz, uvTile: 1 },
    );
  }

  public sphere(key: MaterialKey, radius: number, x: number, y: number, z: number): void {
    this.builder.addSphere(this.materials.get(key), radius, x, y, z, {
      widthSegments: 8,
      heightSegments: 6,
    });
  }

  /** Solid wall slab: visual box, collision AABB and camera occluder. */
  public wall(
    key: MaterialKey,
    id: string,
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    height: number,
    baseY = 0,
    camera = true,
  ): void {
    const w = maxX - minX;
    const d = maxZ - minZ;
    this.box(key, w, height, d, (minX + maxX) / 2, baseY + height / 2, (minZ + maxZ) / 2, { uvTile: 2 });
    this.collision.addBoxFromRect(id, { minX, maxX, minZ, maxZ });
    if (camera) {
      this.cameraBoxes.push({ minX, maxX, minZ, maxZ, minY: baseY, maxY: baseY + height });
    }
  }

  public ceilingOccluder(minX: number, maxX: number, minZ: number, maxZ: number, height: number): void {
    this.cameraBoxes.push({ minX, maxX, minZ, maxZ, minY: height, maxY: height + 0.2 });
  }

  /** Invisible collider that keeps the player inside until they press E. */
  public barrier(id: string, minX: number, maxX: number, minZ: number, maxZ: number): void {
    this.collision.addBoxFromRect(id, { minX, maxX, minZ, maxZ });
  }

  public furniture(
    key: MaterialKey,
    id: string,
    w: number,
    h: number,
    d: number,
    x: number,
    z: number,
    baseY = 0,
    uvTile = 1.5,
  ): void {
    this.box(key, w, h, d, x, baseY + h / 2, z, { uvTile });
    this.collision.addBoxFromRect(id, {
      minX: x - w / 2,
      maxX: x + w / 2,
      minZ: z - d / 2,
      maxZ: z + d / 2,
    });
  }

  public lights(specs: readonly LightSpec[]): PointLight[] {
    return specs.map((spec) => {
      const light = new PointLight(0xfff2d8, spec.intensity ?? 8, spec.distance ?? 9, 1.8);
      light.position.set(spec.x, spec.y, spec.z);
      light.castShadow = false;
      return light;
    });
  }
}

function addDoorFrame(
  c: InteriorBuild,
  key: MaterialKey,
  horizontalWall: boolean,
  a: number,
  b: number,
  wallCoord: number,
  height: number,
  openingHeight: number,
): void {
  const post = 0.11;
  const depth = 0.34;
  if (horizontalWall) {
    // Opening along X on a wall that runs E-W (constant Z).
    c.box(key, post, openingHeight, depth, a - post / 2, openingHeight / 2, wallCoord, { uvTile: 1.2 });
    c.box(key, post, openingHeight, depth, b + post / 2, openingHeight / 2, wallCoord, { uvTile: 1.2 });
    c.box(key, b - a + post * 2, height - openingHeight, depth, (a + b) / 2, openingHeight + (height - openingHeight) / 2, wallCoord, { uvTile: 1.2 });
  } else {
    // Opening along Z on a wall that runs N-S (constant X).
    c.box(key, depth, openingHeight, post, wallCoord, openingHeight / 2, a - post / 2, { uvTile: 1.2 });
    c.box(key, depth, openingHeight, post, wallCoord, openingHeight / 2, b + post / 2, { uvTile: 1.2 });
    c.box(key, depth, height - openingHeight, b - a + post * 2, wallCoord, openingHeight + (height - openingHeight) / 2, (a + b) / 2, { uvTile: 1.2 });
  }
}

function buildSupermarket(materials: MaterialLibrary): InteriorBuild {
  const c = new InteriorBuild(20, materials);
  const H = 3.2;
  const wall: MaterialKey = 'plaster-cream';
  const trim: MaterialKey = 'trim-white';
  const frame: MaterialKey = 'frame-aluminium';

  // Floor, tiled walkway and ceiling.
  c.box('ceramic', 18, 0.2, 14, 0, -0.1, 0, { uvTile: 2 });
  c.box('sidewalk', 2.6, 0.02, 5.6, 0, 0.01, 3.9, { uvTile: 1.6 });
  c.box('plaster-white', 18, 0.2, 14, 0, H + 0.1, 0, { uvTile: 3 });
  // Skirting strip along the back wall.
  c.box(trim, 17.6, 0.22, 0.08, 0, 0.11, -6.82, { uvTile: 2 });

  // Outer walls (structural camera occluder covers the full front line).
  c.wall(wall, 'w-back', -9.15, 9.15, -7.15, -6.85, H);
  c.wall(wall, 'w-left', -9.15, -8.85, -7.15, 7.15, H);
  c.wall(wall, 'w-right', 8.85, 9.15, -7.15, 7.15, H);
  c.ceilingOccluder(-9.15, 9.15, -7.15, 7.15, H);
  c.cameraBoxes.push({ minX: -9.15, maxX: 9.15, minZ: 6.85, maxZ: 7.15, minY: 0, maxY: H });
  // Front wall with a 1.8 m entrance opening centred on x = 0.
  c.wall(wall, 'w-front-a', -9, -0.9, 6.85, 7.15, H, 0, false);
  c.wall(wall, 'w-front-b', 0.9, 9, 6.85, 7.15, H, 0, false);
  c.wall(wall, 'w-front-top', -0.9, 0.9, 6.85, 7.15, H - 2.45, 2.45, false);
  c.barrier('w-front-door-barrier', -0.95, 0.95, 6.8, 7.2);
  addDoorFrame(c, frame, true, -0.9, 0.9, 7.0, H, 2.45);

  // Automatic sliding glass door (closed, visual) behind the barrier.
  c.box('glass-light', 0.84, 2.25, 0.05, -0.44, 1.24, 6.96, { uvTile: 1.4 });
  c.box('glass-light', 0.84, 2.25, 0.05, 0.44, 1.24, 6.96, { uvTile: 1.4 });
  c.box(frame, 0.07, 2.35, 0.1, -0.9, 1.22, 6.98, { uvTile: 1 });
  c.box(frame, 0.07, 2.35, 0.1, 0, 1.22, 6.98, { uvTile: 1 });
  c.box(frame, 0.07, 2.35, 0.1, 0.9, 1.22, 6.98, { uvTile: 1 });
  c.box('metal-dark', 0.22, 0.12, 0.12, 0, 2.42, 6.94, { uvTile: 1 });

  // Entrance mat.
  c.box('fabric-green', 2.4, 0.025, 1.0, 0, 0.022, 6.15, { uvTile: 1.4 });

  // Four grocery aisles with goods on both shelf levels.
  const shelfX = [-5.4, -2.0, 1.4, 4.8];
  const goods: readonly MaterialKey[] = ['fabric-red', 'fabric-green', 'fabric-blue', 'fabric-cream', 'plaster-yellow', 'plaster-terracotta'];
  shelfX.forEach((x, i) => {
    c.furniture('wood', `shelf-${i}`, 1.2, 1.75, 5.0, x, -2.2, 0, 1.6);
    // Back panel, shelf lips and top cap.
    c.box('wood-dark', 1.26, 1.84, 0.08, x, 0.92, -4.72, { uvTile: 1.4 });
    c.box(trim, 1.3, 0.06, 5.06, x, 1.78, -2.2, { uvTile: 1.4 });
    for (const level of [0.45, 0.95, 1.45] as const) {
      c.box('wood-dark', 1.22, 0.04, 4.9, x, level - 0.06, -2.2, { uvTile: 1.4 });
      for (let k = 0; k < 7; k += 1) {
        const z = -4.35 + k * 0.68;
        const mat = goods[(i * 3 + k + Math.round(level * 10)) % goods.length];
        const h = 0.18 + ((i + k) % 3) * 0.06;
        c.box(mat, 0.28, h, 0.34, x - 0.3, level + h / 2, z, { uvTile: 1 });
        c.box(goods[(i + k + 2) % goods.length], 0.3, h * 0.9, 0.32, x + 0.28, level + h * 0.45, z, { uvTile: 1 });
      }
    }
  });

  // Checkout counter near the entrance / right wall.
  c.furniture('wood-dark', 'counter', 3.0, 1.0, 1.1, 6.1, 2.9, 0, 1.6);
  c.box(trim, 3.08, 0.08, 1.18, 6.1, 1.04, 2.9, { uvTile: 1.4 });
  c.box('metal-dark', 0.56, 0.36, 0.42, 6.4, 1.26, 2.9, { uvTile: 1 });
  c.box('glass', 0.24, 0.2, 0.05, 6.4, 1.48, 2.74, { uvTile: 1 });
  c.box(frame, 0.08, 0.16, 0.3, 5.6, 1.15, 2.9, { uvTile: 1 });
  c.box(frame, 0.08, 0.16, 0.3, 6.65, 1.15, 2.9, { uvTile: 1 });

  // Chest freezer along the back wall.
  c.furniture('plaster-white', 'freezer', 3.4, 0.95, 0.95, -4.6, -6.15, 0, 1.8);
  c.box('glass-light', 3.15, 0.06, 0.72, -4.6, 0.99, -6.15, { uvTile: 1.4 });
  c.box('metal-galvanized', 3.3, 0.06, 0.88, -4.6, 0.03, -6.15, { uvTile: 1 });

  // Produce crates near the left front corner.
  for (let i = 0; i < 2; i += 1) {
    const x = -7.2;
    const z = 2.4 + i * 1.5;
    c.furniture('wood', `produce-crate-${i}`, 1.3, 0.72, 1.2, x, z, 0, 1.2);
    const produce: readonly MaterialKey[] = i === 0 ? ['fabric-red', 'fabric-green'] : ['plaster-yellow', 'fabric-green'];
    for (let k = 0; k < 6; k += 1) {
      c.sphere(produce[k % 2], 0.13, x - 0.36 + (k % 3) * 0.36, 0.84, z - 0.24 + Math.floor(k / 3) * 0.48);
    }
  }

  // Light accents / exit sign above the door.
  c.box('metal-green', 0.9, 0.24, 0.06, 0, 2.66, 6.82, { uvTile: 1 });
  c.box('lamp-glow', 0.58, 0.06, 0.07, 0, 2.66, 6.78, { uvTile: 0 });

  return c;
}

function buildPlayerHouse(materials: MaterialLibrary): InteriorBuild {
  const c = new InteriorBuild(12, materials);
  const H = 2.8;
  const wall: MaterialKey = 'plaster-cream';
  const frame: MaterialKey = 'frame-wood';

  // Floor and ceiling.
  c.box('wood', 12, 0.2, 10, 0, -0.1, 0, { uvTile: 2.4 });
  c.box('plaster-white', 12, 0.2, 10, 0, H + 0.1, 0, { uvTile: 3 });
  // Tiled kitchen strip and bathroom floor.
  c.box('ceramic', 4.7, 0.02, 3.5, -3.4, 0.01, -3.15, { uvTile: 1.5 });
  c.box('ceramic-blue', 5.7, 0.02, 6.2, 2.95, 0.012, 1.75, { uvTile: 1.5 });

  // Outer walls.
  c.wall(wall, 'w-back', -6.15, 6.15, -5.15, -4.85, H);
  c.wall(wall, 'w-left', -6.15, -5.85, -5.15, 5.15, H);
  c.wall(wall, 'w-right', 5.85, 6.15, -5.15, 5.15, H);
  c.ceilingOccluder(-6.15, 6.15, -5.15, 5.15, H);
  c.cameraBoxes.push({ minX: -6.15, maxX: 6.15, minZ: 4.85, maxZ: 5.15, minY: 0, maxY: H });
  // Front wall with a 2.0 m entrance opening centred on x = 0.
  c.wall(wall, 'w-front-a', -6, -1.0, 4.85, 5.15, H, 0, false);
  c.wall(wall, 'w-front-b', 1.0, 6, 4.85, 5.15, H, 0, false);
  c.wall(wall, 'w-front-top', -1.0, 1.0, 4.85, 5.15, H - 2.25, 2.25, false);
  c.barrier('w-front-door-barrier', -1.05, 1.05, 4.8, 5.2);
  addDoorFrame(c, frame, true, -1.0, 1.0, 5.0, H, 2.25);
  // Closed entrance door (visual).
  c.box('wood-green', 1.92, 2.2, 0.07, 0, 1.11, 4.93, { uvTile: 1.2 });
  c.box('wood-dark', 0.62, 0.55, 0.03, -0.45, 1.55, 4.89, { uvTile: 1.2 });
  c.box('wood-dark', 0.62, 0.55, 0.03, -0.45, 0.72, 4.89, { uvTile: 1.2 });
  c.box('glass', 0.5, 0.42, 0.03, 0.43, 1.55, 4.89, { uvTile: 1.2 });
  c.box('wood-dark', 0.5, 0.42, 0.03, 0.43, 0.72, 4.89, { uvTile: 1.2 });
  c.cylinder('metal-galvanized', 0.035, 0.035, 0.12, 0.72, 1.08, 4.86, { rx: Math.PI / 2, segments: 8 });
  // Entrance mat just inside the door.
  c.box('fabric-green', 2.0, 0.022, 0.95, 0, 0.021, 4.25, { uvTile: 1.3 });

  // --- Inner walls with real walkable openings -----------------------------
  // w-mid (x = 0) separates living/kitchen from bedroom + bath/hall.
  // Openings: bedroom door z [-3.3, -2.0], bath/hall doorway z [-0.15, 1.25],
  // and the foyer stays open from z = 1.85 to the front wall.
  c.wall(wall, 'w-mid-a', -0.1, 0.1, -4.85, -3.3, H);
  c.wall(wall, 'w-mid-b', -0.1, 0.1, -2.0, -0.15, H);
  c.wall(wall, 'w-mid-c', -0.1, 0.1, 1.25, 1.85, H);
  addDoorFrame(c, frame, false, -3.3, -2.0, 0, H, 2.1);
  addDoorFrame(c, frame, false, -0.15, 1.25, 0, H, 2.1);

  // w-bedbath (z = -1.4) separates bedroom from the bath/hall room, with a
  // comfortable 1.35 m doorway at x [4.0, 5.35].
  c.wall(wall, 'w-bedbath-a', 0.1, 4.0, -1.5, -1.3, H);
  c.wall(wall, 'w-bedbath-b', 5.35, 5.85, -1.5, -1.3, H);
  c.box(wall, 1.35, H - 2.1, 0.2, 4.675, 2.1 + (H - 2.1) / 2, -1.4, { uvTile: 2 });
  c.cameraBoxes.push({ minX: 4.0, maxX: 5.35, minZ: -1.5, maxZ: -1.3, minY: 2.1, maxY: H });
  addDoorFrame(c, frame, true, 4.0, 5.35, -1.4, H, 2.1);

  // --- Living room ---------------------------------------------------------
  c.furniture('fabric-blue', 'sofa', 0.92, 0.72, 2.0, -5.25, 2.0, 0, 1.4);
  c.box('fabric-blue', 0.24, 0.42, 2.0, -5.62, 0.92, 2.0, { uvTile: 1.4 });
  c.box('fabric-blue', 0.86, 0.2, 0.22, -5.25, 0.78, 1.05, { uvTile: 1.4 });
  c.box('fabric-blue', 0.86, 0.2, 0.22, -5.25, 0.78, 2.95, { uvTile: 1.4 });
  c.box('fabric-cream', 0.3, 0.42, 0.36, -5.25, 0.94, 1.55, { uvTile: 1.2 });
  c.box('fabric-red', 0.3, 0.42, 0.36, -5.25, 0.94, 2.5, { uvTile: 1.2 });
  c.box('fabric-cream', 3.0, 0.022, 2.1, -3.5, 0.022, 2.0, { uvTile: 1.4 });
  c.furniture('wood-dark', 'table', 1.15, 0.42, 0.65, -3.35, 2.0, 0, 1.4);
  c.box('wood', 1.3, 0.06, 0.8, -3.35, 0.45, 2.0, { uvTile: 1.4 });
  // Low media unit in the foyer, facing the living room.
  c.furniture('wood-dark', 'media-unit', 0.45, 0.55, 1.6, 1.35, 3.4, 0, 1.4);
  c.box('metal-dark', 0.08, 0.62, 1.05, 1.14, 1.25, 3.4, { uvTile: 1.2 });
  c.box('glass', 0.02, 0.52, 0.92, 1.09, 1.25, 3.4, { uvTile: 1.2 });

  // --- Kitchen (back-left) -------------------------------------------------
  c.furniture('plaster-white', 'kitchen-counter', 0.65, 0.9, 3.2, -5.5, -2.7, 0, 1.6);
  c.box('wood-dark', 0.72, 0.07, 3.28, -5.48, 0.93, -2.7, { uvTile: 1.4 });
  c.box('metal-galvanized', 0.42, 0.03, 0.62, -5.5, 0.97, -2.6, { uvTile: 1 });
  c.cylinder('metal-galvanized', 0.025, 0.025, 0.3, -5.68, 1.12, -2.6, { segments: 8 });
  c.box('metal-dark', 0.42, 0.05, 0.52, -5.5, 1.04, -1.5, { uvTile: 1 });
  c.box('metal-dark', 0.45, 0.85, 0.62, -5.48, 1.62, -3.3, { uvTile: 1.4 });
  c.furniture('metal-galvanized', 'fridge', 0.82, 1.85, 0.82, -2.2, -4.42, 0, 1.8);
  c.box('metal-dark', 0.06, 0.52, 0.05, -1.78, 1.2, -4.42, { uvTile: 1 });
  c.furniture('wood', 'dining-table', 1.1, 0.74, 0.78, -3.1, 0.35, 0, 1.4);
  c.box('wood', 1.25, 0.06, 0.9, -3.1, 0.78, 0.35, { uvTile: 1.4 });
  c.box('wood-dark', 0.42, 0.45, 0.42, -4.05, 0.225, 0.35, { uvTile: 1.2 });
  c.box('wood-dark', 0.42, 0.45, 0.42, -2.15, 0.225, 0.35, { uvTile: 1.2 });
  c.cylinder('lamp-glow', 0.16, 0.2, 0.22, -3.1, 1.65, 0.35, { segments: 10 });

  // --- Bedroom (back-right) ------------------------------------------------
  c.furniture('wood-dark', 'bed', 2.2, 0.42, 1.85, 4.05, -3.45, 0, 1.5);
  c.box('fabric-cream', 2.06, 0.22, 1.72, 4.05, 0.53, -3.45, { uvTile: 1.5 });
  c.box('fabric-blue', 2.06, 0.08, 1.1, 4.05, 0.66, -3.06, { uvTile: 1.5 });
  c.box('wood-dark', 2.3, 1.05, 0.12, 4.05, 0.525, -4.72, { uvTile: 1.5 });
  c.box('fabric-cream', 0.72, 0.16, 0.42, 3.55, 0.72, -4.2, { uvTile: 1.2 });
  c.box('fabric-cream', 0.72, 0.16, 0.42, 4.6, 0.72, -4.2, { uvTile: 1.2 });
  c.furniture('wood-dark', 'nightstand', 0.52, 0.5, 0.46, 5.5, -4.5, 0, 1.2);
  c.cylinder('lamp-glow', 0.1, 0.14, 0.24, 5.5, 0.64, -4.5, { segments: 8 });
  c.furniture('wood-dark', 'wardrobe', 1.5, 2.15, 0.6, 1.6, -4.48, 0, 1.6);
  c.box('glass', 0.62, 1.72, 0.03, 1.22, 1.14, -4.16, { uvTile: 1.4 });
  c.box('glass', 0.62, 1.72, 0.03, 1.98, 1.14, -4.16, { uvTile: 1.4 });
  c.box('wood', 0.08, 1.8, 0.04, 1.6, 1.12, -4.15, { uvTile: 1.4 });
  c.cylinder('metal-galvanized', 0.025, 0.025, 0.16, 1.45, 1.05, -4.12, { segments: 7 });
  c.cylinder('metal-galvanized', 0.025, 0.025, 0.16, 1.75, 1.05, -4.12, { segments: 7 });
  c.box('fabric-green', 1.6, 0.022, 1.0, 3.6, 0.022, -2.0, { uvTile: 1.3 });
  // Small window display on the back wall of the bedroom (visual only).
  c.box('glass', 1.1, 0.9, 0.04, 3.0, 1.7, -4.82, { uvTile: 1.2 });
  c.box(frame, 1.26, 0.08, 0.14, 3.0, 2.19, -4.79, { uvTile: 1.2 });
  c.box(frame, 1.26, 0.08, 0.2, 3.0, 1.2, -4.77, { uvTile: 1.2 });
  c.box(frame, 0.06, 0.9, 0.08, 3.0, 1.7, -4.78, { uvTile: 1.2 });

  // --- Casa de banho / hall (front-right) ----------------------------------
  c.furniture('ceramic', 'toilet-bowl', 0.44, 0.42, 0.62, 5.45, 0.15, 0, 1.1);
  c.box('ceramic', 0.5, 0.78, 0.2, 5.52, 0.39, -0.25, { uvTile: 1.2 });
  c.furniture('ceramic', 'sink-cabinet', 0.82, 0.82, 0.46, 5.4, 1.75, 0, 1.3);
  c.box('ceramic', 0.86, 0.1, 0.5, 5.4, 0.87, 1.75, { uvTile: 1.2 });
  c.cylinder('metal-galvanized', 0.025, 0.025, 0.24, 5.62, 1.0, 1.75, { segments: 8 });
  c.box('glass', 0.04, 0.85, 0.9, 5.76, 1.72, 1.2, { uvTile: 1.2 });
  c.furniture('ceramic', 'bathtub', 0.82, 0.56, 1.75, 4.9, 3.65, 0, 1.4);
  c.box('glass-light', 0.62, 0.06, 1.5, 4.9, 0.58, 3.65, { uvTile: 1.2 });
  c.cylinder('metal-galvanized', 0.025, 0.025, 0.3, 4.5, 0.75, 4.35, { segments: 8 });
  c.box('fabric-blue', 0.7, 0.022, 1.0, 2.0, 0.024, 2.8, { uvTile: 1.3 });

  // Hall storage bench near the entrance (right foyer).
  c.furniture('wood', 'hall-bench', 1.2, 0.45, 0.42, 2.1, 4.4, 0, 1.3);

  return c;
}

function finalizeInterior(def: InteriorDefinition, c: InteriorBuild, ownsMaterials: boolean): InteriorInstance {
  const group = new Group();
  group.name = `interior-${def.id}`;
  const meshes = c.builder.build({
    name: `interior-${def.id}`,
    castShadow: true,
    receiveShadow: true,
  });
  group.add(meshes);

  const lightSpecs: readonly LightSpec[] =
    def.kind === 'supermarket'
      ? [
          { x: -4.8, y: 2.8, z: -2.2, intensity: 9, distance: 11 },
          { x: 0, y: 2.8, z: -2.2, intensity: 9, distance: 11 },
          { x: 4.8, y: 2.8, z: -2.2, intensity: 9, distance: 11 },
          { x: 0, y: 2.8, z: 3.2, intensity: 8, distance: 10 },
          { x: -5.8, y: 2.6, z: 3.2, intensity: 6, distance: 8 },
        ]
      : def.kind === 'cantina'
      ? [
          { x: 0, y: 2.5, z: 0.5, intensity: 7, distance: 8 },
          { x: -2.2, y: 2.4, z: -2.0, intensity: 5, distance: 6.5 },
          { x: 2.0, y: 2.4, z: -2.0, intensity: 5, distance: 6.5 },
        ]
      : def.kind === 'terrace'
      ? [
          { x: 0, y: 3.5, z: 0, intensity: 10, distance: 18 },
          { x: -3, y: 3.0, z: -2, intensity: 6, distance: 12 },
          { x: 3, y: 3.0, z: 2, intensity: 6, distance: 12 },
        ]
      : [
          { x: -3.2, y: 2.35, z: 1.6, intensity: 7, distance: 8 },
          { x: -3.0, y: 2.35, z: -3.2, intensity: 6, distance: 7 },
          { x: 3.2, y: 2.35, z: -3.1, intensity: 7, distance: 7.5 },
          { x: 3.6, y: 2.35, z: 2.2, intensity: 6, distance: 7.5 },
        ];
  for (const light of c.lights(lightSpecs)) {
    group.add(light);
  }

  let disposed = false;
  return {
    definition: def,
    group,
    collision: c.collision,
    cameraBoxes: [...c.cameraBoxes],
    dispose() {
      if (disposed) {
        return;
      }
      disposed = true;
      group.traverse((object) => {
        const mesh = object as { isMesh?: boolean; geometry?: { dispose(): void } };
        if (mesh.isMesh && mesh.geometry) {
          mesh.geometry.dispose();
        }
        const light = object as { isLight?: boolean; dispose?: () => void };
        if (light.isLight && typeof light.dispose === 'function') {
          light.dispose();
        }
      });
      group.clear();
      if (ownsMaterials) {
        c.materials.dispose();
      }
    },
  };
}

/**
 * Builds an interior scene with one merged mesh per material (reusing the
 * game's MaterialLibrary when supplied) and a matching collision/camera model.
 */
function buildCantina(materials: MaterialLibrary): InteriorBuild {
  const c = new InteriorBuild(12, materials);
  const H = 2.8;
  const wall: MaterialKey = 'plaster-cream';
  const frame: MaterialKey = 'frame-wood';

  c.box('ceramic', 8, 0.2, 8, 0, -0.1, 0, { uvTile: 2 });
  c.box('plaster-white', 8, 0.2, 8, 0, H + 0.1, 0, { uvTile: 3 });
  c.wall(wall, 'w-back', -4.15, 4.15, -4.15, -3.85, H);
  c.wall(wall, 'w-left', -4.15, -3.85, -4.15, 4.15, H);
  c.wall(wall, 'w-right', 3.85, 4.15, -4.15, 4.15, H);
  c.ceilingOccluder(-4.15, 4.15, -4.15, 4.15, H);
  c.cameraBoxes.push({ minX: -4.15, maxX: 4.15, minZ: 3.85, maxZ: 4.15, minY: 0, maxY: H });
  // front wall with entrance
  c.wall(wall, 'w-front-a', -4, -0.9, 3.85, 4.15, H, 0, false);
  c.wall(wall, 'w-front-b', 0.9, 4, 3.85, 4.15, H, 0, false);
  c.wall(wall, 'w-front-top', -0.9, 0.9, 3.85, 4.15, H - 2.2, 2.2, false);
  c.barrier('w-front-door-barrier', -0.95, 0.95, 3.8, 4.2);
  addDoorFrame(c, frame, true, -0.9, 0.9, 4.0, H, 2.2);
  c.box('wood-green', 1.72, 2.15, 0.07, 0, 1.08, 3.93, { uvTile: 1.2 });
  c.cylinder('metal-galvanized', 0.03, 0.03, 0.1, 0.62, 1.05, 3.86, { rx: Math.PI / 2, segments: 8 });

  // counter / balcão
  c.furniture('wood-dark', 'counter', 2.6, 1.0, 0.8, 0, 0.9, 0, 1.5);
  c.box('wood', 2.7, 0.06, 0.9, 0, 1.03, 0.9, { uvTile: 1.4 });
  c.box('metal-galvanized', 0.5, 0.04, 0.35, -0.8, 1.07, 0.85, { uvTile: 1 });
  c.box('fabric-red', 0.28, 0.12, 0.2, 0.1, 1.12, 0.8, { uvTile: 1 });
  c.box('fabric-blue', 0.22, 0.16, 0.22, 0.5, 1.14, 0.9, { uvTile: 1 });

  // shelves behind counter
  c.furniture('wood', 'shelf-back', 0.45, 1.9, 2.6, 3.4, -1.2, 0, 1.5);
  for (const y of [0.45, 0.9, 1.35, 1.75]) {
    c.box('wood-dark', 0.5, 0.04, 2.7, 3.4, y, -1.2, { uvTile: 1.2 });
  }
  // products
  const colors: MaterialKey[] = ['fabric-red','fabric-blue','fabric-green','plaster-yellow','fabric-cream','plaster-terracotta'];
  for (let i=0;i<18;i++){ const y = 0.55 + Math.floor(i/6)*0.45; const z = -2.2 + (i%6)*0.45; c.box(colors[i%colors.length], 0.12, 0.18, 0.12, 3.3, y, z, { uvTile: 1 }); }

  // fridge / cold drinks
  c.furniture('metal-galvanized', 'fridge', 0.9, 1.8, 0.7, -3.2, -3.2, 0, 1.6);
  c.box('glass-light', 0.72, 1.3, 0.04, -3.2, 1.0, -2.84, { uvTile: 1.2 });
  c.box('fabric-blue', 0.18, 0.24, 0.14, -3.2, 0.5, -3.2, { uvTile: 1 });
  c.box('fabric-green', 0.18, 0.24, 0.14, -3.0, 0.5, -3.2, { uvTile: 1 });

  // small table for waiting
  c.furniture('wood-dark', 'table', 0.9, 0.75, 0.7, -2.0, 2.0, 0, 1.4);
  c.box('wood', 1.0, 0.06, 0.8, -2.0, 0.78, 2.0, { uvTile: 1.4 });
  c.box('wood-dark', 0.4, 0.45, 0.4, -2.7, 0.225, 2.0, { uvTile: 1.2 });
  c.box('wood-dark', 0.4, 0.45, 0.4, -1.3, 0.225, 2.0, { uvTile: 1.2 });

  // poster/sign
  c.box('fabric-cream', 1.0, 0.7, 0.04, -1.5, 1.8, -3.82, { uvTile: 1 });
  c.box('fabric-red', 0.7, 0.12, 0.05, -1.5, 2.0, -3.8, { uvTile: 1 });

  return c;
}

function buildTerrace(materials: MaterialLibrary): InteriorBuild {
  const c = new InteriorBuild(12, materials);
  const H = 1.2; // railing height
  // rooftop floor
  c.box('concrete-light', 10, 0.25, 8, 0, -0.125, 0, { uvTile: 2.5 });
  // low parapet/railing
  c.wall('concrete', 'rail-back', -5.1, 5.1, -4.1, -3.9, H);
  c.wall('concrete', 'rail-left', -5.1, -4.9, -4.1, 4.1, H);
  c.wall('concrete', 'rail-right', 4.9, 5.1, -4.1, 4.1, H);
  c.wall('concrete', 'rail-front-a', -5.1, -1.0, 3.9, 4.1, H);
  c.wall('concrete', 'rail-front-b', 1.0, 5.1, 3.9, 4.1, H);
  // stair access opening barrier low step marker
  c.box('concrete', 2.0, 0.1, 0.3, 0, 0.05, 3.95, { uvTile: 1 });
  // small water tank / rooftop room hint
  c.furniture('metal-galvanized', 'tank', 1.2, 1.2, 1.2, 3.2, -2.6, 0, 1.5);
  c.box('concrete', 1.6, 0.25, 1.6, 3.2, 0.125, -2.6, { uvTile: 1.2 });
  // bench
  c.furniture('wood', 'bench-seat', 1.6, 0.45, 0.5, -2.5, 2.6, 0, 1.2);
  c.furniture('wood-dark', 'bench-back', 1.6, 0.5, 0.1, -2.5, 3.0, 0, 1.2);
  // planter
  c.furniture('ceramic', 'planter', 1.2, 0.5, 0.5, -3.6, -2.8, 0, 1.1);
  c.box('grass', 1.0, 0.15, 0.35, -3.6, 0.55, -2.8, { uvTile: 1 });
  // clothesline/pole simple
  c.cylinder('metal-galvanized', 0.05, 0.05, 2.0, -1.5, 1.0, -2.5, { segments: 8 });
  c.cylinder('metal-galvanized', 0.05, 0.05, 2.0, 1.5, 1.0, -2.5, { segments: 8 });
  c.box('fabric-cream', 3.0, 0.02, 0.25, 0, 1.8, -2.5, { uvTile: 1 });
  // no ceiling occluders (open sky)
  c.cameraBoxes.push({ minX: -5.1, maxX: 5.1, minZ: -4.1, maxZ: -3.9, minY: 0, maxY: H });
  c.cameraBoxes.push({ minX: -5.1, maxX: -4.9, minZ: -4.1, maxZ: 4.1, minY: 0, maxY: H });
  c.cameraBoxes.push({ minX: 4.9, maxX: 5.1, minZ: -4.1, maxZ: 4.1, minY: 0, maxY: H });
  c.cameraBoxes.push({ minX: -5.1, maxX: -1.0, minZ: 3.9, maxZ: 4.1, minY: 0, maxY: H });
  c.cameraBoxes.push({ minX: 1.0, maxX: 5.1, minZ: 3.9, maxZ: 4.1, minY: 0, maxY: H });
  return c;
}

export function createInterior(def: InteriorDefinition, sharedMaterials?: MaterialLibrary): InteriorInstance {
  const materials = sharedMaterials ?? new MaterialLibrary();
  const build = def.kind === 'supermarket' ? buildSupermarket(materials)
    : def.kind === 'cantina' ? buildCantina(materials)
    : def.kind === 'terrace' ? buildTerrace(materials)
    : buildPlayerHouse(materials);
  return finalizeInterior(def, build, sharedMaterials === undefined);
}
