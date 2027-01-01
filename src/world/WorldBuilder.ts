import { Group, Mesh } from 'three';
import type { BufferGeometry, Material, Object3D } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { WORLD_DATA, type WorldData } from '../data/world/prenda';
import { BuildingSystem, type BuildingSystemResult } from '../environment/buildings/BuildingSystem';
import { MaterialLibrary } from '../environment/materials/MaterialLibrary';
import { StaticMeshBuilder } from '../environment/materials/StaticMeshBuilder';
import { PropSystem } from '../environment/props/PropSystem';
import { RoadSystem } from '../environment/roads/RoadSystem';
import { VegetationSystem } from '../environment/vegetation/VegetationSystem';
import type { Aabb3D } from '../physics/CameraCollision';
import { StaticCollisionWorld } from '../physics/StaticCollisionWorld';
import { buildSurfaceMap } from '../vehicles/surfaces/VehicleSurface';
import {
  DEFAULT_WORLD_BUILD_CONFIGURATION,
  type WorldBuildConfiguration,
} from './WorldConfiguration';

export interface WorldBuildStats {
  readonly districtName: string;
  readonly sizeMeters: number;
  readonly buildingCount: number;
  readonly roadCount: number;
  readonly treeCount: number;
  readonly shrubCount: number;
  readonly marketStallCount: number;
  readonly lampCount: number;
  readonly containerCount: number;
  readonly propColliderCount: number;
  readonly colliderCount: number;
  readonly cameraColliderCount: number;
  readonly groundRegionCount: number;
  readonly meshCount: number;
  readonly drawCallEstimate: number;
  readonly triangleCount: number;
  readonly materialCount: number;
  readonly textureCount: number;
  readonly buildTimeMs: number;
  readonly spawn: { readonly x: number; readonly z: number; readonly facingYaw: number };
}

export interface BuiltWorld {
  readonly root: Group;
  readonly collision: StaticCollisionWorld;
  readonly materials: MaterialLibrary;
  readonly cameraBoxes: readonly Aabb3D[];
  readonly stats: WorldBuildStats;
  dispose(): void;
}

// Ground patches are provided by WorldData (data-driven, per district).

function countTriangles(mesh: Mesh): number {
  const geometry = mesh.geometry;
  const index = geometry.getIndex();
  if (index) {
    return index.count / 3;
  }
  const position = geometry.getAttribute('position');
  return position ? position.count / 3 : 0;
}

/**
 * Global batching for buildings: merges every building's meshes into one mesh
 * per shared material, freeing the per-building geometries afterwards. The
 * per-building groups returned by BuildingSystem stay untouched for tests and
 * collider/camera metadata; only the rendered scene graph is reduced.
 */
function batchBuildingsByMaterial(buildingResult: BuildingSystemResult): Group {
  const batched = new Group();
  batched.name = 'buildings';
  const buckets = new Map<Material, BufferGeometry[]>();
  buildingResult.group.updateMatrixWorld(true);

  for (const built of buildingResult.buildings) {
    for (const child of built.group.children) {
      const mesh = child as Mesh;
      if (!mesh.isMesh) continue;
      const material = mesh.material as Material;
      const geometry = mesh.geometry;
      const flat = geometry.getIndex() ? geometry.toNonIndexed() : geometry.clone();
      flat.applyMatrix4(mesh.matrixWorld);
      for (const name of Object.keys(flat.attributes)) {
        if (name !== 'position' && name !== 'normal' && name !== 'uv') {
          flat.deleteAttribute(name);
        }
      }
      let list = buckets.get(material);
      if (!list) {
        list = [];
        buckets.set(material, list);
      }
      list.push(flat);
    }
  }

  // Release the per-building GPU buffers now that they have been copied/merged.
  for (const built of buildingResult.buildings) {
    built.group.traverse((object) => {
      const mesh = object as Partial<Mesh>;
      if (mesh.isMesh && mesh.geometry) {
        (mesh.geometry as BufferGeometry).dispose();
      }
    });
    built.group.clear();
  }

  for (const [material, geometries] of buckets) {
    const merged = mergeGeometries(geometries, false);
    for (const geometry of geometries) {
      geometry.dispose();
    }
    if (!merged) continue;
    merged.computeBoundingSphere();
    const mesh = new Mesh(merged, material);
    mesh.name = `buildings-${material.name || 'material'}`;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    batched.add(mesh);
  }
  return batched;
}

