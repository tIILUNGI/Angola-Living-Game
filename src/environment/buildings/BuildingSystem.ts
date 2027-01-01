import { Group } from 'three';
import type { Aabb3D } from '../../physics/CameraCollision';
import type { MaterialLibrary } from '../materials/MaterialLibrary';
import type { BuildingDefinition } from './BuildingDefinitions';
import { BuildingFactory, type BuiltBuilding } from './BuildingFactory';

export interface BuildingSystemResult {
  readonly group: Group;
  readonly buildings: readonly BuiltBuilding[];
  readonly cameraBoxes: readonly Aabb3D[];
  readonly meshCount: number;
}

/**
 * Modular building system: builds every building definition through the
 * parameterised factory and exposes footprints for collision and tests.
 */
export class BuildingSystem {
  private readonly factory: BuildingFactory;

  public constructor(materials: MaterialLibrary) {
    this.factory = new BuildingFactory(materials);
  }

  public build(definitions: readonly BuildingDefinition[]): BuildingSystemResult {
    const group = new Group();
    group.name = 'buildings';
    const buildings: BuiltBuilding[] = [];
    const cameraBoxes: Aabb3D[] = [];
    let meshCount = 0;

    for (const definition of definitions) {
      const built = this.factory.build(definition);
      group.add(built.group);
      buildings.push(built);
      cameraBoxes.push(...built.cameraOccluders);
      meshCount += built.meshCount;
    }

    return { group, buildings, cameraBoxes, meshCount };
  }
}
