import {
  BufferAttribute,
  BufferGeometry,
  Vector3,
} from 'three';
import type { Group, Matrix4 } from 'three';
import type { MaterialKey } from '../materials/MaterialKeys';
import type { MaterialLibrary } from '../materials/MaterialLibrary';
import { StaticMeshBuilder, localMatrix } from '../materials/StaticMeshBuilder';
import type { Aabb3D } from '../../physics/CameraCollision';
import {
  facingToYaw,
  footprintFor,
  type Rect,
} from '../../world/WorldCoordinates';
import type { BuildingDefinition, WindowStyle } from './BuildingDefinitions';
import { buildingHash, resolveDoorLocalX } from './BuildingEntrance';

type FacadeSide = 'front' | 'back' | 'east' | 'west';
type P3 = readonly [number, number, number];

const BASE_HEIGHT = 0.34;
const PLINTH_TOP = 0.4;

const hashString = buildingHash;

interface FaceDefinition {
  readonly points: readonly P3[];
}

/** Builds a roof surface from planar polygons, scaling UVs to roof tiles. */
function createRoofGeometry(faces: readonly FaceDefinition[], uvTile = 1.5): BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];

  for (const face of faces) {
    const a = new Vector3(...face.points[0]);
    for (let i = 1; i < face.points.length - 1; i += 1) {
      const b = new Vector3(...face.points[i]);
      const c = new Vector3(...face.points[i + 1]);
      const normal = new Vector3().subVectors(b, a).cross(new Vector3().subVectors(c, a)).normalize();
      for (const p of [a, b, c]) {
        positions.push(p.x, p.y, p.z);
        normals.push(normal.x, normal.y, normal.z);
        uvs.push(p.x / uvTile, (p.z + p.y * 0.7) / uvTile);
      }
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2));
  return geometry;
}

function createHipRoofGeometry(width: number, depth: number, rise: number, overhang: number): BufferGeometry {
  const w = width + overhang * 2;
  const d = depth + overhang * 2;
  const eaveY = -overhang * (rise / (depth / 2));
  const ridgeY = rise;
  const hw = w / 2;
  const hd = d / 2;

  if (w >= d) {
    const ridgeHalf = (w - d) / 2;
    const a: P3 = [-hw, eaveY, hd];
    const b: P3 = [hw, eaveY, hd];
    const c: P3 = [hw, eaveY, -hd];
    const e: P3 = [-hw, eaveY, -hd];
    const r1: P3 = [-ridgeHalf, ridgeY, 0];
    const r2: P3 = [ridgeHalf, ridgeY, 0];
    return createRoofGeometry([
      { points: [a, b, r2, r1] },
      { points: [c, e, r1, r2] },
      { points: [e, a, r1] },
      { points: [b, c, r2] },
    ]);
  }

  const ridgeHalf = (d - w) / 2;
  const a: P3 = [-hw, eaveY, hd];
  const b: P3 = [hw, eaveY, hd];
  const c: P3 = [hw, eaveY, -hd];
  const e: P3 = [-hw, eaveY, -hd];
  const rFront: P3 = [0, ridgeY, ridgeHalf];
  const rBack: P3 = [0, ridgeY, -ridgeHalf];
  return createRoofGeometry([
    { points: [a, b, rFront] },
    { points: [c, e, rBack] },
    { points: [e, a, rFront, rBack] },
    { points: [b, c, rBack, rFront] },
  ]);
}

function createGableEndsGeometry(width: number, rise: number, depth: number): BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const hw = width / 2;
  const hd = depth / 2 + 0.01;

  const addTriangle = (points: readonly P3[], normal: P3): void => {
    for (const p of points) {
      positions.push(p[0], p[1], p[2]);
      normals.push(normal[0], normal[1], normal[2]);
      uvs.push((p[0] + hw) / 2, p[1] / 2);
    }
  };

  addTriangle([[-hw, 0, hd], [hw, 0, hd], [0, rise, hd]], [0, 0, 1]);
  addTriangle([[hw, 0, -hd], [-hw, 0, -hd], [0, rise, -hd]], [0, 0, -1]);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2));
  return geometry;
}

interface BuildContext {
  readonly builder: StaticMeshBuilder;
  readonly def: BuildingDefinition;
  readonly halfW: number;
  readonly halfD: number;
  readonly wallTop: number;
  readonly seed: number;
  readonly doorLocalX: number;
  readonly doorMaterial: MaterialKey;
  readonly shutterMaterial: MaterialKey;
  readonly trim: ReturnType<MaterialLibrary['get']>;
  readonly frame: ReturnType<MaterialLibrary['get']>;
  readonly glass: ReturnType<MaterialLibrary['get']>;
  readonly glassLight: ReturnType<MaterialLibrary['get']>;
  readonly glassNight: ReturnType<MaterialLibrary['get']>;
  readonly glassOff: ReturnType<MaterialLibrary['get']>;
  readonly metalDark: ReturnType<MaterialLibrary['get']>;
}

export interface BuiltBuilding {
  readonly id: string;
  readonly group: Group;
  readonly footprint: Rect;
  /** Structural walls box (ground → wallHeight); never includes the open air above a roof. */
  readonly cameraBox: Aabb3D;
  /** Every camera occluder of this building: walls box first, then roof/rooftop solids. */
  readonly cameraOccluders: readonly Aabb3D[];
  readonly height: number;
  readonly meshCount: number;
}

/**
 * Parameterised building factory. One definition produces a complete facade:
 * plinth, walls, framed windows (real depth, sills, mullions, shutters and/or
 * grilles), doors, balconies, awnings, signboards, roof, water tank and
 * rooftop room. All pieces are merged per material by StaticMeshBuilder.
 */
export class BuildingFactory {
  private readonly materials: MaterialLibrary;

  public constructor(materials: MaterialLibrary) {
    this.materials = materials;
  }

