import {
  BufferAttribute,
  BufferGeometry,
  Group,
  LineBasicMaterial,
  LineSegments,
} from 'three';
import type { Aabb3D } from '../../physics/CameraCollision';
import type { StaticCollisionWorld } from '../../physics/StaticCollisionWorld';
import type { MaterialLibrary } from '../materials/MaterialLibrary';
import { StaticMeshBuilder, localMatrix } from '../materials/StaticMeshBuilder';
import type { MaterialKey } from '../materials/MaterialKeys';
import type { Point2, Rect } from '../../world/WorldCoordinates';

export interface WallSegmentDefinition {
  readonly from: Point2;
  readonly to: Point2;
}

export interface GateDefinition {
  readonly from: Point2;
  readonly to: Point2;
  readonly material: 'metal-dark' | 'metal-green';
  readonly height: number;
}

export interface PropertyWallDefinition {
  readonly id: string;
  readonly material: MaterialKey;
  readonly height: number;
  readonly segments: readonly WallSegmentDefinition[];
  readonly gates: readonly GateDefinition[];
}

export interface LampDefinition {
  readonly x: number;
  readonly z: number;
  readonly rotation: number;
  readonly style: 'street' | 'plaza';
}

export interface UtilityPoleDefinition {
  readonly x: number;
  readonly z: number;
}

export interface CableSpanDefinition {
  readonly from: Point2;
  readonly to: Point2;
  readonly height: number;
  readonly sag: number;
}

export interface ContainerDefinition {
  readonly x: number;
  readonly z: number;
  readonly rotation: number;
  readonly material: 'container-blue' | 'container-green' | 'container-rust';
}

export interface BenchDefinition {
  readonly x: number;
  readonly z: number;
  readonly rotation: number;
}

export interface PlanterDefinition {
  readonly x: number;
  readonly z: number;
  readonly width: number;
  readonly depth: number;
}

export interface KioskDefinition {
  readonly x: number;
  readonly z: number;
  readonly rotation: number;
  readonly width: number;
  readonly depth: number;
  readonly sign: string;
  readonly background: string;
}

export interface BollardDefinition {
  readonly x: number;
  readonly z: number;
}

export interface ManholeDefinition {
  readonly x: number;
  readonly z: number;
}

export interface MarketStallDefinition {
  readonly id: string;
  readonly sign: string;
  readonly background: string;
  readonly x: number;
  readonly z: number;
  readonly rotation: number;
  readonly width: number;
  readonly depth: number;
  readonly awning: 'fabric-red' | 'fabric-green' | 'fabric-blue' | 'fabric-cream';
  readonly produce: 'fruit' | 'vegetables' | 'mixed';
}

export interface PlazaDefinition {
  readonly name: string;
  readonly bounds: Rect;
  readonly fountain: { readonly x: number; readonly z: number; readonly radius: number };
}

export type TreeKind = 'street' | 'fruit' | 'palm';

export interface TreeDefinition {
  readonly x: number;
  readonly z: number;
  readonly variant: number;
  readonly kind?: TreeKind;
  readonly scale?: number;
}

export interface ShrubDefinition {
  readonly x: number;
  readonly z: number;
  readonly scale?: number;
}

export interface StaircaseDefinition {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  readonly rotation: number;
  readonly steps?: number;
}

export interface WorldPropsData {
  readonly plaza: PlazaDefinition;
  readonly propertyWalls: readonly PropertyWallDefinition[];
  readonly benches: readonly BenchDefinition[];
  readonly planters: readonly PlanterDefinition[];
  readonly bollards: readonly BollardDefinition[];
  readonly kiosk: KioskDefinition;
  readonly marketStalls: readonly MarketStallDefinition[];
  readonly lamps: readonly LampDefinition[];
  readonly utilityPoles: readonly UtilityPoleDefinition[];
  readonly cableSpans: readonly CableSpanDefinition[];
  readonly containers: readonly ContainerDefinition[];
  readonly manholes: readonly ManholeDefinition[];
  readonly staircases?: readonly StaircaseDefinition[];
}

export interface PropBuildOptions {
  readonly halfExtent: number;
  readonly plazaHeight: number;
  readonly sidewalkHeight: number;
  readonly isWalkable: (x: number, z: number) => boolean;
}

export interface PropSystemResult {
  readonly group: Group;
  readonly cameraBoxes: readonly Aabb3D[];
  readonly colliderCount: number;
  readonly marketStallCount: number;
}

const POLE_HEIGHT = 7.1;

function rotatedHalfExtents(halfW: number, halfD: number, rotation: number): { hx: number; hz: number } {
  const c = Math.abs(Math.cos(rotation));
  const s = Math.abs(Math.sin(rotation));
  return { hx: c * halfW + s * halfD, hz: s * halfW + c * halfD };
}

function addRotatedBoxCollider(
  collision: StaticCollisionWorld,
  id: string,
  x: number,
  z: number,
  halfW: number,
  halfD: number,
  rotation: number,
  padding = 0,
): void {
  const { hx, hz } = rotatedHalfExtents(halfW, halfD, rotation);
  collision.addBox({
    id,
    minX: x - hx - padding,
    maxX: x + hx + padding,
    minZ: z - hz - padding,
    maxZ: z + hz + padding,
  });
}

function rotatedCameraBox(
  x: number,
  z: number,
  halfW: number,
  halfD: number,
  rotation: number,
  minY: number,
  maxY: number,
): Aabb3D {
  const { hx, hz } = rotatedHalfExtents(halfW, halfD, rotation);
  return { minX: x - hx, maxX: x + hx, minZ: z - hz, maxZ: z + hz, minY, maxY };
}

/**
 * Street furniture, public space, market stalls, containers, utility poles,
 * overhead cables, boundary fence, manholes and drainage. Solid props register
 * colliders on the StaticCollisionWorld; purely visual details do not.
 */
export class PropSystem {
  private readonly materials: MaterialLibrary;
  private readonly cameraBoxes: Aabb3D[] = [];
  private colliderCount = 0;

  public constructor(materials: MaterialLibrary) {
    this.materials = materials;
  }

