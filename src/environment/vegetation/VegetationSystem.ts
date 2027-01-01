import type { Group } from 'three';
import type { StaticCollisionWorld } from '../../physics/StaticCollisionWorld';
import type { MaterialKey } from '../materials/MaterialKeys';
import type { MaterialLibrary } from '../materials/MaterialLibrary';
import { StaticMeshBuilder, localMatrix } from '../materials/StaticMeshBuilder';
import type { ShrubDefinition, TreeDefinition } from '../props/PropSystem';

export interface VegetationBuildResult {
  readonly group: Group;
  readonly treeCount: number;
  readonly shrubCount: number;
  readonly trunkColliderCount: number;
}

function seededRandom(seed: number): () => number {
  let state = (seed * 2654435761) >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/**
 * Trees (street trees, fruit trees and palms) and shrubs, built as merged
 * geometry per material. Trunks are solid colliders; crowns and shrubs are
 * decorative and do not block movement.
 */
export class VegetationSystem {
  private readonly materials: MaterialLibrary;

  public constructor(materials: MaterialLibrary) {
    this.materials = materials;
  }

  public build(
    trees: readonly TreeDefinition[],
    shrubs: readonly ShrubDefinition[],
    collision: StaticCollisionWorld,
  ): VegetationBuildResult {
    const builder = new StaticMeshBuilder();
    let trunkColliderCount = 0;

    for (const tree of trees) {
      const baseY = collision.groundHeightAt(tree.x, tree.z);
      const scale = tree.scale ?? 1;
      const kind = tree.kind ?? 'street';
      if (kind === 'street') {
        this.addStreetTree(builder, tree, baseY, scale);
      } else if (kind === 'fruit') {
        this.addFruitTree(builder, tree, baseY, scale);
      } else {
        this.addPalm(builder, tree, baseY, scale);
      }

      const trunkRadius = kind === 'palm' ? 0.22 * scale : 0.3 * scale;
      collision.addCircle({
        id: `arvore-${tree.variant}`,
        x: tree.x,
        z: tree.z,
        radius: trunkRadius,
      });
      trunkColliderCount += 1;
    }

    for (const shrub of shrubs) {
      const baseY = collision.groundHeightAt(shrub.x, shrub.z);
      const scale = shrub.scale ?? 1;
      const rand = seededRandom(Math.round(shrub.x * 131 + shrub.z * 71));
      for (let i = 0; i < 3; i += 1) {
        const rx = (rand() - 0.5) * 0.7 * scale;
        const rz = (rand() - 0.5) * 0.7 * scale;
        const radius = (0.34 + rand() * 0.2) * scale;
        builder.addSphere(
          this.materials.get(i === 1 ? 'foliage' : 'shrub'),
          radius,
          shrub.x + rx,
          baseY + radius * 0.72,
          shrub.z + rz,
          { widthSegments: 9, heightSegments: 6, sy: 0.82, uvTile: 1 },
        );
      }
      if (rand() > 0.45) {
        builder.addSphere(this.materials.get('foliage-light'), 0.24 * scale, shrub.x + 0.2, baseY + 0.52 * scale, shrub.z - 0.15, {
          widthSegments: 8,
          heightSegments: 6,
          sy: 0.8,
          uvTile: 1,
        });
      }
    }

    const group = builder.build({ name: 'vegetation', castShadow: true, receiveShadow: true });
    return { group, treeCount: trees.length, shrubCount: shrubs.length, trunkColliderCount };
  }

  private addTreePit(builder: StaticMeshBuilder, x: number, z: number, baseY: number): void {
    builder.addCylinder(this.materials.get('soil'), 0.62, 0.62, 0.035, 12, x, baseY + 0.012, z, { uvTile: 1.2 });
    builder.addCylinder(this.materials.get('concrete'), 0.72, 0.72, 0.02, 12, x, baseY + 0.004, z, { uvTile: 1.2 });
  }

  private addStreetTree(
    builder: StaticMeshBuilder,
    tree: TreeDefinition,
    baseY: number,
    scale: number,
  ): void {
    const rand = seededRandom(tree.variant * 977 + 13);
    const trunkH = 3.15 * scale + rand() * 0.5;
    const trunkR = 0.21 * scale;
    this.addTreePit(builder, tree.x, tree.z, baseY);

    const trunk = this.materials.get('trunk');
    builder.addCylinder(trunk, trunkR * 0.72, trunkR, trunkH, 9, tree.x, baseY + trunkH / 2, tree.z, {
      uvTile: 1.6,
    });
    // Root flare.
    builder.addCylinder(trunk, trunkR, trunkR * 1.35, 0.42, 9, tree.x, baseY + 0.21, tree.z, { uvTile: 1.6 });

    // Forked branches reaching into the crown.
    for (let i = 0; i < 3; i += 1) {
      const angle = (i / 3) * Math.PI * 2 + rand() * 0.8;
      builder.addCylinder(
        trunk,
        trunkR * 0.3,
        trunkR * 0.55,
        1.75 * scale,
        6,
        tree.x + Math.sin(angle) * 0.5 * scale,
        baseY + trunkH + 0.35,
        tree.z + Math.cos(angle) * 0.5 * scale,
        { rx: 0.55, ry: angle, uvTile: 1.6 },
      );
    }

    // Crown made of overlapping clusters in three foliage tones.
    const crownKeys: readonly MaterialKey[] = ['foliage', 'foliage-dark', 'foliage-light', 'foliage', 'foliage-dark', 'foliage-light'];
    const crownY = baseY + trunkH + 1.35 * scale;
    const clusters = 8;
    for (let i = 0; i < clusters; i += 1) {
      const angle = (i / clusters) * Math.PI * 2 + rand() * 0.5;
      const ring = i === 0 ? 0 : (0.62 + rand() * 0.55) * scale;
      const radius = (i === 0 ? 1.62 : 1.0 + rand() * 0.38) * scale;
      const ox = Math.sin(angle) * ring;
      const oz = Math.cos(angle) * ring;
      const oy = i === 0 ? 0.5 * scale : (rand() - 0.42) * 0.95 * scale;
      builder.addSphere(
        this.materials.get(crownKeys[i % crownKeys.length]),
        radius,
        tree.x + ox,
        crownY + oy,
        tree.z + oz,
        {
          widthSegments: i === 0 ? 18 : 14,
          heightSegments: i === 0 ? 12 : 10,
          sy: 0.82 + rand() * 0.12,
          ry: rand() * Math.PI,
          uvTile: 1.2,
        },
      );
    }
  }

  private addFruitTree(
    builder: StaticMeshBuilder,
    tree: TreeDefinition,
    baseY: number,
    scale: number,
  ): void {
    const rand = seededRandom(tree.variant * 613 + 29);
    const trunkH = 1.95 * scale + rand() * 0.3;
    const trunkR = 0.19 * scale;
    this.addTreePit(builder, tree.x, tree.z, baseY);
    const trunk = this.materials.get('trunk');
    builder.addCylinder(trunk, trunkR * 0.74, trunkR, trunkH, 9, tree.x, baseY + trunkH / 2, tree.z, {
      uvTile: 1.6,
    });
    builder.addCylinder(trunk, trunkR, trunkR * 1.3, 0.36, 9, tree.x, baseY + 0.18, tree.z, { uvTile: 1.6 });

    const crownKeys: readonly MaterialKey[] = ['foliage', 'foliage-dark', 'foliage-light', 'foliage'];
    const crownY = baseY + trunkH + 0.95 * scale;
    for (let i = 0; i < 5; i += 1) {
      const angle = (i / 5) * Math.PI * 2 + rand();
      const ring = i === 0 ? 0 : (0.55 + rand() * 0.35) * scale;
      const radius = (i === 0 ? 1.35 : 0.95 + rand() * 0.28) * scale;
      builder.addSphere(
        this.materials.get(crownKeys[i % crownKeys.length]),
        radius,
        tree.x + Math.sin(angle) * ring,
        crownY + (i === 0 ? 0.35 : (rand() - 0.4) * 0.5) * scale,
        tree.z + Math.cos(angle) * ring,
        { widthSegments: 15, heightSegments: 11, sy: 0.82, ry: rand() * Math.PI, uvTile: 1.2 },
      );
    }
    // Visible fruit dotted around the crown.
    const fruitKeys: readonly MaterialKey[] = tree.variant % 3 === 0 ? ['paint-yellow', 'flower-red'] : ['paint-yellow', 'foliage-light'];
    for (let i = 0; i < 9; i += 1) {
      const angle = rand() * Math.PI * 2;
      const ring = (0.8 + rand() * 0.65) * scale;
      const y = crownY + (rand() - 0.45) * 1.25 * scale;
      builder.addSphere(
        this.materials.get(fruitKeys[i % fruitKeys.length]),
        0.115 * scale,
        tree.x + Math.sin(angle) * ring,
        y,
        tree.z + Math.cos(angle) * ring,
        { widthSegments: 7, heightSegments: 5, uvTile: 1 },
      );
    }
  }

  private addPalm(
    builder: StaticMeshBuilder,
    tree: TreeDefinition,
    baseY: number,
    scale: number,
  ): void {
    const rand = seededRandom(tree.variant * 431 + 7);
    const trunkH = 5.3 * scale + rand() * 0.35;
    this.addTreePit(builder, tree.x, tree.z, baseY);
    const trunk = this.materials.get('trunk');
    const trunkR = 0.17 * scale;

    // Slightly tapered trunk with growth rings.
    builder.addCylinder(trunk, trunkR * 0.8, trunkR * 1.25, trunkH, 10, tree.x, baseY + trunkH / 2, tree.z, {
      uvTile: 1.8,
    });
    for (const ratio of [0.2, 0.42, 0.64, 0.84]) {
      builder.addCylinder(
        trunk,
        trunkR * (1.16 - ratio * 0.34),
        trunkR * (1.22 - ratio * 0.34),
        0.11,
        10,
        tree.x,
        baseY + trunkH * ratio,
        tree.z,
        { uvTile: 1.6 },
      );
    }
    // Crown bulb.
    const crownY = baseY + trunkH + 0.08;
    builder.addSphere(this.materials.get('trunk'), 0.34 * scale, tree.x, crownY, tree.z, {
      widthSegments: 9,
      heightSegments: 7,
      sy: 0.8,
      uvTile: 1.2,
    });

    const frondKeys: readonly MaterialKey[] = ['foliage', 'foliage-dark', 'foliage-light'];
    const crownParent = localMatrix(tree.x, crownY, tree.z);
    for (let i = 0; i < 13; i += 1) {
      const angle = (i / 13) * Math.PI * 2 + rand() * 0.25;
      const frondLength = (1.55 + rand() * 0.45) * scale;
      const isYoung = i % 4 === 0;
      const tilt = isYoung ? -0.18 : 0.38 + rand() * 0.2;
      const key = frondKeys[i % frondKeys.length];
      // Outer fronds arc outward and droop; central ones stand up.
      builder.addSphere(this.materials.get(key), 1, 0, isYoung ? 0.45 : 0.1, frondLength * 0.72, {
        parent: crownParent,
        ry: angle,
        rx: tilt,
        sx: 0.24 * scale,
        sy: 0.055 * scale,
        sz: frondLength,
        widthSegments: 12,
        heightSegments: 7,
        uvTile: 1.2,
      });
      // Second leaflet pair angled away for a fuller crown.
      builder.addSphere(this.materials.get(key), 1, 0, isYoung ? 0.55 : 0.2, frondLength * 0.64, {
        parent: crownParent,
        ry: angle + 0.38,
        rx: tilt + (isYoung ? 0 : 0.22),
        sx: 0.17 * scale,
        sy: 0.045 * scale,
        sz: frondLength * 0.82,
        widthSegments: 10,
        heightSegments: 6,
        uvTile: 1.2,
      });
    }
  }
}