  public build(def: BuildingDefinition): BuiltBuilding {
    const halfW = def.width / 2;
    const halfD = def.depth / 2;
    const seed = hashString(def.id);
    const builder = new StaticMeshBuilder();

    const doorMaterials: readonly MaterialKey[] = ['wood-dark', 'wood-green', 'wood-blue', 'wood'];
    const shutterMaterials: readonly MaterialKey[] = ['wood-green', 'wood-blue', 'wood-dark', 'frame-wood'];
    const ctx: BuildContext = {
      builder,
      def,
      halfW,
      halfD,
      wallTop: def.wallHeight,
      seed,
      doorLocalX: resolveDoorLocalX(def),
      doorMaterial: doorMaterials[Math.floor(seed * doorMaterials.length) % doorMaterials.length],
      shutterMaterial: shutterMaterials[Math.floor(seed * 97) % shutterMaterials.length],
      trim: this.materials.get(def.trim),
      frame: this.materials.get(def.frame),
      glass: this.materials.get('glass'),
      glassLight: this.materials.get('glass-light'),
    glassNight: this.materials.get('glass-night'),
    glassOff: this.materials.get('glass-off'),
      metalDark: this.materials.get('metal-dark'),
    };

    this.addShell(ctx);
    this.addRoof(ctx);
    if (def.storefront) {
      this.addStorefront(ctx);
    }
    this.addWindowsAndDoors(ctx, def.storefront !== undefined);
    this.addBalconies(ctx);
    if (def.porch) {
      this.addPorch(ctx);
    }

    const group = builder.build({ name: def.id, castShadow: true, receiveShadow: true });
    group.position.set(def.center.x, 0, def.center.z);
    group.rotation.y = facingToYaw(def.facing);

    const footprint = footprintFor(def.center, def.width, def.depth, def.facing);
    const roofExtra = def.roofType === 'flat' ? (def.waterTank || def.rooftopRoom ? 2.7 : 0.85) : def.roofRise ?? 1.5;
    const totalHeight = def.wallHeight + roofExtra;
    // The structural camera occluder follows the enclosed walls only (ground →
    // wall top). Overhanging balconies, porches and eaves are thin and sit above
    // the player's torso; inflating the walls box to cover them would swallow the
    // follow target whenever the player hugs a facade, collapsing the third-person
    // camera into the character. The volume above the wall top is covered by
    // separate roof/rooftop occluders (sloped roof volume, parapets, rooftop room,
    // water tank, solar panels), so a walkable roof/terrace and any future elevated
    // floor stay in open air above the walls instead of inside one tall box.
    const cameraBox = this.makeCameraBox(footprint, def.wallHeight);
    const cameraOccluders: Aabb3D[] = [
      cameraBox,
      ...this.makeRoofCameraBoxes(def, def.wallHeight, totalHeight),
    ];

    return {
      id: def.id,
      group,
      footprint,
      cameraBox,
      cameraOccluders,
      height: totalHeight,
      meshCount: group.children.length,
    };
  }

  private makeCameraBox(footprint: Rect, height: number): Aabb3D {
    const { minX, maxX, minZ, maxZ } = footprint;
    return { minX, maxX, minZ, maxZ, minY: 0, maxY: height };
  }

  /** Occluders for the roof solids that sit above the structural walls. */
  private makeRoofCameraBoxes(def: BuildingDefinition, wallHeight: number, totalHeight: number): Aabb3D[] {
    const boxes: Aabb3D[] = [];
    if (def.roofType !== 'flat') {
      // Sloped roofs fill the volume above the walls up to the ridge.
      const footprint = footprintFor(def.center, def.width, def.depth, def.facing);
      boxes.push({ ...footprint, minY: wallHeight, maxY: totalHeight });
      return boxes;
    }

    // Flat roof: only the parapet ring and the actual rooftop fixtures are solid;
    // the air above the deck stays free for the camera and elevated players.
    const roofBase = wallHeight + 0.1;
    const parapetTop = wallHeight + 0.58 + 0.08;
    const t = 0.22;
    const hw = def.width / 2;
    const hd = def.depth / 2;
    boxes.push(this.localBoxToWorldAabb(def, 0, hd - t / 2, hw, t / 2, wallHeight, parapetTop));
    boxes.push(this.localBoxToWorldAabb(def, 0, -hd + t / 2, hw, t / 2, wallHeight, parapetTop));
    boxes.push(this.localBoxToWorldAabb(def, hw - t / 2, 0, t / 2, hd - t, wallHeight, parapetTop));
    boxes.push(this.localBoxToWorldAabb(def, -hw + t / 2, 0, t / 2, hd - t, wallHeight, parapetTop));

    // Fixtures modelled by addRoof(): keep these sizes in sync with
    // addWaterTank / addRooftopRoom / addSolarPanel.
    if (def.waterTank) {
      boxes.push(
        this.localBoxToWorldAabb(
          def,
          def.width * 0.28,
          -def.depth * 0.22,
          0.85,
          0.85,
          roofBase,
          roofBase + 1.78,
        ),
      );
    }
    if (def.rooftopRoom) {
      boxes.push(
        this.localBoxToWorldAabb(
          def,
          -def.width * 0.24,
          -def.depth * 0.18,
          1.35 + 0.12,
          1.1 + 0.12,
          roofBase,
          roofBase + 2.15 + 0.12,
        ),
      );
    }
    if (def.kind === 'apartment' || def.kind === 'mixed-use') {
      boxes.push(
        this.localBoxToWorldAabb(
          def,
          def.width * 0.26,
          def.depth * 0.2,
          1.3,
          0.85,
          roofBase,
          roofBase + 0.85,
        ),
      );
    }
    return boxes;
  }

