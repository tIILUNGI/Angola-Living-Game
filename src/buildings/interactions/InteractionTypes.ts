import type { BuildingAccessRule } from '../access/BuildingAccess';

export interface InteractionPoint {
  readonly id: string;
  readonly label: string;
  readonly x: number;
  readonly z: number;
  /** Radius where prompt becomes visible. */
  readonly radius: number;
  /** Where the player is placed after entering (interior local coords) or exit target (world coords). */
  readonly enterTarget: { readonly x: number; readonly y: number; readonly z: number; readonly yaw: number };
  /** Where the player returns when exiting the interior (world coords). */
  readonly exitTarget: { readonly x: number; readonly y: number; readonly z: number; readonly yaw: number };
  readonly access: BuildingAccessRule;
  /** Interior id to load when entering. */
  readonly interiorId: string;
}

export interface ActivePrompt {
  readonly pointId: string;
  readonly text: string;
  readonly allowed: boolean;
  readonly reason?: string;
}