  public build(
    data: WorldPropsData,
    collision: StaticCollisionWorld,
    options: PropBuildOptions,
  ): PropSystemResult {
    this.cameraBoxes.length = 0;
    this.colliderCount = 0;

    // The plaza must be registered before props query ground heights.
    collision.addGroundRegion({
      id: 'plaza-largo-da-esperanca',
      rect: data.plaza.bounds,
      height: options.plazaHeight,
    });

    const root = new Group();
    root.name = 'props';

    const propBuilder = new StaticMeshBuilder();
    const wallBuilder = new StaticMeshBuilder();
    const boundaryBuilder = new StaticMeshBuilder();

    this.addPlaza(propBuilder, data.plaza, collision, options);
    this.addFountain(propBuilder, data.plaza, collision, options);
    this.addPropertyWalls(wallBuilder, data.propertyWalls, collision);
    this.addKiosk(propBuilder, data.kiosk, collision);
    this.addMarketStalls(propBuilder, data.marketStalls, collision);
    this.addBenches(propBuilder, data.benches, collision);
    this.addPlanters(propBuilder, data.planters, collision);
    this.addBollards(propBuilder, data.bollards, collision);
    this.addContainers(propBuilder, data.containers, collision);
    this.addLamps(propBuilder, data.lamps, collision);
    this.addUtilityPoles(propBuilder, data.utilityPoles, collision);
    this.addManholes(propBuilder, data.manholes);
    this.addDrainGrates(propBuilder, collision);
    this.buildStaircases(propBuilder, data.staircases ?? [], collision);
    this.addBoundary(boundaryBuilder, options.halfExtent);

    const props = propBuilder.build({ name: 'street-props', castShadow: true, receiveShadow: true });
    const walls = wallBuilder.build({ name: 'property-walls', castShadow: true, receiveShadow: true });
    const boundary = boundaryBuilder.build({ name: 'boundary-fence', castShadow: true, receiveShadow: true });
    root.add(props, walls, boundary);

    const cables = this.buildCables(data.cableSpans);
    if (cables) {
      root.add(cables);
    }

    return {
      group: root,
      cameraBoxes: [...this.cameraBoxes],
      colliderCount: this.colliderCount,
      marketStallCount: data.marketStalls.length,
    };
  }

  private addPlaza(
    b: StaticMeshBuilder,
    plaza: PlazaDefinition,
    collision: StaticCollisionWorld,
    options: PropBuildOptions,
  ): void {
    const { bounds, fountain } = plaza;
    const h = options.plazaHeight;
    const width = bounds.maxX - bounds.minX;
    const depth = bounds.maxZ - bounds.minZ;
    const cx = (bounds.minX + bounds.maxX) / 2;
    const cz = (bounds.minZ + bounds.maxZ) / 2;
    const thickness = h + 0.04;

    b.addBox(this.materials.get('plaza'), width, thickness, depth, cx, h - thickness / 2, cz, {
      uvTile: 2.4,
    });
    // Decorative mosaic medallion around the fountain.
    b.addCylinder(
      this.materials.get('plaza-mosaic'),
      fountain.radius + 1.75,
      fountain.radius + 1.75,
      0.025,
      32,
      fountain.x,
      h + 0.012,
      fountain.z,
      { uvTile: 1 },
    );
    // Mosaic threshold bands at the four entrances.
    const bandMat = this.materials.get('plaza-mosaic');
    b.addBox(bandMat, 5.4, 0.03, 1.1, -6.0, h + 0.014, bounds.minZ + 0.56, { uvTile: 1 });
    b.addBox(bandMat, 5.4, 0.03, 1.1, 6.0, h + 0.014, bounds.minZ + 0.56, { uvTile: 1 });
    b.addBox(bandMat, 5.4, 0.03, 1.1, -6.0, h + 0.014, bounds.maxZ - 0.56, { uvTile: 1 });
    b.addBox(bandMat, 5.4, 0.03, 1.1, 6.0, h + 0.014, bounds.maxZ - 0.56, { uvTile: 1 });
    void collision;
  }

  private addFountain(
    b: StaticMeshBuilder,
    plaza: PlazaDefinition,
    collision: StaticCollisionWorld,
    options: PropBuildOptions,
  ): void {
    const { x, z, radius } = plaza.fountain;
    const baseY = options.plazaHeight;
    const concrete = this.materials.get('concrete-light');
    const water = this.materials.get('water');
    const rim = this.materials.get('trim-white');

    // Basin body.
    b.addCylinder(concrete, radius, radius + 0.08, 0.52, 28, x, baseY + 0.26, z, { uvTile: 1.5 });
    // Water surface inside the basin.
    b.addCylinder(water, radius - 0.22, radius - 0.22, 0.03, 28, x, baseY + 0.56, z, { uvTile: 1.2 });
    // Segmented stone rim around the basin.
    const segments = 20;
    const rimRadius = radius - 0.02;
    const chord = 2 * rimRadius * Math.sin(Math.PI / segments) + 0.1;
    for (let i = 0; i < segments; i += 1) {
      const a = (i / segments) * Math.PI * 2;
      b.addBox(rim, chord, 0.13, 0.34, x + Math.cos(a) * rimRadius, baseY + 0.6, z + Math.sin(a) * rimRadius, {
        ry: -a + Math.PI / 2,
        uvTile: 1.5,
      });
    }
    // Central pedestal, upper bowl and finial.
    b.addCylinder(concrete, 0.46, 0.62, 1.05, 16, x, baseY + 0.52 + 0.525, z, { uvTile: 1.5 });
    b.addCylinder(concrete, 0.98, 0.34, 0.3, 20, x, baseY + 1.72, z, { uvTile: 1.5 });
    b.addCylinder(water, 0.86, 0.86, 0.025, 20, x, baseY + 1.885, z, { uvTile: 1.2 });
    b.addCylinder(concrete, 0.16, 0.24, 0.72, 12, x, baseY + 2.24, z, { uvTile: 1.2 });
    b.addSphere(concrete, 0.2, x, baseY + 2.68, z, { widthSegments: 12, heightSegments: 8, uvTile: 1.2 });
    // Thin water curtains falling from the upper bowl rim into the basin.
    for (const angle of [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75]) {
      b.addCylinder(
        water,
        0.022,
        0.03,
        1.08,
        6,
        x + Math.cos(angle) * 0.92,
        baseY + 1.16,
        z + Math.sin(angle) * 0.92,
        { uvTile: 1 },
      );
    }

    collision.addCircle({ id: 'fonte-largo', x, z, radius: radius + 0.3 });
    this.colliderCount += 1;
    this.cameraBoxes.push({
      minX: x - radius,
      maxX: x + radius,
      minZ: z - radius,
      maxZ: z + radius,
      minY: baseY,
      maxY: baseY + 2.9,
    });
  }