  /** Axis-aligned world box for a local building-space box (rotated by facing). */
  private localBoxToWorldAabb(
    def: BuildingDefinition,
    localX: number,
    localZ: number,
    halfWidth: number,
    halfDepth: number,
    minY: number,
    maxY: number,
  ): Aabb3D {
    const yaw = facingToYaw(def.facing);
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    let minX = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let minZ = Number.POSITIVE_INFINITY;
    let maxZ = Number.NEGATIVE_INFINITY;
    for (const sx of [-1, 1] as const) {
      for (const sz of [-1, 1] as const) {
        const lx = localX + sx * halfWidth;
        const lz = localZ + sz * halfDepth;
        // Same transform as group.rotation.y = facingToYaw(def.facing).
        const wx = def.center.x + lx * cos + lz * sin;
        const wz = def.center.z - lx * sin + lz * cos;
        minX = Math.min(minX, wx);
        maxX = Math.max(maxX, wx);
        minZ = Math.min(minZ, wz);
        maxZ = Math.max(maxZ, wz);
      }
    }
    return { minX, maxX, minY, maxY, minZ, maxZ };
  }

  private addShell(c: BuildContext): void {
    const { builder: b, def, halfW, halfD, wallTop } = c;
    const wallMat = this.materials.get(def.wall);
    const plinthMat = this.materials.get(def.plinth ?? 'concrete');

    // Foundation plinth, slightly proud of the walls on all sides.
    b.addBox(plinthMat, def.width + 0.16, PLINTH_TOP, def.depth + 0.16, 0, PLINTH_TOP / 2, 0, {
      uvTile: 2,
    });

    // Main walls.
    const wallHeight = wallTop - BASE_HEIGHT + 0.05;
    b.addBox(wallMat, def.width, wallHeight, def.depth, 0, BASE_HEIGHT + wallHeight / 2 - 0.05, 0, {
      uvTile: 2.4,
    });

    // Cornice / eaves band.
    b.addBox(c.trim, def.width + 0.3, 0.18, def.depth + 0.3, 0, wallTop - 0.1, 0, { uvTile: 2 });
    b.addBox(c.trim, def.width + 0.12, 0.12, def.depth + 0.12, 0, wallTop - 0.27, 0, { uvTile: 2 });

    // Corner pilasters on the facade side.
    for (const side of [-1, 1] as const) {
      b.addBox(
        c.trim,
        0.24,
        wallTop - BASE_HEIGHT - 0.32,
        0.1,
        side * (halfW - 0.12),
        BASE_HEIGHT + (wallTop - BASE_HEIGHT - 0.32) / 2,
        halfD + 0.02,
        { uvTile: 2 },
      );
    }

    // String courses between floors.
    for (let floor = 1; floor < def.floors; floor += 1) {
      const y = BASE_HEIGHT + floor * def.floorHeight - 0.04;
      b.addBox(c.trim, def.width + 0.1, 0.1, def.depth + 0.1, 0, y, 0, { uvTile: 2 });
    }

    // Decorative ceramic band near the top of the facade.
    if (def.accent) {
      const accentMat = this.materials.get(def.accent);
      const bandY = wallTop - 0.72;
      b.addBox(accentMat, def.width + 0.05, 0.24, 0.06, 0, bandY, halfD + 0.025, { uvTile: 1.2 });
      b.addBox(accentMat, 0.06, 0.24, def.depth + 0.05, halfW + 0.025, bandY, 0, { uvTile: 1.2 });
      b.addBox(accentMat, 0.06, 0.24, def.depth + 0.05, -halfW - 0.025, bandY, 0, { uvTile: 1.2 });
    }
  }

