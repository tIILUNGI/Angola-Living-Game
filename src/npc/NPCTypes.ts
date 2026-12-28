export type NPCBehaviorState = 'idle' | 'walking' | 'waiting' | 'observing' | 'wandering' | 'sitting';

export interface NPCVec3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface NPCSpawnPoint {
  readonly id: string;
  readonly name: string;
  readonly x: number;
  readonly z: number;
  readonly facingYaw?: number;
  /** Optional local wander radius in metres. */
  readonly wanderRadius?: number;
  /** If true, NPC may sit when a free bench seat is nearby (resolved at runtime). */
  readonly canSit?: boolean;
}

export interface NPCAppearance {
  readonly skinColor: number;
  readonly shirtColor: number;
  readonly pantsColor: number;
  readonly shoesColor: number;
  readonly hairColor: number;
}

export interface NPCDefinition {
  readonly id: string;
  readonly name: string;
  readonly spawn: NPCSpawnPoint;
  readonly appearance: NPCAppearance;
  readonly speedMps?: number;
}
