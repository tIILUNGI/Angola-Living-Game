import type { InteriorDefinition } from '../../buildings/interiors/InteriorTypes';
import type { InteractionPoint } from '../../buildings/interactions/InteractionTypes';
import { BUILDINGS } from '../../data/world/prenda';
import { findBuilding, resolveBuildingExterior } from '../../environment/buildings/BuildingEntrance';

const SUPERMARKET_BUILDING = findBuilding(BUILDINGS, 'supermercado-arreiou-prenda');
const SUPERMARKET_EXTERIOR = resolveBuildingExterior(SUPERMARKET_BUILDING);
const SUPERMARKET_INTERIOR_ID = SUPERMARKET_EXTERIOR.interiorId ?? 'interior-supermercado-arreiou';

export const SUPERMARKET_INTERIOR: InteriorDefinition = {
  id: SUPERMARKET_INTERIOR_ID,
  name: 'Supermercado Arreiou Prenda',
  kind: 'supermarket',
  // Spawn well inside the store; the exit trigger is beside the front door.
  entrySpawn: { x: 0, y: 0, z: 4.4, yaw: Math.PI },
  interactions: [
    { id: 'exit', kind: 'exit', prompt: 'E — Sair', x: 0, z: 6.5, radius: 1.0 },
    { id: 'shop-counter', kind: 'shop', prompt: 'E - Comprar no supermercado', x: 0, z: -1.5, radius: 1.4, message: 'Balcao do supermercado.' },
  ],
};

export function createSupermarketInteraction(): InteractionPoint {
  return {
    id: 'interaction-supermercado-arreiou',
    label: SUPERMARKET_EXTERIOR.label,
    x: SUPERMARKET_EXTERIOR.approach.x,
    z: SUPERMARKET_EXTERIOR.approach.z,
    radius: SUPERMARKET_EXTERIOR.radius,
    enterTarget: { ...SUPERMARKET_INTERIOR.entrySpawn },
    exitTarget: {
      x: SUPERMARKET_EXTERIOR.exitPoint.x,
      y: 0,
      z: SUPERMARKET_EXTERIOR.exitPoint.z,
      yaw: SUPERMARKET_EXTERIOR.exitYaw,
    },
    access: {
      id: 'supermercado-arreiou-prenda',
      kind: 'public',
      label: 'Supermercado Arreiou Prenda',
      interiorImplemented: true,
    },
    interiorId: SUPERMARKET_INTERIOR_ID,
  };
}

export function createPrivateHouseBlockedInteraction(): InteractionPoint {
  // Example private house door (not enterable) - demonstrates permission system.
  return {
    id: 'interaction-private-house-1',
    label: 'Entrar em casa',
    x: -100,
    z: 40,
    radius: 1.6,
    enterTarget: { x: 0, y: 0, z: 0, yaw: 0 },
    exitTarget: { x: -100, y: 0, z: 42, yaw: 0 },
    access: { id: 'private-house-1', kind: 'private', label: 'Casa privada', interiorImplemented: false },
    interiorId: 'none',
  };
}
