export interface NPCConfiguration {
  readonly maxActive: number;
  /** Full simulation distance from player (metres). */
  readonly activeRadius: number;
  /** Beyond this distance NPCs are paused/hidden. */
  readonly sleepRadius: number;
  /** Distance at which NPCs still get cheap updates (facing/idle timer tick). */
  readonly idleRadius: number;
  readonly walkSpeed: number;
  readonly turnSpeed: number;
  readonly arrivalDistance: number;
  readonly minIdleSeconds: number;
  readonly maxIdleSeconds: number;
  readonly minWaitSeconds: number;
  readonly maxWaitSeconds: number;
  readonly minObserveSeconds: number;
  readonly maxObserveSeconds: number;
  readonly wanderRadius: number;
  readonly maxPathSearchRadius: number;
  /** How often far NPC logic is ticked (seconds). */
  readonly farUpdateInterval: number;
}

export const DEFAULT_NPC_CONFIGURATION: NPCConfiguration = {
  maxActive: 10,
  activeRadius: 75,
  sleepRadius: 140,
  idleRadius: 45,
  walkSpeed: 1.15,
  turnSpeed: 6,
  arrivalDistance: 0.45,
  minIdleSeconds: 1.5,
  maxIdleSeconds: 4.5,
  minWaitSeconds: 0.8,
  maxWaitSeconds: 2.2,
  minObserveSeconds: 1.2,
  maxObserveSeconds: 3.8,
  wanderRadius: 10,
  maxPathSearchRadius: 18,
  farUpdateInterval: 0.35,
};