function disposeObject(root: Object3D): void {
  root.traverse((object) => {
    const mesh = object as Partial<Mesh>;
    if (mesh.geometry) {
      (mesh.geometry as BufferGeometry).dispose();
    }
    const material = mesh.material as Material | Material[] | undefined;
    if (Array.isArray(material)) {
      for (const entry of material) {
        entry.dispose();
      }
    } else if (material) {
      material.dispose();
    }
  });
}

/**
 * Assembles a district from WorldData: ground, modular roads, parameterised
 * buildings, public space and props, vegetation, and a matching static
 * collision/camera-occluder model. All geometry belongs to the returned root
 * group and is released by dispose().
 */
export class WorldBuilder {
  private readonly config: WorldBuildConfiguration;

  public constructor(config: WorldBuildConfiguration = DEFAULT_WORLD_BUILD_CONFIGURATION) {
    this.config = config;
  }

  public build(data: WorldData = WORLD_DATA): BuiltWorld {
    const startedAt = typeof performance !== 'undefined' ? performance.now() : 0;
    const materials = new MaterialLibrary(4);
    const halfExtent = data.neighborhood.sizeMeters / 2;
    const collision = new StaticCollisionWorld({
      halfExtent,
      groundY: this.config.groundY,
    });
    const root = new Group();
    root.name = data.neighborhood.id;

    // --- Terrain base ---
    const groundBuilder = new StaticMeshBuilder();
    const dirt = materials.get('dirt');
    const outer = halfExtent * 2 + 100;
    groundBuilder.addBox(dirt, outer, 0.04, outer, 0, -0.07, 0, { uvTile: 6 });
    groundBuilder.addBox(dirt, halfExtent * 2, 0.05, halfExtent * 2, 0, -0.03, 0, {
      uvTile: 3.2,
    });
    for (const patch of data.groundPatches ?? []) {
      const w = patch.rect.maxX - patch.rect.minX;
      const d = patch.rect.maxZ - patch.rect.minZ;
      groundBuilder.addBox(
        materials.get(patch.material),
        w,
        0.03,
        d,
        (patch.rect.minX + patch.rect.maxX) / 2,
        patch.height - 0.015,
        (patch.rect.minZ + patch.rect.maxZ) / 2,
        { uvTile: 2.2 },
      );
    }
    const ground = groundBuilder.build({ name: 'terrain', castShadow: false, receiveShadow: true });
    root.add(ground);

    // --- Roads, sidewalks and curbs ---
    const roadSystem = new RoadSystem(materials);
    const roads = roadSystem.build(data.roads, {
      halfExtent,
      sidewalkHeight: this.config.sidewalkHeight,
      registerGround: (id, rect, height) => {
        collision.addGroundRegion({ id, rect, height });
      },
    });
    root.add(roads);

    // --- Driving surfaces (Stage 5.3) ---
    // Derived from the same geography that renders the district: roads and
    // sidewalks (including oriented polyline roads), the raised plaza slab and
    // the urbanism ground patches (grass/soil/gravel); bare ground is dirt.
    collision.surfaceMap = buildSurfaceMap({
      roads: data.roads,
      halfExtent,
      groundPatches: data.groundPatches,
      plazaBounds: data.plaza?.bounds,
    });

    // --- Buildings ---
    const buildingSystem = new BuildingSystem(materials);
    const buildingResult = buildingSystem.build(data.buildings);
    root.add(batchBuildingsByMaterial(buildingResult));
    let propColliderCount = 0;
    for (const built of buildingResult.buildings) {
      const def = data.buildings.find((b) => b.id === built.id);
      const maxY = def ? def.wallHeight + 0.15 : 20;
      collision.addBox({ id: `edificio-${built.id}`, ...built.footprint, minY: 0, maxY });
    }

    // --- Public space, walls, street furniture, market and utilities ---
    const propSystem = new PropSystem(materials);
    const propResult = propSystem.build(
      {
        plaza: data.plaza,
        propertyWalls: data.propertyWalls,
        benches: data.benches,
        planters: data.planters,
        bollards: data.bollards,
        kiosk: data.kiosk,
        marketStalls: data.marketStalls,
        lamps: data.lamps,
        utilityPoles: data.utilityPoles,
        cableSpans: data.cableSpans,
        containers: data.containers,
        manholes: data.manholes,
        staircases: data.staircases ?? [],
      },
      collision,
      {
        halfExtent,
        plazaHeight: this.config.plazaHeight,
        sidewalkHeight: this.config.sidewalkHeight,
        isWalkable: () => true,
      },
    );
    root.add(propResult.group);
    propColliderCount = propResult.colliderCount;

    // --- Rooftop decks (elevated walkable surfaces) ---
    const rooftop = this.buildRooftopDecks(root, materials, collision, data);
    propColliderCount += rooftop.colliderCount;

    // --- Vegetation ---
    const vegetationSystem = new VegetationSystem(materials);
    const vegetation = vegetationSystem.build(data.trees, data.shrubs, collision);
    root.add(vegetation.group);

    const cameraBoxes: Aabb3D[] = [
      ...buildingResult.cameraBoxes,
      ...propResult.cameraBoxes,
      ...rooftop.cameraBoxes,
    ];

    // --- Stats ---
    let meshCount = 0;
    let drawCallEstimate = 0;
    let triangleCount = 0;
    root.traverse((object) => {
      const mesh = object as Partial<Mesh>;
      if (mesh.isMesh) {
        meshCount += 1;
        drawCallEstimate += 1;
        triangleCount += countTriangles(object as Mesh);
      } else if ((object as { isLineSegments?: boolean }).isLineSegments) {
        drawCallEstimate += 1;
      }
    });

    const finishedAt = typeof performance !== 'undefined' ? performance.now() : 0;
    const stats: WorldBuildStats = {
      districtName: data.neighborhood.name,
      sizeMeters: data.neighborhood.sizeMeters,
      buildingCount: buildingResult.buildings.length,
      roadCount: data.roads.length,
      treeCount: vegetation.treeCount,
      shrubCount: vegetation.shrubCount,
      marketStallCount: propResult.marketStallCount,
      lampCount: data.lamps.length,
      containerCount: data.containers.length,
      propColliderCount,
      colliderCount: collision.colliderCount,
      cameraColliderCount: cameraBoxes.length,
      groundRegionCount: collision.groundRegionCount,
      meshCount,
      drawCallEstimate,
      triangleCount: Math.round(triangleCount),
      materialCount: materials.materialCount,
      textureCount: materials.patternTextureCount + materials.signTextureCount,
      buildTimeMs: Math.round((finishedAt - startedAt) * 100) / 100,
      spawn: { x: data.playerStart.x, z: data.playerStart.z, facingYaw: data.playerStart.facingYaw },
    };

    let disposed = false;
    return {
      root,
      collision,
      materials,
      cameraBoxes,
      stats,
      dispose: () => {
        if (disposed) {
          return;
        }
        disposed = true;
        root.removeFromParent();
        disposeObject(root);
        root.clear();
        materials.dispose();
      },
    };
  }