  private addPropertyWalls(
    b: StaticMeshBuilder,
    walls: readonly PropertyWallDefinition[],
    collision: StaticCollisionWorld,
  ): void {
    const capMat = this.materials.get('trim-cream');
    const concrete = this.materials.get('concrete');
    for (const wall of walls) {
      const wallMat = this.materials.get(wall.material);
      const pillarMat = this.materials.get(wall.material);

      const addPillar = (x: number, z: number, height: number): void => {
        b.addBox(concrete, 0.44, 0.42, 0.44, x, 0.21, z, { uvTile: 1.2 });
        b.addBox(pillarMat, 0.38, height + 0.12, 0.38, x, (height + 0.12) / 2, z, { uvTile: 2 });
        b.addBox(capMat, 0.5, 0.1, 0.5, x, height + 0.17, z, { uvTile: 2 });
      };

      for (const segment of wall.segments) {
        const minX = Math.min(segment.from.x, segment.to.x);
        const maxX = Math.max(segment.from.x, segment.to.x);
        const minZ = Math.min(segment.from.z, segment.to.z);
        const maxZ = Math.max(segment.from.z, segment.to.z);
        const horizontal = Math.abs(maxX - minX) >= Math.abs(maxZ - minZ);
        const length = horizontal ? maxX - minX : maxZ - minZ;
        const cx = (minX + maxX) / 2;
        const cz = (minZ + maxZ) / 2;
        const thickness = 0.22;
        const w = horizontal ? length + thickness : thickness;
        const d = horizontal ? thickness : length + thickness;

        b.addBox(concrete, w + 0.08, 0.34, d + 0.08, cx, 0.17, cz, { uvTile: 1.5 });
        b.addBox(wallMat, w, wall.height - 0.34, d, cx, 0.34 + (wall.height - 0.34) / 2, cz, { uvTile: 2 });
        b.addBox(capMat, w + 0.1, 0.09, d + 0.1, cx, wall.height + 0.045, cz, { uvTile: 2 });

        addPillar(segment.from.x, segment.from.z, wall.height);
        addPillar(segment.to.x, segment.to.z, wall.height);

        collision.addBox({
          id: `${wall.id}-${segment.from.x}-${segment.from.z}-${segment.to.x}-${segment.to.z}`,
          minX: minX - (horizontal ? 0 : thickness / 2),
          maxX: maxX + (horizontal ? 0 : thickness / 2),
          minZ: minZ - (horizontal ? thickness / 2 : 0),
          maxZ: maxZ + (horizontal ? thickness / 2 : 0),
        });
        this.colliderCount += 1;
      }

      for (const gate of wall.gates) {
        this.addGate(b, wall, gate, collision);
      }
    }
  }

  private addGate(
    b: StaticMeshBuilder,
    wall: PropertyWallDefinition,
    gate: GateDefinition,
    collision: StaticCollisionWorld,
  ): void {
    // Gates are rendered OPEN (two leaves swung into the plot) so pedestrians can
    // actually walk through the gateway to reach the door. Only the wall segments
    // and their pillars collide; the gateway itself stays clear.
    const metal = this.materials.get(gate.material);
    const dark = this.materials.get('metal-dark');
    const minX = Math.min(gate.from.x, gate.to.x);
    const maxX = Math.max(gate.from.x, gate.to.x);
    const minZ = Math.min(gate.from.z, gate.to.z);
    const maxZ = Math.max(gate.from.z, gate.to.z);
    const horizontal = Math.abs(maxX - minX) >= Math.abs(maxZ - minZ);
    const length = horizontal ? maxX - minX : maxZ - minZ;
    const leaf = Math.max(0.3, length / 2);
    const h = gate.height;
    const t = 0.06;
    const bars = Math.max(3, Math.round(leaf / 0.22));
    const hingeA = horizontal ? { x: minX, z: minZ } : { x: minX, z: minZ };
    const hingeB = horizontal ? { x: maxX, z: maxZ } : { x: maxX, z: maxZ };

    const addLeaf = (hinge: { x: number; z: number }): void => {
      // Leaves swing inward (+Z for horizontal walls, +X for vertical walls).
      for (const y of [0.16, h * 0.52, h - 0.04]) {
        const height = y === 0.16 ? 0.07 : y === h - 0.04 ? 0.09 : 0.06;
        if (horizontal) {
          b.addBox(metal, t + 0.02, height, leaf, hinge.x, y, hinge.z + leaf / 2, { uvTile: 1 });
        } else {
          b.addBox(metal, leaf, height, t + 0.02, hinge.x + leaf / 2, y, hinge.z, { uvTile: 1 });
        }
      }
      for (let i = 0; i <= bars; i += 1) {
        const along = (leaf * i) / bars;
        if (horizontal) {
          b.addBox(metal, 0.032, h - 0.1, 0.032, hinge.x, h / 2 + 0.04, hinge.z + along, { uvTile: 1 });
        } else {
          b.addBox(metal, 0.032, h - 0.1, 0.032, hinge.x + along, h / 2 + 0.04, hinge.z, { uvTile: 1 });
        }
      }
      // Latch block on the free edge.
      if (horizontal) {
        b.addBox(dark, 0.1, 0.22, 0.1, hinge.x, h * 0.5, hinge.z + leaf - 0.05, { uvTile: 1 });
      } else {
        b.addBox(dark, 0.1, 0.22, 0.1, hinge.x + leaf - 0.05, h * 0.5, hinge.z, { uvTile: 1 });
      }
    };
    addLeaf(hingeA);
    addLeaf(hingeB);
    void wall;
    void collision;
    void t;
  }