  private addRoof(c: BuildContext): void {
    const { builder: b, def, halfW, halfD, wallTop } = c;
    const roofMat = this.materials.get(def.roof);
    const roofRise = def.roofRise ?? Math.min(2.2, def.depth * 0.16);

    if (def.roofType === 'flat') {
      // Recessed roof deck surrounded by a parapet.
      b.addBox(
        this.materials.get('roof-deck'),
        def.width - 0.36,
        0.1,
        def.depth - 0.36,
        0,
        wallTop + 0.05,
        0,
        { uvTile: 3 },
      );
      const parapetH = 0.58;
      const parapetY = wallTop + parapetH / 2;
      const t = 0.22;
      b.addBox(this.materials.get(def.wall), def.width, parapetH, t, 0, parapetY, halfD - t / 2, {
        uvTile: 2.4,
      });
      b.addBox(this.materials.get(def.wall), def.width, parapetH, t, 0, parapetY, -halfD + t / 2, {
        uvTile: 2.4,
      });
      b.addBox(this.materials.get(def.wall), t, parapetH, def.depth - t * 2, halfW - t / 2, parapetY, 0, {
        uvTile: 2.4,
      });
      b.addBox(this.materials.get(def.wall), t, parapetH, def.depth - t * 2, -halfW + t / 2, parapetY, 0, {
        uvTile: 2.4,
      });
      // Coping stones.
      b.addBox(c.trim, def.width + 0.08, 0.08, 0.3, 0, wallTop + parapetH + 0.04, halfD - 0.11, {
        uvTile: 2,
      });
      b.addBox(c.trim, def.width + 0.08, 0.08, 0.3, 0, wallTop + parapetH + 0.04, -halfD + 0.11, {
        uvTile: 2,
      });
      b.addBox(c.trim, 0.3, 0.08, def.depth - 0.02, halfW - 0.11, wallTop + parapetH + 0.04, 0, {
        uvTile: 2,
      });
      b.addBox(c.trim, 0.3, 0.08, def.depth - 0.02, -halfW + 0.11, wallTop + parapetH + 0.04, 0, {
        uvTile: 2,
      });

      const roofBase = wallTop + 0.1;
      if (def.waterTank) {
        this.addWaterTank(c, def.width * 0.28, -def.depth * 0.22, roofBase);
      }
      if (def.rooftopRoom) {
        this.addRooftopRoom(c, -def.width * 0.24, -def.depth * 0.18, roofBase);
      }
      if (def.kind === 'apartment' || def.kind === 'mixed-use') {
        // Compact solar panel on flat roofs adds a contemporary Luanda detail.
        this.addSolarPanel(c, def.width * 0.26, def.depth * 0.2, roofBase + 0.02);
      }
      return;
    }

    // Sloped roofs (gable or hip) with generous overhang and block-coloured eaves.
    const overhang = 0.5;
    const eaveY = wallTop - overhang * (roofRise / halfD);
    if (def.roofType === 'gable') {
      const angle = Math.atan2(roofRise, halfD + overhang);
      const run = halfD + overhang;
      const panelLength = Math.hypot(run, roofRise) + 0.14;
      const yMid = (wallTop + roofRise + eaveY) / 2;
      // Front slope (+Z) and back slope (-Z).
      b.addBox(roofMat, def.width + overhang * 2, 0.14, panelLength, 0, yMid, run / 2, {
        uvTile: 1.5,
        rx: angle,
      });
      b.addBox(roofMat, def.width + overhang * 2, 0.14, panelLength, 0, yMid, -run / 2, {
        uvTile: 1.5,
        rx: -angle,
      });
      // Ridge cap.
      b.addBox(
        this.materials.get('roof-tile-weathered'),
        def.width + overhang * 2 + 0.1,
        0.12,
        0.34,
        0,
        wallTop + roofRise + 0.08,
        0,
        { uvTile: 1.5 },
      );
      // Gable end walls fill the triangular space under the slopes.
      const gable = createGableEndsGeometry(def.width, roofRise, def.depth);
      b.addGeometry(gable, this.materials.get(def.wall), 0, wallTop + 0.02, 0);
      // Bargeboards / fascia under the eaves.
      b.addBox(c.trim, 0.16, 0.2, panelLength, halfW + overhang - 0.06, yMid - 0.08, run / 2, {
        rx: angle,
        uvTile: 2,
      });
      b.addBox(c.trim, 0.16, 0.2, panelLength, halfW + overhang - 0.06, yMid - 0.08, -run / 2, {
        rx: -angle,
        uvTile: 2,
      });
      b.addBox(c.trim, 0.16, 0.2, panelLength, -halfW - overhang + 0.06, yMid - 0.08, run / 2, {
        rx: angle,
        uvTile: 2,
      });
      b.addBox(c.trim, 0.16, 0.2, panelLength, -halfW - overhang + 0.06, yMid - 0.08, -run / 2, {
        rx: -angle,
        uvTile: 2,
      });
      return;
    }

    // Hip roof.
    const hip = createHipRoofGeometry(def.width, def.depth, roofRise, overhang);
    b.addGeometry(hip, roofMat, 0, wallTop, 0);
    // Eave fascia around the perimeter.
    const eaveLow = eaveY;
    const fasciaH = 0.16;
    const w = def.width + overhang * 2;
    const d = def.depth + overhang * 2;
    b.addBox(c.trim, w, fasciaH, 0.1, 0, eaveLow - fasciaH / 2 + 0.03, d / 2 - 0.05, { uvTile: 2 });
    b.addBox(c.trim, w, fasciaH, 0.1, 0, eaveLow - fasciaH / 2 + 0.03, -d / 2 + 0.05, { uvTile: 2 });
    b.addBox(c.trim, 0.1, fasciaH, d, w / 2 - 0.05, eaveLow - fasciaH / 2 + 0.03, 0, { uvTile: 2 });
    b.addBox(c.trim, 0.1, fasciaH, d, -w / 2 + 0.05, eaveLow - fasciaH / 2 + 0.03, 0, { uvTile: 2 });
  }

  private addWaterTank(c: BuildContext, x: number, z: number, roofBase: number): void {
    const { builder: b } = c;
    const tankMat = this.materials.get(c.def.kind === 'shop' ? 'metal-galvanized' : 'container-blue');
    const frameMat = this.materials.get('metal-galvanized');
    const legs = 0.42;
    const tankY = roofBase + legs + 0.08;

    // Support platform with four legs.
    for (const sx of [-1, 1] as const) {
      for (const sz of [-1, 1] as const) {
        b.addBox(frameMat, 0.08, legs, 0.08, x + sx * 0.55, roofBase + legs / 2, z + sz * 0.55, {
          uvTile: 1,
        });
      }
    }
    b.addBox(frameMat, 1.5, 0.08, 1.5, x, tankY, z, { uvTile: 1 });
    // Ribbed cylindrical tank.
    const tankH = 1.12;
    b.addCylinder(tankMat, 0.6, 0.6, tankH, 14, x, tankY + 0.04 + tankH / 2, z, { uvTile: 1.2 });
    for (const offset of [0.25, 0.62, 0.95]) {
      b.addCylinder(tankMat, 0.625, 0.625, 0.045, 14, x, tankY + 0.04 + offset, z, { uvTile: 1.2 });
    }
    b.addCylinder(tankMat, 0.3, 0.34, 0.12, 12, x, tankY + 0.04 + tankH + 0.06, z, { uvTile: 1 });
    // Down pipe.
    b.addCylinder(frameMat, 0.035, 0.035, 1.35, 6, x - 0.52, roofBase + 0.68, z + 0.55, { uvTile: 1 });
  }

  private addRooftopRoom(c: BuildContext, x: number, z: number, roofBase: number): void {
    const { builder: b } = c;
    const roomW = 2.7;
    const roomD = 2.2;
    const roomH = 2.15;
    b.addBox(this.materials.get('plaster-white'), roomW, roomH, roomD, x, roofBase + roomH / 2, z, {
      uvTile: 2.2,
    });
    b.addBox(c.trim, roomW + 0.24, 0.12, roomD + 0.24, x, roofBase + roomH + 0.06, z, { uvTile: 2 });
    // Small door and window on the roof-facing side.
    b.addBox(this.materials.get('wood-dark'), 0.72, 1.82, 0.06, x - 0.55, roofBase + 0.94, z + roomD / 2 + 0.03, {
      uvTile: 1.2,
    });
    b.addBox(this.materials.get('glass'), 0.62, 0.58, 0.04, x + 0.62, roofBase + 1.35, z + roomD / 2 + 0.035, {
      uvTile: 1.2,
    });
    b.addBox(c.trim, 0.74, 0.06, 0.1, x + 0.62, roofBase + 1.04, z + roomD / 2 + 0.05, { uvTile: 1 });
  }

