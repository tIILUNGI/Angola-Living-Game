import {
  facingToYaw,
  type Facing,
  type Point2,
} from '../../world/WorldCoordinates';
import type { BuildingDefinition } from './BuildingDefinitions';

/** Stable 0..1 hash for deterministic per-building choices. */
export function buildingHash(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) / 4294967295;
}

export function defaultDoorAtStart(def: BuildingDefinition): boolean {
  return buildingHash(def.id) > 0.35;
}

/**
 * Resolves the front-door anchor in local +X. This is the single source of
 * truth shared by BuildingFactory (visible door), the urbanism generator
 * (yard gates, approach paths) and the gameplay interaction points.
 */
export function resolveDoorLocalX(def: BuildingDefinition): number {
  const explicit = def.entrance?.doorLocalX;
  const atStart = defaultDoorAtStart(def);
  if (def.storefront) {
    const doorW = 1.08;
    const usable = def.width - 1.5;
    const minX = -usable / 2 + doorW / 2;
    const maxX = usable / 2 - doorW / 2;
    if (typeof explicit === 'number') {
      return Math.min(maxX, Math.max(minX, explicit));
    }
    return atStart ? minX : maxX;
  }
  if (typeof explicit === 'number') {
    const limit = Math.max(0, def.width / 2 - 0.75);
    return Math.min(limit, Math.max(-limit, explicit));
  }
  const margin = 1.25;
  const columns = Math.max(1, def.windows.columns);
  const spacing = (def.width - margin * 2) / columns;
  const bay = atStart ? 0 : columns - 1;
  return -def.width / 2 + margin + spacing * (bay + 0.5);
}

export function oppositeFacing(facing: Facing): Facing {
  switch (facing) {
    case 'north':
      return 'south';
    case 'south':
      return 'north';
    case 'east':
      return 'west';
    case 'west':
      return 'east';
  }
}

/** Outward unit normal (away from the facade) for a building facing. */
export function facingOutward(facing: Facing): Point2 {
  switch (facing) {
    case 'north':
      return { x: 0, z: -1 };
    case 'south':
      return { x: 0, z: 1 };
    case 'east':
      return { x: 1, z: 0 };
    case 'west':
      return { x: -1, z: 0 };
  }
}

/** Converts a local-space point of a building into world XZ. */
export function buildingLocalToWorld(def: BuildingDefinition, localX: number, localZ: number): Point2 {
  const yaw = facingToYaw(def.facing);
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  return {
    x: def.center.x + localX * cos + localZ * sin,
    z: def.center.z - localX * sin + localZ * cos,
  };
}

export interface BuildingExteriorEntrance {
  /** World position of the visible front door on the facade. */
  readonly door: Point2;
  /** Walkable interaction point in front of the door. */
  readonly approach: Point2;
  /**
   * Where the player is placed after exiting: just beyond the interaction
   * radius so the "enter" prompt does not immediately re-arm behind them.
   */
  readonly exitPoint: Point2;
  /** Facing yaw after exiting: the player faces the door/facade. */
  readonly exitYaw: number;
  readonly radius: number;
  readonly label: string;
  readonly interiorId: string | null;
}

/** Extra distance beyond the interaction radius used for the exit placement. */
const EXIT_CLEARANCE = 0.3;

/**
 * Derives door, interaction/approach point, exit placement and exit yaw from
 * the building definition. No gameplay code needs to duplicate door coordinates.
 */
export function resolveBuildingExterior(def: BuildingDefinition): BuildingExteriorEntrance {
  const doorLocalX = resolveDoorLocalX(def);
  const door = buildingLocalToWorld(def, doorLocalX, def.depth / 2);
  const outward = facingOutward(def.facing);
  const distance = def.entrance?.approachDistance ?? 1.9;
  const radius = def.entrance?.radius ?? 1.8;
  const approach = {
    x: door.x + outward.x * distance,
    z: door.z + outward.z * distance,
  };
  // Clear both the door approach distance and the interaction radius so the
  // enter prompt does not fire while the player is still outside the threshold.
  const exitOffset = distance + radius + EXIT_CLEARANCE;
  return {
    door,
    approach,
    exitPoint: {
      x: door.x + outward.x * exitOffset,
      z: door.z + outward.z * exitOffset,
    },
    exitYaw: facingToYaw(oppositeFacing(def.facing)),
    radius,
    label: def.entrance?.label ?? def.name,
    interiorId: def.entrance?.interiorId ?? null,
  };
}

/** Convenience lookup used by the world data and tests. */
export function findBuilding(
  buildings: readonly BuildingDefinition[],
  id: string,
): BuildingDefinition {
  const found = buildings.find((building) => building.id === id);
  if (!found) {
    throw new Error(`Edifício não encontrado: ${id}`);
  }
  return found;
}