  private addKiosk(
    b: StaticMeshBuilder,
    kiosk: KioskDefinition,
    collision: StaticCollisionWorld,
  ): void {
    const baseY = collision.groundHeightAt(kiosk.x, kiosk.z);
    const parent = localMatrix(kiosk.x, baseY, kiosk.z, 0, kiosk.rotation, 0);
    const w = kiosk.width;
    const d = kiosk.depth;
    const hw = w / 2;
    const hd = d / 2;
    const cream = this.materials.get('plaster-cream');
    const green = this.materials.get('frame-green');
    const concrete = this.materials.get('concrete');
    const wood = this.materials.get('wood');
    const metal = this.materials.get('metal-galvanized');
    const signMat = this.materials.getSignMaterial(kiosk.sign, {
      background: kiosk.background,
      foreground: '#fff2d2',
    });

    // Base slab.
    b.addBox(concrete, w + 0.2, 0.16, d + 0.2, 0, 0.08, 0, { parent, uvTile: 1.5 });
    // Lower body (counter walls).
    b.addBox(cream, w, 0.95, d, 0, 0.16 + 0.475, 0, { parent, uvTile: 2 });
    // Counter top with overhang on the customer side (+Z).
    b.addBox(wood, w + 0.14, 0.075, d + 0.32, 0, 1.16, 0.08, { parent, uvTile: 1.2 });
    // Corner posts.
    for (const sx of [-1, 1] as const) {
      for (const sz of [-1, 1] as const) {
        b.addBox(green, 0.12, 2.55, 0.12, sx * (hw - 0.06), 0.16 + 1.275, sz * (hd - 0.06), { parent, uvTile: 1 });
      }
    }
    // Back and side upper panels; the front stays open above the counter.
    b.addBox(cream, w - 0.2, 1.3, 0.07, 0, 1.55 + 0.65, -hd + 0.05, { parent, uvTile: 2 });
    for (const sx of [-1, 1] as const) {
      b.addBox(cream, 0.07, 1.3, d - 0.2, sx * (hw - 0.05), 2.2, 0, { parent, uvTile: 2 });
    }
    // Fold-up shutter propped above the opening.
    b.addBox(metal, w - 0.22, 0.05, 0.9, 0, 2.74, hd - 0.35, { parent, rx: -0.32, uvTile: 1 });
    // Roof slab, fascia and sign.
    b.addBox(green, w + 0.5, 0.14, d + 0.56, 0, 2.84, 0.04, { parent, uvTile: 1.6 });
    b.addBox(cream, w + 0.56, 0.09, d + 0.62, 0, 2.75, 0.04, { parent, uvTile: 2 });
    b.addBox(this.materials.get('frame-dark'), w - 0.18, 0.52, 0.08, 0, 2.5, hd + 0.2, { parent, uvTile: 1 });
    b.addBox(signMat, w - 0.32, 0.42, 0.04, 0, 2.5, hd + 0.245, { parent, uvTile: 0 });
    // Small shelves and bottles visible through the opening.
    b.addBox(wood, w - 0.5, 0.05, 0.36, 0, 1.52, -hd + 0.3, { parent, uvTile: 1 });
    for (const bx of [-0.95, -0.6, -0.25, 0.35, 0.7, 1.0]) {
      const matKey: MaterialKey = bx < 0 ? 'paint-red' : bx < 0.5 ? 'paint-yellow' : 'container-green';
      b.addCylinder(this.materials.get(matKey), 0.055, 0.065, 0.26, 6, bx, 1.68, -hd + 0.3, {
        parent,
        uvTile: 1,
      });
    }
    // Side service shelf.
    b.addBox(wood, 0.42, 0.06, 1.2, hw + 0.2, 1.2, 0, { parent, uvTile: 1 });
    b.addBox(green, 0.06, 0.5, 0.06, hw + 0.36, 0.95, 0.5, { parent, uvTile: 1 });
    b.addBox(green, 0.06, 0.5, 0.06, hw + 0.36, 0.95, -0.5, { parent, uvTile: 1 });

    addRotatedBoxCollider(collision, 'quiosque-praca', kiosk.x, kiosk.z, hw + 0.12, hd + 0.16, kiosk.rotation);
    this.colliderCount += 1;
    this.cameraBoxes.push(
      rotatedCameraBox(kiosk.x, kiosk.z, hw + 0.3, hd + 0.32, kiosk.rotation, baseY, baseY + 3.05),
    );
  }

