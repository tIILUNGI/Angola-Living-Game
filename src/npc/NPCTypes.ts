export type NPCBehaviorState = 'idle' | 'walking' | 'waiting' | 'observing' | 'wandering' | 'sitting' | 'talking' | 'queueing' | 'shopping';

export type NPCSocialKind = 'chat' | 'greet' | 'queue' | 'vendor';

export type NPCRole = 'resident' | 'vendor' | 'customer' | 'student' | 'worker' | 'elder' | 'visitor';
export type NPCAgeGroup = 'young' | 'adult' | 'elder';

export interface NPCPersonality {
  readonly sociability: number; // 0-1
  readonly movement: number;    // 0-1
  readonly talkativeness: number; // 0-1
  readonly sitsOften: number;   // 0-1
  readonly commerceInterest: number; // 0-1
  readonly preferredZones?: readonly string[];
}

export type DayPeriod = 'morning' | 'afternoon' | 'dusk' | 'night';

export interface NPCRoutine {
  readonly home: { readonly x: number; readonly z: number };
  readonly work?: { readonly x: number; readonly z: number; readonly label?: string };
  readonly leisure?: readonly { readonly x: number; readonly z: number; readonly label?: string }[];
  readonly preferredPeriods?: readonly DayPeriod[];
  readonly wanderByPeriod?: Partial<Record<DayPeriod, number>>;
}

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
  readonly accentColor?: number;
  readonly hairStyle?: 'short' | 'buzz' | 'afro' | 'cap';
  readonly accessory?: 'none' | 'bag' | 'cap' | 'apron';
}

export interface NPCDefinition {
  readonly id: string;
  readonly name: string;
  readonly spawn: NPCSpawnPoint;
  readonly appearance: NPCAppearance;
  readonly speedMps?: number;
  readonly role?: NPCRole;
  readonly ageGroup?: NPCAgeGroup;
  readonly personality?: NPCPersonality;
  readonly routine?: NPCRoutine;
}