  private addSolarPanel(c: BuildContext, x: number, z: number, roofBase: number): void {
    const { builder: b } = c;
    const panelMat = this.materials.get('solar-panel');
    const frameMat = this.materials.get('metal-galvanized');
    const tilt = 0.42;
    // Two tilted modules on a low frame.
    for (const offset of [-0.65, 0.65]) {
      b.addBox(panelMat, 1.18, 0.06, 1.55, x + offset, roofBase + 0.5, z, {
        rx: tilt,
        uvTile: 0.9,
      });
      b.addBox(frameMat, 1.24, 0.05, 0.06, x + offset, roofBase + 0.2, z + 0.62, { uvTile: 1 });
      b.addBox(frameMat, 1.24, 0.05, 0.06, x + offset, roofBase + 0.8, z - 0.66, { uvTile: 1 });
    }
  }

  private addWindowsAndDoors(c: BuildContext, hasStorefront: boolean): void {
    const { def } = c;
    const style: WindowStyle = def.windows;
    const margin = 1.25;
    const spacing = (def.width - margin * 2) / style.columns;
    const bayCenters: number[] = [];
    for (let i = 0; i < style.columns; i += 1) {
      bayCenters.push(-c.halfW + margin + spacing * (i + 0.5));
    }
    const windowWidth = Math.min(1.38, spacing * 0.58);
    const upperHeight = 1.36;
    const groundWindowHeight = 1.3;

    const sideMargin = 1.35;
    const sideSpacing = (def.depth - sideMargin * 2) / Math.max(1, style.sideColumns);
    const sideCenters: number[] = [];
    for (let i = 0; i < style.sideColumns; i += 1) {
      sideCenters.push(-c.halfD + sideMargin + sideSpacing * (i + 0.5));
    }
    const sideWindowWidth = Math.min(1.2, sideSpacing * 0.58);

    for (let floor = 0; floor < def.floors; floor += 1) {
      const floorBase = BASE_HEIGHT + floor * def.floorHeight;
      const isGround = floor === 0;

      // Front facade: door + windows on the ground floor (unless a shopfront
      // occupies it), windows only on upper floors.
      if (!(isGround && hasStorefront)) {
        const doorHeight = Math.min(2.25, def.floorHeight - 0.85);
        if (isGround) {
          this.addDoor(c, 'front', c.doorLocalX, BASE_HEIGHT + doorHeight / 2, 1.02, doorHeight);
        }
        const doorClearance = windowWidth / 2 + 0.51 + 0.12;
        for (let i = 0; i < style.columns; i += 1) {
          if (isGround && Math.abs(bayCenters[i] - c.doorLocalX) < doorClearance) {
            continue;
          }
          const h = isGround ? groundWindowHeight : upperHeight;
          const centerY = floorBase + (isGround ? 1.56 : 1.58);
          this.addWindow(c, 'front', bayCenters[i], centerY, windowWidth, h, style);
        }
      }

      // Rear facade: windows.
      for (let i = 0; i < style.columns; i += 1) {
        this.addWindow(
          c,
          'back',
          bayCenters[i],
          floorBase + 1.58,
          windowWidth,
          isGround ? groundWindowHeight : upperHeight,
          style,
        );
      }

      // Side facades: windows along the depth.
      for (const side of ['east', 'west'] as const) {
        for (const along of sideCenters) {
          this.addWindow(
            c,
            side,
            along,
            floorBase + 1.58,
            sideWindowWidth,
            isGround ? groundWindowHeight : upperHeight,
            style,
          );
        }
      }
    }
  }

  private facadeMatrix(c: BuildContext, side: FacadeSide, along: number, y: number): Matrix4 {
    switch (side) {
      case 'front':
        return localMatrix(along, y, c.halfD, 0, 0, 0);
      case 'back':
        return localMatrix(along, y, -c.halfD, 0, Math.PI, 0);
      case 'east':
        return localMatrix(c.halfW, y, along, 0, Math.PI / 2, 0);
      case 'west':
        return localMatrix(-c.halfW, y, along, 0, -Math.PI / 2, 0);
    }
  }

