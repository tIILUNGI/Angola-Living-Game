export type NPCDensityProfile = 'low' | 'medium' | 'high';

export interface NPCConfiguration {
  readonly density: NPCDensityProfile;
  readonly maxActive: number;
  /** Full simulation distance from player (metres). */
  readonly activeRadius: number;
  /** Medium LOD distance (reduced animation/decision rate). */
  readonly midRadius: number;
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

export const NPC_DENSITY_PRESETS: Record<NPCDensityProfile, Pick<NPCConfiguration, 'density' | 'maxActive' | 'activeRadius' | 'midRadius' | 'sleepRadius' | 'idleRadius' | 'farUpdateInterval'>> = {
  low: { density: 'low', maxActive: 12, activeRadius: 55, midRadius: 90, sleepRadius: 145, idleRadius: 50, farUpdateInterval: 0.35 },
  medium: { density: 'medium', maxActive: 20, activeRadius: 60, midRadius: 100, sleepRadius: 160, idleRadius: 60, farUpdateInterval: 0.3 },
  high: { density: 'high', maxActive: 28, activeRadius: 65, midRadius: 110, sleepRadius: 175, idleRadius: 70, farUpdateInterval: 0.25 },
};

export function resolveNPCConfiguration(profile: NPCDensityProfile = 'medium', overrides: Partial<NPCConfiguration> = {}): NPCConfiguration {
  const preset = NPC_DENSITY_PRESETS[profile];
  return {
    ...preset,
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
    separationRadius: 0.9,
    ...overrides,
    density: profile,
  };
}

export const DEFAULT_NPC_CONFIGURATION: NPCConfiguration = resolveNPCConfiguration('medium');