  private addMarketStalls(
    b: StaticMeshBuilder,
    stalls: readonly MarketStallDefinition[],
    collision: StaticCollisionWorld,
  ): void {
    const wood = this.materials.get('wood');
    const woodDark = this.materials.get('wood-dark');
    const post = this.materials.get('frame-wood');
    const frameDark = this.materials.get('frame-dark');

    for (const stall of stalls) {
      const baseY = collision.groundHeightAt(stall.x, stall.z);
      const parent = localMatrix(stall.x, baseY, stall.z, 0, stall.rotation, 0);
      const w = stall.width;
      const d = stall.depth;
      const hw = w / 2;
      const hd = d / 2;
      const fabricMat = this.materials.get(stall.awning);
      const signMat = this.materials.getSignMaterial(stall.sign, {
        background: stall.background,
        foreground: '#fff6e2',
      });

      // Table top and legs.
      b.addBox(wood, w - 0.15, 0.08, 1.36, 0, 0.86, 0.16, { parent, uvTile: 1.2 });
      for (const sx of [-1, 1] as const) {
        for (const sz of [-0.35, 0.66] as const) {
          b.addBox(woodDark, 0.08, 0.86, 0.08, sx * (hw - 0.32), 0.43, sz, { parent, uvTile: 1 });
        }
      }
      b.addBox(woodDark, w - 0.3, 0.08, 0.06, 0, 0.8, 0.78, { parent, uvTile: 1 });
      b.addBox(woodDark, w - 0.3, 0.1, 0.05, 0, 0.38, 0.75, { parent, uvTile: 1 });

      // Four posts and a metal frame.
      for (const sx of [-1, 1] as const) {
        for (const sz of [-1, 1] as const) {
          b.addBox(post, 0.09, 2.5, 0.09, sx * (hw - 0.1), 1.25, sz * (hd - 0.08), { parent, uvTile: 1 });
        }
      }
      for (const sz of [-1, 1] as const) {
        b.addBox(frameDark, w - 0.12, 0.05, 0.05, 0, 2.5, sz * (hd - 0.08), { parent, uvTile: 1 });
      }

      // Sloped canvas awning and hanging valance all around.
      const roofAngle = 0.17;
      b.addBox(fabricMat, w + 0.34, 0.06, d + 0.62, 0, 2.56, 0.02, { parent, rx: roofAngle, uvTile: 1.4 });
      const frontY = 2.56 - Math.sin(roofAngle) * (d / 2 + 0.31) - 0.1;
      b.addBox(fabricMat, w + 0.34, 0.22, 0.045, 0, frontY, hd + 0.33, { parent, uvTile: 1.4 });
      b.addBox(fabricMat, w + 0.34, 0.2, 0.045, 0, 2.65, -hd - 0.29, { parent, uvTile: 1.4 });
      for (const sx of [-1, 1] as const) {
        b.addBox(fabricMat, 0.045, 0.2, d + 0.55, sx * (hw + 0.17), 2.42, 0.02, { parent, uvTile: 1.4 });
      }

      // Signboard facing customers (+Z local).
      b.addBox(frameDark, w - 0.2, 0.48, 0.075, 0, 2.06, hd + 0.02, { parent, uvTile: 1 });
      b.addBox(signMat, w - 0.34, 0.38, 0.04, 0, 2.06, hd + 0.065, { parent, uvTile: 0 });

      // Produce crates and goods on the counter.
      const cratePositions = [-1.02, 0, 1.02];
      for (let ci = 0; ci < cratePositions.length; ci += 1) {
        const x = cratePositions[ci] * (w / 3.4);
        const z = 0.18;
        const crateW = 0.94;
        const crateD = 1.0;
        b.addBox(woodDark, crateW, 0.04, crateD, x, 0.92, z, { parent, uvTile: 1 });
        for (const sx of [-1, 1] as const) {
          b.addBox(wood, 0.045, 0.24, crateD, x + sx * (crateW / 2 - 0.022), 1.04, z, { parent, uvTile: 1 });
        }
        for (const sz of [-1, 1] as const) {
          b.addBox(wood, crateW, 0.24, 0.045, x, 1.04, z + sz * (crateD / 2 - 0.022), { parent, uvTile: 1 });
        }
        const produceKeys = this.produceMaterials(stall.produce, ci);
        for (let row = 0; row < 3; row += 1) {
          for (let col = 0; col < 4; col += 1) {
            const key = produceKeys[(row + col + ci) % produceKeys.length];
            const px = x + (col - 1.5) * 0.205;
            const pz = z + (row - 1) * 0.27;
            const py = 1.08 + (row % 2) * 0.065 + 0.05;
            b.addSphere(this.materials.get(key), 0.092, px, py, pz, {
              parent,
              widthSegments: 8,
              heightSegments: 6,
              uvTile: 1,
            });
          }
        }
      }

      addRotatedBoxCollider(collision, `banca-${stall.id}`, stall.x, stall.z, hw + 0.08, hd + 0.18, stall.rotation);
      this.colliderCount += 1;
      this.cameraBoxes.push(
        rotatedCameraBox(stall.x, stall.z, hw + 0.2, hd + 0.35, stall.rotation, baseY, baseY + 2.82),
      );
    }
  }

  private produceMaterials(produce: MarketStallDefinition['produce'], crateIndex: number): readonly MaterialKey[] {
    if (produce === 'fruit') {
      return crateIndex % 2 === 0 ? ['paint-yellow', 'paint-yellow', 'flower-red'] : ['foliage-light', 'paint-yellow'];
    }
    if (produce === 'vegetables') {
      return crateIndex % 2 === 0
        ? ['foliage-light', 'shrub', 'foliage-light']
        : ['flower-red', 'paint-yellow', 'foliage'];
    }
    return crateIndex % 3 === 0
      ? ['paint-yellow', 'flower-red', 'paint-yellow']
      : crateIndex % 3 === 1
        ? ['foliage-light', 'shrub', 'foliage-light']
        : ['flower-red', 'paint-yellow', 'foliage-light'];
  }

  private addBenches(
    b: StaticMeshBuilder,
    benches: readonly BenchDefinition[],
    collision: StaticCollisionWorld,
  ): void {
    const wood = this.materials.get('wood');
    const metal = this.materials.get('metal-dark');

    for (const bench of benches) {
      const baseY = collision.groundHeightAt(bench.x, bench.z);
      const parent = localMatrix(bench.x, baseY, bench.z, 0, bench.rotation, 0);
      // Seat slats.
      for (let i = 0; i < 4; i += 1) {
        b.addBox(wood, 1.72, 0.055, 0.105, 0, 0.46, -0.18 + i * 0.12, { parent, uvTile: 1.2 });
      }
      // Backrest slats.
      for (let i = 0; i < 3; i += 1) {
        b.addBox(wood, 1.72, 0.105, 0.05, 0, 0.62 + i * 0.145, -0.27 - i * 0.018, {
          parent,
          rx: -0.14,
          uvTile: 1.2,
        });
      }
      // Metal frame: legs, armrests and back supports.
      for (const sx of [-1, 1] as const) {
        const x = sx * 0.72;
        b.addBox(metal, 0.06, 0.45, 0.06, x, 0.225, 0.18, { parent, uvTile: 1 });
        b.addBox(metal, 0.06, 0.45, 0.06, x, 0.225, -0.2, { parent, uvTile: 1 });
        b.addBox(metal, 0.06, 0.05, 0.5, x, 0.45, 0, { parent, uvTile: 1 });
        b.addBox(metal, 0.06, 0.56, 0.06, x, 0.73, -0.3, { parent, rx: -0.14, uvTile: 1 });
        b.addBox(metal, 0.07, 0.05, 0.48, x, 0.67, 0, { parent, uvTile: 1 });
        b.addBox(metal, 0.05, 0.22, 0.05, x, 0.56, 0.22, { parent, uvTile: 1 });
      }
      b.addBox(metal, 1.44, 0.045, 0.045, 0, 0.32, 0, { parent, uvTile: 1 });

      addRotatedBoxCollider(collision, `banco-${bench.x}-${bench.z}`, bench.x, bench.z, 0.86, 0.34, bench.rotation);
      this.colliderCount += 1;
    }
  }

