import type { InteriorDefinition } from '../../buildings/interiors/InteriorTypes';
import type { InteractionPoint } from '../../buildings/interactions/InteractionTypes';
import { BUILDINGS } from '../../data/world/prenda';
import { findBuilding, resolveBuildingExterior } from '../../environment/buildings/BuildingEntrance';

export interface PlayerProperty {
  readonly id: string;
  readonly name: string;
  /** World position of the property's door (exterior). */
  readonly door: { readonly x: number; readonly z: number; readonly yaw: number };
  /** Walkable point in front of the door used for interaction/exit. */
  readonly approach: { readonly x: number; readonly z: number };
  /** Interior definition id. */
  readonly interiorId: string;
}

// Procedural-fill placement inside the current Prenda slice. The exterior
// building (`minha-casa`) is the single source of truth for door, approach
// point and exit orientation.
const HOME_BUILDING = findBuilding(BUILDINGS, 'minha-casa');
const HOME_EXTERIOR = resolveBuildingExterior(HOME_BUILDING);
const HOME_INTERIOR_ID = HOME_EXTERIOR.interiorId ?? 'interior-player-home';

export const PLAYER_HOME: PlayerProperty = {
  id: 'player-home',
  name: HOME_BUILDING.name,
  door: { x: HOME_EXTERIOR.door.x, z: HOME_EXTERIOR.door.z, yaw: Math.PI / 2 },
  approach: { x: HOME_EXTERIOR.approach.x, z: HOME_EXTERIOR.approach.z },
  interiorId: HOME_INTERIOR_ID,
};

export const PLAYER_HOME_INTERIOR: InteriorDefinition = {
  id: HOME_INTERIOR_ID,
  name: 'Minha Casa',
  kind: 'player-house',
  // Spawn far enough from the exit trigger to avoid an immediate exit prompt.
  entrySpawn: { x: 0, y: 0, z: 2.9, yaw: Math.PI },
  interactions: [
    { id: 'exit', kind: 'exit', prompt: 'E — Sair', x: 0, z: 4.55, radius: 1.0 },
    { id: 'wardrobe', kind: 'wardrobe', prompt: 'E — Abrir guarda-roupa', x: 1.6, z: -3.0, radius: 1.05 },
    {
      // Resting advances the day/night lighting hook (morning → afternoon → dusk → night).
      id: 'bed',
      kind: 'rest',
      prompt: 'E — Descansar',
      x: 3.6,
      z: -2.05,
      radius: 1.05,
      durationMs: 2200,
    },
  ],
};

export function createPlayerHomeInteraction(): InteractionPoint {
  return {
    id: 'interaction-player-home-door',
    label: HOME_EXTERIOR.label,
    x: HOME_EXTERIOR.approach.x,
    z: HOME_EXTERIOR.approach.z,
    radius: HOME_EXTERIOR.radius,
    enterTarget: { ...PLAYER_HOME_INTERIOR.entrySpawn },
    exitTarget: {
      x: HOME_EXTERIOR.exitPoint.x,
      y: 0,
      z: HOME_EXTERIOR.exitPoint.z,
      yaw: HOME_EXTERIOR.exitYaw,
    },
    access: { id: 'player-home', kind: 'player-home', label: 'Minha Casa', interiorImplemented: true },
    interiorId: HOME_INTERIOR_ID,
  };
}