  private addWindow(
    c: BuildContext,
    side: FacadeSide,
    along: number,
    centerY: number,
    width: number,
    height: number,
    style: WindowStyle,
  ): void {
    const b = c.builder;
    const parent = this.facadeMatrix(c, side, along, centerY);
    const hw = width / 2;
    const hh = height / 2;

    // Glass pane sits just in front of the wall plane, behind the frame.
    const lit = (((Math.floor(along * 10 + centerY * 13 + (side === 'front' ? 1 : side === 'back' ? 2 : side === 'east' ? 3 : 4) * 7) >>> 0) % 100) < 55);
    const glassMat = lit ? c.glassNight : c.glassOff;
    b.addBox(glassMat, width, height, 0.035, 0, 0, 0.028, { parent, uvTile: 1.2 });

    // Outer frame with real depth (protrudes 12 cm).
    const frameT = 0.075;
    const frameD = 0.1;
    const frameZ = 0.075;
    b.addBox(c.frame, frameT, height + frameT * 2, frameD, -hw - frameT / 2, 0, frameZ, {
      parent,
      uvTile: 1.2,
    });
    b.addBox(c.frame, frameT, height + frameT * 2, frameD, hw + frameT / 2, 0, frameZ, {
      parent,
      uvTile: 1.2,
    });
    b.addBox(c.frame, width, frameT, frameD, 0, hh + frameT / 2, frameZ, { parent, uvTile: 1.2 });
    b.addBox(c.frame, width, frameT, frameD, 0, -hh - frameT / 2, frameZ, { parent, uvTile: 1.2 });

    // Central mullion and transom.
    b.addBox(c.frame, 0.05, height, 0.07, 0, 0, 0.06, { parent, uvTile: 1.2 });
    b.addBox(c.frame, width, 0.045, 0.07, 0, height * 0.16, 0.06, { parent, uvTile: 1.2 });

    // Projecting sill and lintel.
    b.addBox(c.trim, width + 0.28, 0.075, 0.2, 0, -hh - frameT - 0.03, 0.075, { parent, uvTile: 2 });
    b.addBox(c.trim, width + 0.22, 0.085, 0.12, 0, hh + frameT + 0.04, 0.055, { parent, uvTile: 2 });

    if (style.shutters) {
      const shutterMat = this.materials.get(c.shutterMaterial);
      for (const sx of [-1, 1] as const) {
        b.addBox(shutterMat, 0.3, height + 0.04, 0.05, sx * (hw + 0.255), 0, 0.035, {
          parent,
          uvTile: 1.1,
        });
        // Two battens per shutter.
        for (const by of [-0.3, 0.3] as const) {
          b.addBox(this.materials.get('wood-dark'), 0.25, 0.055, 0.025, sx * (hw + 0.255), by * height, 0.07, {
            parent,
            uvTile: 1,
          });
        }
      }
    }

    if (style.grilles) {
      const bar = 0.028;
      const count = Math.max(3, Math.round(width / 0.26));
      for (let i = 0; i < count; i += 1) {
        const x = -hw + 0.12 + ((width - 0.24) * i) / (count - 1);
        b.addBox(c.metalDark, bar, height, bar, x, 0, 0.135, { parent, uvTile: 1 });
      }
      for (const gy of [-0.28, 0.28]) {
        b.addBox(c.metalDark, width, bar, bar, 0, height * gy, 0.135, { parent, uvTile: 1 });
      }
    }
  }

  private addDoor(
    c: BuildContext,
    side: FacadeSide,
    along: number,
    centerY: number,
    width: number,
    height: number,
  ): void {
    const b = c.builder;
    const parent = this.facadeMatrix(c, side, along, centerY);
    const hw = width / 2;
    const hh = height / 2;
    const doorMat = this.materials.get(c.doorMaterial);

    // Surround and lintel.
    b.addBox(c.trim, 0.12, height + 0.18, 0.15, -hw - 0.06, 0.03, 0.07, { parent, uvTile: 2 });
    b.addBox(c.trim, 0.12, height + 0.18, 0.15, hw + 0.06, 0.03, 0.07, { parent, uvTile: 2 });
    b.addBox(c.trim, width + 0.39, 0.14, 0.17, 0, hh + 0.09, 0.07, { parent, uvTile: 2 });
    b.addBox(c.trim, width + 0.34, 0.08, 0.24, 0, hh + 0.2, 0.1, { parent, uvTile: 2 });

    // Door leaf with two raised panels and a glazed slit.
    b.addBox(doorMat, width, height, 0.07, 0, 0, 0.055, { parent, uvTile: 1.1 });
    const panelMat = this.materials.get(c.doorMaterial === 'wood-dark' ? 'wood' : 'wood-dark');
    b.addBox(panelMat, width * 0.62, height * 0.34, 0.035, 0, height * 0.22, 0.1, { parent, uvTile: 1.1 });
    b.addBox(panelMat, width * 0.62, height * 0.3, 0.035, 0, -height * 0.23, 0.1, { parent, uvTile: 1.1 });
    b.addBox(c.glass, width * 0.34, height * 0.22, 0.025, 0, height * 0.23, 0.125, { parent, uvTile: 1.2 });

    // Handle.
    b.addCylinder(this.materials.get('metal-galvanized'), 0.035, 0.035, 0.06, 8, hw - 0.14, -0.04, 0.145, {
      parent,
      rx: Math.PI / 2,
      uvTile: 1,
    });

    // Small concrete step/landing in front of the entrance.
    b.addBox(this.materials.get('concrete-light'), width + 0.56, 0.34, 0.4, 0, -hh - 0.17, 0.2, {
      parent,
      uvTile: 1.5,
    });
    // Door jamb base blocks on the step.
    b.addBox(c.trim, 0.16, 0.34, 0.5, -hw - 0.1, -hh + 0.17, 0.25, { parent, uvTile: 2 });
    b.addBox(c.trim, 0.16, 0.34, 0.5, hw + 0.1, -hh + 0.17, 0.25, { parent, uvTile: 2 });
  }