  private addPlanters(
    b: StaticMeshBuilder,
    planters: readonly PlanterDefinition[],
    collision: StaticCollisionWorld,
  ): void {
    const concrete = this.materials.get('concrete-light');
    const soil = this.materials.get('soil');
    const shrub = this.materials.get('shrub');
    const leaf = this.materials.get('foliage');
    const flower = this.materials.get('flower-red');

    for (const planter of planters) {
      const baseY = collision.groundHeightAt(planter.x, planter.z);
      const h = 0.46;
      b.addBox(concrete, planter.width, h, planter.depth, planter.x, baseY + h / 2, planter.z, { uvTile: 1.4 });
      b.addBox(soil, planter.width - 0.18, 0.06, planter.depth - 0.18, planter.x, baseY + h + 0.02, planter.z, {
        uvTile: 1.2,
      });
      const count = Math.max(2, Math.round(planter.width / 0.8));
      for (let i = 0; i < count; i += 1) {
        const ox = -planter.width / 2 + 0.35 + ((planter.width - 0.7) * i) / (count - 1);
        b.addSphere(shrub, 0.34, planter.x + ox, baseY + h + 0.3, planter.z, {
          widthSegments: 10,
          heightSegments: 7,
          sy: 0.8,
          uvTile: 1,
        });
        b.addSphere(leaf, 0.24, planter.x + ox + 0.12, baseY + h + 0.45, planter.z - 0.08, {
          widthSegments: 8,
          heightSegments: 6,
          sy: 0.75,
          uvTile: 1,
        });
        for (let f = 0; f < 3; f += 1) {
          b.addSphere(
            flower,
            0.065,
            planter.x + ox - 0.16 + f * 0.17,
            baseY + h + 0.5 + (f % 2) * 0.06,
            planter.z + 0.17 - f * 0.09,
            { widthSegments: 6, heightSegments: 5, uvTile: 1 },
          );
        }
      }
      collision.addBox({
        id: `plantador-${planter.x}-${planter.z}`,
        minX: planter.x - planter.width / 2,
        maxX: planter.x + planter.width / 2,
        minZ: planter.z - planter.depth / 2,
        maxZ: planter.z + planter.depth / 2,
      });
      this.colliderCount += 1;
    }
  }

  private addBollards(
    b: StaticMeshBuilder,
    bollards: readonly BollardDefinition[],
    collision: StaticCollisionWorld,
  ): void {
    const metal = this.materials.get('metal-dark');
    const capMat = this.materials.get('frame-aluminium');
    for (const bollard of bollards) {
      const baseY = collision.groundHeightAt(bollard.x, bollard.z);
      b.addCylinder(metal, 0.13, 0.16, 0.1, 10, bollard.x, baseY + 0.05, bollard.z, { uvTile: 1 });
      b.addCylinder(metal, 0.065, 0.085, 0.78, 10, bollard.x, baseY + 0.49, bollard.z, { uvTile: 1 });
      b.addSphere(capMat, 0.09, bollard.x, baseY + 0.9, bollard.z, {
        widthSegments: 10,
        heightSegments: 6,
        uvTile: 1,
      });
      collision.addCircle({ id: `pilarete-${bollard.x}-${bollard.z}`, x: bollard.x, z: bollard.z, radius: 0.17 });
      this.colliderCount += 1;
    }
  }

  private addContainers(
    b: StaticMeshBuilder,
    containers: readonly ContainerDefinition[],
    collision: StaticCollisionWorld,
  ): void {
    const frame = this.materials.get('frame-dark');
    const halfW = 3.0;
    const halfD = 1.2;
    const height = 2.58;
    for (let i = 0; i < containers.length; i += 1) {
      const container = containers[i];
      const baseY = collision.groundHeightAt(container.x, container.z);
      const parent = localMatrix(container.x, baseY, container.z, 0, container.rotation, 0);
      const body = this.materials.get(container.material);
      // Main corrugated body.
      b.addBox(body, halfW * 2, height - 0.18, halfD * 2, 0, 0.1 + (height - 0.18) / 2, 0, {
        parent,
        uvTile: 1.5,
      });
      // Corner posts and top/bottom rails.
      for (const sx of [-1, 1] as const) {
        for (const sz of [-1, 1] as const) {
          b.addBox(frame, 0.17, height, 0.17, sx * (halfW - 0.07), height / 2, sz * (halfD - 0.07), {
            parent,
            uvTile: 1.2,
          });
        }
      }
      for (const sy of [0.09, height - 0.09] as const) {
        b.addBox(frame, halfW * 2, 0.16, 0.16, 0, sy, halfD - 0.07, { parent, uvTile: 1.2 });
        b.addBox(frame, halfW * 2, 0.16, 0.16, 0, sy, -halfD + 0.07, { parent, uvTile: 1.2 });
        b.addBox(frame, 0.16, 0.16, halfD * 2, halfW - 0.07, sy, 0, { parent, uvTile: 1.2 });
        b.addBox(frame, 0.16, 0.16, halfD * 2, -halfW + 0.07, sy, 0, { parent, uvTile: 1.2 });
      }
      // Door locking bars on the +Z end.
      for (const sx of [-0.55, 0.55] as const) {
        b.addBox(this.materials.get('metal-galvanized'), 0.05, height - 0.3, 0.05, sx, height / 2, halfD + 0.03, {
          parent,
          uvTile: 1,
        });
      }
      // Top lid ridges.
      b.addBox(body, halfW * 2 - 0.3, 0.06, 0.14, 0, height + 0.02, 0.45, { parent, uvTile: 1.4 });
      b.addBox(body, halfW * 2 - 0.3, 0.06, 0.14, 0, height + 0.02, -0.45, { parent, uvTile: 1.4 });

      addRotatedBoxCollider(
        collision,
        `contentor-${i}`,
        container.x,
        container.z,
        halfW + 0.04,
        halfD + 0.04,
        container.rotation,
      );
      this.colliderCount += 1;
      this.cameraBoxes.push(
        rotatedCameraBox(
          container.x,
          container.z,
          halfW + 0.05,
          halfD + 0.05,
          container.rotation,
          baseY,
          baseY + height + 0.1,
        ),
      );
    }
  }

