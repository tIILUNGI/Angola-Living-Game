import type { InteractionPoint } from '../../buildings/interactions/InteractionTypes';

export const LOTE11_ROOFTOP_INTERACTION_ID = 'interact-lote-11-rooftop';
export const LOTE11_ROOFTOP_ID = 'rooftop-lote-11';

export interface RooftopAccessPoint {
  readonly id: string;
  readonly labelUp: string;
  readonly labelDown: string;
  readonly ground: { readonly x: number; readonly z: number; readonly yaw: number }; // where player stands after descending
  readonly roof: { readonly x: number; readonly y: number; readonly z: number; readonly yaw: number }; // on roof
  readonly radius: number;
  readonly stairX: number;
  readonly stairZ: number;
}

export const LOTE11_ROOFTOP: RooftopAccessPoint = {
  id: LOTE11_ROOFTOP_ID,
  labelUp: 'Subir ao terraço (Lote 11)',
  labelDown: 'Descer',
  // Landing spot after descending: 1.8 m west of the stair-foot anchor (beyond
  // the 1.5 m interaction radius, so the climb prompt does not re-arm at once),
  // on the open strip just north of the Lote 11 plot wall, facing the stairs (+X).
  ground: { x: 143.2, z: -63.2, yaw: -Math.PI / 2 },
  // on rooftop deck (real world position)
  roof: { x: 152.5, y: 16.12, z: -36, yaw: -Math.PI / 2 },
  radius: 1.5,
  // Interaction anchor: at the foot of the stairs, just west of the staircase mesh
  // (mesh centre x=147.5, z=-63.2; see WORLD_DATA.staircases).
  stairX: 145.0,
  stairZ: -63.2,
};

export function createLote11RooftopInteraction(): InteractionPoint {
  return {
    id: LOTE11_ROOFTOP_INTERACTION_ID,
    label: LOTE11_ROOFTOP.labelUp,
    x: LOTE11_ROOFTOP.stairX,
    z: LOTE11_ROOFTOP.stairZ,
    radius: LOTE11_ROOFTOP.radius,
    // enterTarget/exitTarget kept for type compatibility; actual rooftop handled specially in Game.
    enterTarget: { x: LOTE11_ROOFTOP.roof.x, y: LOTE11_ROOFTOP.roof.y, z: LOTE11_ROOFTOP.roof.z, yaw: LOTE11_ROOFTOP.roof.yaw },
    exitTarget: { x: LOTE11_ROOFTOP.ground.x, y: 0, z: LOTE11_ROOFTOP.ground.z, yaw: LOTE11_ROOFTOP.ground.yaw },
    access: { id: 'lote-11-predio-cooperantes', kind: 'public', label: 'Terraço Lote 11', interiorImplemented: true },
    interiorId: 'rooftop-world-lote-11',
  };
}