  private addStorefront(c: BuildContext): void {
    const { builder: b, def, halfW, halfD } = c;
    const store = def.storefront!;
    const storeMat = this.materials.getSignMaterial(store.sign, {
      background: store.background,
      foreground: store.foreground,
    });
    const bulkheadMat = this.materials.get(def.plinth ?? 'concrete');
    const floorBase = BASE_HEIGHT;
    const floorTop = BASE_HEIGHT + def.floorHeight;
    const signHeight = def.floorHeight >= 3.4 ? 0.62 : 0.54;
    const signTop = floorTop - 0.14;
    const signBottom = signTop - signHeight;
    const openBottom = floorBase + 0.02;
    const openTop = signBottom - 0.26;
    const doorW = 1.08;
    const usable = def.width - 1.5;
    const bays = Math.max(1, store.bays);
    const gap = 0.3;
    const startX = -usable / 2;
    const endX = startX + usable;
    const doorX = c.doorLocalX;

    interface Opening {
      readonly kind: 'door' | 'window';
      readonly x: number;
      readonly width: number;
    }
    const openings: Opening[] = [{ kind: 'door', x: doorX, width: doorW }];

    // Split the display bays to the left and right of the door anchor. A
    // centred door (e.g. Supermercado Arreiou) gets symmetric windows.
    const leftStart = startX;
    const leftEnd = doorX - doorW / 2 - gap;
    const rightStart = doorX + doorW / 2 + gap;
    const rightEnd = endX;
    const leftSpan = Math.max(0, leftEnd - leftStart);
    const rightSpan = Math.max(0, rightEnd - rightStart);
    const canLeft = leftSpan > 1.0;
    const canRight = rightSpan > 1.0;
    let leftBays = 0;
    let rightBays = 0;
    if (canLeft && canRight) {
      leftBays = Math.max(1, Math.min(bays - 1, Math.round((bays * leftSpan) / (leftSpan + rightSpan))));
      rightBays = bays - leftBays;
      if (rightBays < 1) {
        rightBays = 1;
        leftBays = bays - 1;
      }
    } else if (canLeft) {
      leftBays = bays;
    } else if (canRight) {
      rightBays = bays;
    }

    const addWindowRow = (regionStart: number, regionEnd: number, count: number): void => {
      if (count <= 0) return;
      const width = (regionEnd - regionStart - gap * (count - 1)) / count;
      for (let i = 0; i < count; i += 1) {
        openings.push({ kind: 'window', x: regionStart + width / 2 + i * (width + gap), width });
      }
    };
    addWindowRow(leftStart, leftEnd, leftBays);
    addWindowRow(rightStart, rightEnd, rightBays);
    openings.sort((a, b) => a.x - b.x);

    // Plinth/riser strip and continuous fascia behind the sign.
    b.addBox(c.trim, def.width - 0.5, 0.12, 0.12, 0, signTop + 0.06, halfD + 0.05, { uvTile: 2 });

    for (const opening of openings) {
      if (opening.kind === 'door') {
        this.addDoor(c, 'front', opening.x, BASE_HEIGHT + (openTop - openBottom) / 2, opening.width, openTop - openBottom);
        continue;
      }

      const x = opening.x;
      const w = opening.width;
      const glassBottom = openBottom + 0.52;
      const glassH = openTop - glassBottom - 0.08;
      const glassCenterY = glassBottom + glassH / 2;

      // Solid bulkhead below the display window.
      b.addBox(bulkheadMat, w, 0.52, 0.16, x, openBottom + 0.26, halfD + 0.05, { uvTile: 1.6 });

      // Display glass and strong outer frame.
      b.addBox(c.glassLight, w - 0.14, glassH, 0.045, x, glassCenterY, halfD + 0.035, { uvTile: 1.6 });
      const frameT = 0.1;
      b.addBox(c.frame, frameT, glassH + frameT * 2, 0.15, x - w / 2 + frameT / 2, glassCenterY, halfD + 0.075, {
        uvTile: 1.6,
      });
      b.addBox(c.frame, frameT, glassH + frameT * 2, 0.15, x + w / 2 - frameT / 2, glassCenterY, halfD + 0.075, {
        uvTile: 1.6,
      });
      b.addBox(c.frame, w, frameT, 0.15, x, glassCenterY + glassH / 2 + frameT / 2, halfD + 0.075, {
        uvTile: 1.6,
      });
      b.addBox(c.frame, w, frameT, 0.15, x, glassCenterY - glassH / 2 - frameT / 2, halfD + 0.075, {
        uvTile: 1.6,
      });
      // Vertical mullions split wide bays into display panels.
      const panes = Math.max(1, Math.round(w / 1.45));
      for (let m = 1; m < panes; m += 1) {
        const mx = x - w / 2 + (w * m) / panes;
        b.addBox(c.frame, 0.06, glassH, 0.1, mx, glassCenterY, halfD + 0.07, { uvTile: 1.6 });
      }
      // Transom at two thirds height (typical shop glazing).
      b.addBox(c.frame, w, 0.055, 0.1, x, glassCenterY + glassH * 0.2, halfD + 0.07, { uvTile: 1.6 });
      // Sill on top of the bulkhead.
      b.addBox(c.trim, w + 0.08, 0.07, 0.22, x, glassCenterY - glassH / 2 - 0.065, halfD + 0.1, { uvTile: 2 });

      if (store.awning) {
        this.addAwning(c, x, w - 0.08, openTop - 0.02, store.awning);
      }
    }

    // Signboard backing and legible sign.
    const signW = Math.min(def.width - 1.3, 9.5);
    b.addBox(this.materials.get('frame-dark'), signW + 0.16, signHeight + 0.14, 0.09, 0, signTop - signHeight / 2, halfD + 0.055, {
      uvTile: 1,
    });
    b.addBox(storeMat, signW, signHeight, 0.045, 0, signTop - signHeight / 2, halfD + 0.125, {
      uvTile: 0,
    });
    // Small gooseneck spotlights over the sign.
    const lightMat = this.materials.get('metal-galvanized');
    for (const sx of [-signW * 0.3, 0, signW * 0.3]) {
      b.addBox(lightMat, 0.07, 0.07, 0.36, sx, signTop + 0.18, halfD + 0.18, { uvTile: 1 });
      b.addBox(lightMat, 0.16, 0.09, 0.24, sx, signTop + 0.13, halfD + 0.36, { rx: 0.35, uvTile: 1 });
    }
    // Corner shop pilasters frame the glazing.
    for (const side of [-1, 1] as const) {
      b.addBox(c.trim, 0.32, floorTop - BASE_HEIGHT - 0.08, 0.24, side * (halfW - 0.3), BASE_HEIGHT + (floorTop - BASE_HEIGHT) / 2, halfD + 0.06, {
        uvTile: 2,
      });
    }
  }