  private addLamps(
    b: StaticMeshBuilder,
    lamps: readonly LampDefinition[],
    collision: StaticCollisionWorld,
  ): void {
    const metal = this.materials.get('metal-dark');
    const concrete = this.materials.get('concrete');
    const glow = this.materials.get('lamp-glow');
    const galv = this.materials.get('metal-galvanized');

    for (const lamp of lamps) {
      const baseY = collision.groundHeightAt(lamp.x, lamp.z);
      const dx = Math.sin(lamp.rotation);
      const dz = Math.cos(lamp.rotation);
      if (lamp.style === 'plaza') {
        // Shorter decorative lantern: base, fluted pole, glass lantern and cap.
        b.addCylinder(concrete, 0.24, 0.3, 0.26, 12, lamp.x, baseY + 0.13, lamp.z, { uvTile: 1 });
        b.addCylinder(metal, 0.065, 0.095, 3.0, 10, lamp.x, baseY + 0.26 + 1.5, lamp.z, { uvTile: 1 });
        b.addCylinder(metal, 0.14, 0.09, 0.18, 10, lamp.x, baseY + 3.35, lamp.z, { uvTile: 1 });
        b.addBox(metal, 0.3, 0.06, 0.3, lamp.x, baseY + 3.47, lamp.z, { uvTile: 1 });
        for (const sx of [-1, 1] as const) {
          for (const sz of [-1, 1] as const) {
            b.addBox(metal, 0.035, 0.42, 0.035, lamp.x + sx * 0.12, baseY + 3.72, lamp.z + sz * 0.12, {
              uvTile: 1,
            });
          }
        }
        b.addBox(glow, 0.21, 0.38, 0.21, lamp.x, baseY + 3.72, lamp.z, { uvTile: 1 });
        b.addBox(metal, 0.36, 0.07, 0.36, lamp.x, baseY + 3.97, lamp.z, { uvTile: 1 });
        b.addCylinder(metal, 0.02, 0.15, 0.16, 8, lamp.x, baseY + 4.08, lamp.z, { uvTile: 1 });
      } else {
        // Street light: concrete foot, tapered steel pole, outreach arm and LED head.
        const top = baseY + 5.15;
        b.addCylinder(concrete, 0.22, 0.28, 0.3, 12, lamp.x, baseY + 0.15, lamp.z, { uvTile: 1 });
        b.addCylinder(metal, 0.075, 0.115, 5.0, 10, lamp.x, baseY + 0.28 + 2.5, lamp.z, { uvTile: 1 });
        b.addCylinder(galv, 0.1, 0.1, 0.3, 10, lamp.x, baseY + 5.25, lamp.z, { uvTile: 1 });
        // Arm rising gently toward the carriageway.
        b.addBox(metal, 0.085, 0.085, 1.45, lamp.x + dx * 0.62, top + 0.18, lamp.z + dz * 0.62, {
          ry: lamp.rotation,
          rx: 0.13,
          uvTile: 1,
        });
        // Brace.
        b.addBox(metal, 0.055, 0.055, 0.86, lamp.x + dx * 0.34, top - 0.12, lamp.z + dz * 0.34, {
          ry: lamp.rotation,
          rx: -0.55,
          uvTile: 1,
        });
        // Lamp housing and lens.
        const hx = lamp.x + dx * 1.36;
        const hz = lamp.z + dz * 1.36;
        b.addBox(metal, 0.3, 0.13, 0.68, hx, top + 0.32, hz, { ry: lamp.rotation, uvTile: 1 });
        b.addBox(glow, 0.22, 0.055, 0.52, hx, top + 0.235, hz, { ry: lamp.rotation, uvTile: 1 });
      }
      collision.addCircle({ id: `candeeiro-${lamp.x}-${lamp.z}`, x: lamp.x, z: lamp.z, radius: 0.22 });
      this.colliderCount += 1;
    }
  }

  private addUtilityPoles(
    b: StaticMeshBuilder,
    poles: readonly UtilityPoleDefinition[],
    collision: StaticCollisionWorld,
  ): void {
    const concrete = this.materials.get('concrete');
    const galv = this.materials.get('metal-galvanized');
    const insulator = this.materials.get('plaster-white');
    for (const pole of poles) {
      const baseY = collision.groundHeightAt(pole.x, pole.z);
      b.addCylinder(concrete, 0.09, 0.15, POLE_HEIGHT, 10, pole.x, baseY + POLE_HEIGHT / 2, pole.z, {
        uvTile: 1.6,
      });
      // Crossarm spanning across X (cable run is along Z).
      b.addBox(galv, 1.55, 0.08, 0.09, pole.x, baseY + POLE_HEIGHT - 0.95, pole.z, { uvTile: 1 });
      b.addBox(galv, 0.07, 0.7, 0.07, pole.x, baseY + POLE_HEIGHT - 1.25, pole.z, { uvTile: 1 });
      for (const offset of [-0.62, 0, 0.62]) {
        b.addCylinder(insulator, 0.045, 0.06, 0.16, 8, pole.x + offset, baseY + POLE_HEIGHT - 0.83, pole.z, {
          uvTile: 1,
        });
      }
      collision.addCircle({ id: `poste-${pole.x}-${pole.z}`, x: pole.x, z: pole.z, radius: 0.24 });
      this.colliderCount += 1;
    }
  }

  private addManholes(b: StaticMeshBuilder, manholes: readonly ManholeDefinition[]): void {
    const iron = this.materials.get('metal-dark');
    const ring = this.materials.get('metal-rust');
    for (const manhole of manholes) {
      b.addCylinder(ring, 0.46, 0.46, 0.022, 16, manhole.x, 0.012, manhole.z, { uvTile: 1 });
      b.addCylinder(iron, 0.39, 0.39, 0.024, 16, manhole.x, 0.02, manhole.z, { uvTile: 1 });
      // Raised cover pattern bars.
      for (const offset of [-0.18, 0, 0.18]) {
        b.addBox(ring, 0.5, 0.01, 0.035, manhole.x, 0.036, manhole.z + offset, { uvTile: 1 });
      }
    }
  }

  private addDrainGrates(b: StaticMeshBuilder, collision: StaticCollisionWorld): void {
    const iron = this.materials.get('metal-dark');
    const rust = this.materials.get('metal-rust');
    // Gutter grates along the two north–south avenues, near the curbs.
    const roads: readonly { center: number; width: number }[] = [
      { center: -24, width: 12 },
      { center: 22, width: 8 },
    ];
    const zs = [-56, -44, -32, -20, 8, 16, 42, 54];
    for (const road of roads) {
      for (const side of [-1, 1] as const) {
        for (const z of zs) {
          const x = road.center + side * (road.width / 2 - 0.3);
          if (collision.groundHeightAt(x, z) > 0.05) {
            continue;
          }
          b.addBox(iron, 0.38, 0.03, 0.72, x, 0.015, z, { uvTile: 1 });
          for (let s = 0; s < 4; s += 1) {
            b.addBox(rust, 0.24, 0.012, 0.055, x, 0.034, z - 0.24 + s * 0.16, { uvTile: 1 });
          }
        }
      }
    }
  }

