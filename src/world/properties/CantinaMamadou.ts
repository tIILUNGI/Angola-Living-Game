import type { InteriorDefinition } from '../../buildings/interiors/InteriorTypes';
import type { InteractionPoint } from '../../buildings/interactions/InteractionTypes';

export interface CantinaDefinition {
  readonly buildingId: string;
  readonly interiorId: string;
  readonly name: string;
}

export const CANTINA_MAMADU: CantinaDefinition = {
  buildingId: 'cantina-mamadu',
  interiorId: 'interior-cantina-mamadu',
  name: 'Cantina Mamadu',
};

export const CANTINA_INTERIOR: InteriorDefinition = {
  id: CANTINA_MAMADU.interiorId,
  name: 'Cantina Mamadu',
  kind: 'cantina',
  entrySpawn: { x: 0, y: 0, z: 2.2, yaw: Math.PI },
  interactions: [
    { id: 'cantina-exit', kind: 'exit', prompt: 'E - Sair', x: 0, z: 3.65, radius: 1.0 },
    { id: 'cantina-counter', kind: 'shop', prompt: 'E - Comprar na cantina', x: 0, z: 0.15, radius: 1.2, message: 'Balçao da Cantina Mamadu. (Comercio local em preparacao)' },
  ],
};

export function createCantinaInteraction(): InteractionPoint {
  // Matches building entrance (north-facing, center -10,114, w9 d7, doorLocalX 0, approach 1.6, radius 1.9)
  const door = { x: -10, z: 110.5 };
  const exitPoint = { x: -10, z: 106.7 }; // door.z - (1.6 + 1.9 + 0.3)
  return {
    id: `interact-${CANTINA_MAMADU.buildingId}`,
    label: 'Entrar na Cantina Mamadu',
    x: door.x,
    z: door.z,
    radius: 1.9,
    enterTarget: { x: CANTINA_INTERIOR.entrySpawn.x, y: CANTINA_INTERIOR.entrySpawn.y, z: CANTINA_INTERIOR.entrySpawn.z, yaw: CANTINA_INTERIOR.entrySpawn.yaw },
    exitTarget: { x: exitPoint.x, y: 0, z: exitPoint.z, yaw: 0 },
    access: { id: CANTINA_MAMADU.buildingId, kind: 'public', label: 'Cantina Mamadu', interiorImplemented: true },
    interiorId: CANTINA_MAMADU.interiorId,
  };
}