  private addAwning(c: BuildContext, x: number, width: number, wallY: number, fabric: MaterialKey): void {
    const b = c.builder;
    const fabricMat = this.materials.get(fabric);
    const metal = this.materials.get('metal-dark');
    const angle = 0.3;
    const reach = 1.08;
    const panelDepth = reach / Math.cos(angle);
    const frontZ = c.halfD + reach;
    const frontY = wallY - Math.tan(angle) * reach;
    const centerY = (wallY + frontY) / 2;

    // Stretched canvas sloping away from the facade.
    b.addBox(fabricMat, width, 0.055, panelDepth, x, centerY, c.halfD + reach / 2, {
      rx: angle,
      uvTile: 1.4,
    });
    // Hanging valance.
    b.addBox(fabricMat, width, 0.24, 0.045, x, frontY - 0.1, frontZ, { uvTile: 1.4 });
    // Support arms.
    for (const sx of [-1, 1] as const) {
      b.addBox(metal, 0.035, 0.035, reach + 0.06, x + sx * (width / 2 - 0.08), centerY - 0.055, c.halfD + reach / 2, {
        rx: angle,
        uvTile: 1,
      });
    }
  }

  private addBalconies(c: BuildContext): void {
    const { def, builder: b, halfD } = c;
    const floors = def.windows.balconies;
    if (!floors || floors.length === 0) {
      return;
    }
    const slabMat = this.materials.get(def.plinth ?? 'concrete-light');
    const railMat = c.metalDark;
    const slabDepth = 0.86;
    const slabW = def.width - 1.7;
    const halfSlab = slabW / 2;
    const frontZ = halfD + slabDepth;

    for (const floor of floors) {
      if (floor < 1 || floor >= def.floors) {
        continue;
      }
      const deckY = BASE_HEIGHT + floor * def.floorHeight + 0.02;
      const deckTop = deckY + 0.07;
      // Slab and corbels.
      b.addBox(slabMat, slabW, 0.14, slabDepth, 0, deckY, halfD + slabDepth / 2, { uvTile: 2 });
      for (const sx of [-1, 1] as const) {
        b.addBox(slabMat, 0.2, 0.2, slabDepth - 0.28, sx * (halfSlab - 0.35), deckY - 0.15, halfD + slabDepth / 2 - 0.14, {
          uvTile: 2,
        });
      }
      const railH = 0.94;
      const railBase = deckTop + railH / 2;

      // Top, mid and bottom rails on the front edge.
      b.addBox(railMat, slabW, 0.06, 0.06, 0, deckTop + railH, frontZ - 0.03, { uvTile: 1 });
      b.addBox(railMat, slabW, 0.035, 0.035, 0, deckTop + railH * 0.55, frontZ - 0.03, { uvTile: 1 });
      b.addBox(railMat, slabW, 0.045, 0.045, 0, deckTop + 0.1, frontZ - 0.03, { uvTile: 1 });
      // Front balusters.
      const count = Math.max(4, Math.floor(slabW / 0.32));
      for (let i = 0; i <= count; i += 1) {
        const x = -halfSlab + (slabW * i) / count;
        b.addBox(railMat, 0.03, railH, 0.03, x, railBase, frontZ - 0.03, { uvTile: 1 });
      }
      // Side rails and balusters.
      for (const sx of [-1, 1] as const) {
        b.addBox(railMat, 0.06, 0.06, slabDepth, sx * halfSlab, deckTop + railH, halfD + slabDepth / 2, {
          uvTile: 1,
        });
        b.addBox(railMat, 0.035, 0.035, slabDepth, sx * halfSlab, deckTop + railH * 0.55, halfD + slabDepth / 2, {
          uvTile: 1,
        });
        for (const depthRatio of [0.35, 0.68]) {
          b.addBox(railMat, 0.03, railH, 0.03, sx * halfSlab, railBase, halfD + slabDepth * depthRatio, {
            uvTile: 1,
          });
        }
      }
      // Two light planter boxes on wide balconies (decorative).
      if (slabW > 8.5) {
        for (const sx of [-1, 1] as const) {
          b.addBox(this.materials.get('concrete'), 0.9, 0.3, 0.28, sx * (halfSlab - 1.2), deckTop + 0.15, frontZ - 0.22, {
            uvTile: 1.2,
          });
          b.addSphere(this.materials.get('shrub'), 0.24, sx * (halfSlab - 1.2), deckTop + 0.42, frontZ - 0.22, {
            widthSegments: 8,
            heightSegments: 6,
            sy: 0.75,
          });
        }
      }
    }
  }

  private addPorch(c: BuildContext): void {
    const { def, builder: b, halfD } = c;
    const porchW = Math.min(6.2, def.width - 3.4);
    const porchDepth = 1.5;
    const roofY = Math.min(def.wallHeight - 0.45, BASE_HEIGHT + def.floorHeight - 0.18);
    const halfPorch = porchW / 2;

    // Slab canopy.
    b.addBox(c.trim, porchW + 0.24, 0.16, porchDepth + 0.2, 0, roofY, halfD + porchDepth / 2, { uvTile: 2 });
    b.addBox(c.trim, porchW + 0.42, 0.1, porchDepth + 0.36, 0, roofY - 0.11, halfD + porchDepth / 2, {
      uvTile: 2,
    });
    // Two columns standing on small plinths.
    for (const sx of [-1, 1] as const) {
      const px = sx * (halfPorch - 0.28);
      const pz = halfD + porchDepth - 0.24;
      b.addBox(this.materials.get('concrete'), 0.32, 0.36, 0.32, px, 0.18, pz, { uvTile: 1.2 });
      b.addCylinder(c.trim, 0.12, 0.14, roofY - 0.16 - 0.36, 12, px, 0.36 + (roofY - 0.16 - 0.36) / 2, pz, {
        uvTile: 2,
      });
      b.addBox(c.trim, 0.32, 0.14, 0.32, px, roofY - 0.23, pz, { uvTile: 2 });
    }
  }
}