  private buildStaircases(b: StaticMeshBuilder, stairs: readonly StaircaseDefinition[], collision: StaticCollisionWorld): void {
    for (const st of stairs) {
      const steps = st.steps ?? 8;
      const stepH = 0.22;
      const stepD = 0.32;
      const stepW = 1.4;
      const baseY = 0;
      const m = this.materials.get('concrete-light');
      for (let i = 0; i < steps; i++) {
        const y = baseY + stepH * (i + 0.5);
        const localZ = -((steps - 1) * stepD) / 2 + i * stepD;
        const cos = Math.cos(st.rotation);
        const sin = Math.sin(st.rotation);
        const wx = st.x + localZ * sin;
        const wz = st.z + localZ * cos;
        b.addBox(m, stepW, stepH, stepD, wx, y, wz, { uvTile: 1.2 });
      }
      const totalH = steps * stepH;
      const totalD = steps * stepD;
      for (const side of [-1, 1]) {
        const localX = side * (stepW / 2 - 0.06);
        const cos = Math.cos(st.rotation);
        const sin = Math.sin(st.rotation);
        const wx = st.x + localX * cos;
        const wz = st.z - localX * sin;
        b.addBox(this.materials.get('metal-galvanized'), 0.08, 1.0, totalD, wx, totalH / 2 + 0.5, wz, { uvTile: 1 });
      }
      addRotatedBoxCollider(collision, 'stair-' + st.id, st.x, st.z, stepW / 2 + 0.1, totalD / 2 + 0.1, st.rotation);
      this.cameraBoxes.push(rotatedCameraBox(st.x, st.z, stepW / 2 + 0.1, totalD / 2 + 0.1, st.rotation, 0, totalH + 1.2));
      this.colliderCount += 1;
    }
  }

  private addBoundary(b: StaticMeshBuilder, halfExtent: number): void {
    const concrete = this.materials.get('concrete');
    const cap = this.materials.get('trim-grey');
    const metal = this.materials.get('metal-dark');
    const wallH = 0.55;
    const fenceH = 1.75;
    const wallT = 0.3;

    // Base walls with cap.
    for (const side of [-1, 1] as const) {
      b.addBox(concrete, halfExtent * 2 + wallT, wallH, wallT, 0, wallH / 2, side * halfExtent, { uvTile: 2.2 });
      b.addBox(cap, halfExtent * 2 + wallT + 0.08, 0.08, wallT + 0.08, 0, wallH + 0.04, side * halfExtent, {
        uvTile: 2.2,
      });
      b.addBox(concrete, wallT, wallH, halfExtent * 2 + wallT, side * halfExtent, wallH / 2, 0, { uvTile: 2.2 });
      b.addBox(cap, wallT + 0.08, 0.08, halfExtent * 2 + wallT + 0.08, side * halfExtent, wallH + 0.04, 0, {
        uvTile: 2.2,
      });
    }

    // Posts every 5 m and rails/bars between them.
    const spacing = 5;
    const count = Math.round((halfExtent * 2) / spacing);
    for (let i = 0; i <= count; i += 1) {
      const p = -halfExtent + i * spacing;
      for (const side of [-1, 1] as const) {
        b.addBox(concrete, 0.42, fenceH + 0.1, 0.42, p, (fenceH + 0.1) / 2, side * halfExtent, { uvTile: 1.8 });
        b.addBox(cap, 0.5, 0.08, 0.5, p, fenceH + 0.14, side * halfExtent, { uvTile: 1.8 });
        b.addBox(concrete, 0.42, fenceH + 0.1, 0.42, side * halfExtent, (fenceH + 0.1) / 2, p, { uvTile: 1.8 });
        b.addBox(cap, 0.5, 0.08, 0.5, side * halfExtent, fenceH + 0.14, p, { uvTile: 1.8 });
      }
    }

    // Horizontal rails along each side.
    for (const side of [-1, 1] as const) {
      for (const y of [wallH + 0.42, wallH + 0.9]) {
        b.addBox(metal, halfExtent * 2, 0.055, 0.055, 0, y, side * halfExtent, { uvTile: 1 });
        b.addBox(metal, 0.055, 0.055, halfExtent * 2, side * halfExtent, y, 0, { uvTile: 1 });
      }
    }

    // Vertical bars between posts (two per metre).
    const barSpacing = 0.62;
    for (let p = -halfExtent + barSpacing; p < halfExtent; p += barSpacing) {
      for (const side of [-1, 1] as const) {
        b.addBox(metal, 0.035, fenceH - wallH - 0.15, 0.035, p, wallH + (fenceH - wallH) / 2 + 0.08, side * halfExtent, {
          uvTile: 1,
        });
        b.addBox(metal, 0.035, fenceH - wallH - 0.15, 0.035, side * halfExtent, wallH + (fenceH - wallH) / 2 + 0.08, p, {
          uvTile: 1,
        });
      }
    }
  }

  private buildCables(spans: readonly CableSpanDefinition[]): LineSegments | null {
    if (spans.length === 0) {
      return null;
    }
    const positions: number[] = [];
    const segments = 16;
    for (const span of spans) {
      for (const offset of [-0.62, 0, 0.62]) {
        for (let i = 0; i < segments; i += 1) {
          for (const t of [i / segments, (i + 1) / segments]) {
            const x = span.from.x + offset + (span.to.x - span.from.x) * t;
            const z = span.from.z + (span.to.z - span.from.z) * t;
            const y = span.height - span.sag * 4 * t * (1 - t);
            positions.push(x, y, z);
          }
        }
      }
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
    geometry.computeBoundingSphere();
    const material = new LineBasicMaterial({ color: 0x1d1b19, transparent: true, opacity: 0.9 });
    const lines = new LineSegments(geometry, material);
    lines.name = 'overhead-cables';
    return lines;
  }
}