  private buildRooftopDecks(
    root: Group,
    materials: MaterialLibrary,
    collision: StaticCollisionWorld,
    data: WorldData,
  ): { colliderCount: number; cameraBoxes: Aabb3D[] } {
    // Lote 11 - Prédio dos Cooperantes (procedural-fill). Real rooftop deck integrated in world.
    const def = data.buildings.find((b) => b.id === 'lote-11-predio-cooperantes');
    if (!def) return { colliderCount: 0, cameraBoxes: [] };
    const y = def.wallHeight;
    const cx = def.center.x;
    const cz = def.center.z;
    const swap = def.facing === 'east' || def.facing === 'west';
    const w = (swap ? def.depth : def.width) - 0.8;
    const d = (swap ? def.width : def.depth) - 0.8;
    const deck = new StaticMeshBuilder();
    deck.addBox(materials.get('concrete-light'), w, 0.22, d, cx, y + 0.11, cz, { uvTile: 2.5 });
    const ph = 1.1;
    const pt = 0.25;
    deck.addBox(materials.get('concrete'), w, ph, pt, cx, y + ph / 2, cz - d / 2 + pt / 2, { uvTile: 1.5 });
    deck.addBox(materials.get('concrete'), w, ph, pt, cx, y + ph / 2, cz + d / 2 - pt / 2, { uvTile: 1.5 });
    deck.addBox(materials.get('concrete'), pt, ph, d, cx - w / 2 + pt / 2, y + ph / 2, cz, { uvTile: 1.5 });
    deck.addBox(materials.get('concrete'), pt, ph, d, cx + w / 2 - pt / 2, y + ph / 2, cz, { uvTile: 1.5 });
    deck.addBox(materials.get('metal-galvanized'), 1.2, 1.2, 1.2, cx + 4, y + 0.82, cz - 2, { uvTile: 1 });
    deck.addBox(materials.get('concrete'), 1.6, 0.25, 1.6, cx + 4, y + 0.34, cz - 2, { uvTile: 1.2 });
    deck.addBox(materials.get('wood'), 1.6, 0.45, 0.5, cx - 4, y + 0.45, cz + 3, { uvTile: 1.2 });
    deck.addBox(materials.get('wood-dark'), 1.6, 0.5, 0.1, cx - 4, y + 0.9, cz + 3.3, { uvTile: 1.2 });
    const mesh = deck.build({ name: 'rooftop-deck-lote-11', castShadow: true, receiveShadow: true });
    root.add(mesh);

    collision.addGroundRegion({ id: 'rooftop-lote-11', rect: { minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2 }, height: y + 0.22 });
    const top = y + ph;
    const base = y;
    collision.addBox({ id: 'rooftop-lote11-rail-n', minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz - d / 2 + pt, minY: base, maxY: top });
    collision.addBox({ id: 'rooftop-lote11-rail-s', minX: cx - w / 2, maxX: cx + w / 2, minZ: cz + d / 2 - pt, maxZ: cz + d / 2, minY: base, maxY: top });
    collision.addBox({ id: 'rooftop-lote11-rail-w', minX: cx - w / 2, maxX: cx - w / 2 + pt, minZ: cz - d / 2, maxZ: cz + d / 2, minY: base, maxY: top });
    collision.addBox({ id: 'rooftop-lote11-rail-e', minX: cx + w / 2 - pt, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2, minY: base, maxY: top });
    collision.addBox({ id: 'rooftop-lote11-tank', minX: cx + 3.2, maxX: cx + 4.8, minZ: cz - 2.8, maxZ: cz - 1.2, minY: base, maxY: y + 1.6 });
    // Camera occluders for the terrace solids (parapets + tank). The open deck and
    // the air above it stay free so the third-person camera never collapses there.
    const cameraBoxes: Aabb3D[] = [
      { minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz - d / 2 + pt, minY: base, maxY: top },
      { minX: cx - w / 2, maxX: cx + w / 2, minZ: cz + d / 2 - pt, maxZ: cz + d / 2, minY: base, maxY: top },
      { minX: cx - w / 2, maxX: cx - w / 2 + pt, minZ: cz - d / 2, maxZ: cz + d / 2, minY: base, maxY: top },
      { minX: cx + w / 2 - pt, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2, minY: base, maxY: top },
      { minX: cx + 3.2, maxX: cx + 4.8, minZ: cz - 2.8, maxZ: cz - 1.2, minY: base, maxY: y + 1.6 },
    ];
    return { colliderCount: 5, cameraBoxes };
  }
}

