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
  /** Soft separation radius between NPCs (metres). */
  readonly separationRadius: number;
}

export const DEFAULT_NPC_CONFIGURATION: NPCConfiguration = {
  maxActive: 12,
  activeRadius: 85,
  sleepRadius: 150,
  idleRadius: 55,
  walkSpeed: 1.1,
  turnSpeed: 5.5,
  arrivalDistance: 0.5,
  minIdleSeconds: 0.8,
  maxIdleSeconds: 2.8,
  minWaitSeconds: 0.6,
  maxWaitSeconds: 1.8,
  minObserveSeconds: 0.8,
  maxObserveSeconds: 2.6,
  wanderRadius: 12,
  maxPathSearchRadius: 24,
  farUpdateInterval: 0.25,
  separationRadius: 0.9,
};
