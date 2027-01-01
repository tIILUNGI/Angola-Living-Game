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
  readonly curiosity?: number; // 0-1
  readonly energy?: number; // 0-1
  readonly patience?: number; // 0-1
  readonly individualActivityInterest?: number; // 0-1
  readonly prefersBusyPlaces?: number; // 0-1
  readonly restFrequency?: number; // 0-1
  readonly environmentAttention?: number; // 0-1
  readonly preferredZones?: readonly string[];
}

export interface ResolvedNPCPersonality {
  readonly sociability: number;
  readonly movement: number;
  readonly talkativeness: number;
  readonly sitsOften: number;
  readonly commerceInterest: number;
  readonly curiosity: number;
  readonly energy: number;
  readonly patience: number;
  readonly individualActivityInterest: number;
  readonly prefersBusyPlaces: number;
  readonly restFrequency: number;
  readonly environmentAttention: number;
  readonly preferredZones: readonly string[];
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function resolvePersonality(p?: NPCPersonality, role?: NPCRole): ResolvedNPCPersonality {
  const roleDefaults: Record<NPCRole, ResolvedNPCPersonality> = {
    vendor: { sociability: 0.7, movement: 0.35, talkativeness: 0.7, sitsOften: 0.2, commerceInterest: 0.9, curiosity: 0.45, energy: 0.6, patience: 0.75, individualActivityInterest: 0.25, prefersBusyPlaces: 0.9, restFrequency: 0.25, environmentAttention: 0.7, preferredZones: [] },
    customer: { sociability: 0.55, movement: 0.65, talkativeness: 0.5, sitsOften: 0.25, commerceInterest: 0.85, curiosity: 0.55, energy: 0.65, patience: 0.55, individualActivityInterest: 0.35, prefersBusyPlaces: 0.7, restFrequency: 0.2, environmentAttention: 0.55, preferredZones: [] },
    worker: { sociability: 0.45, movement: 0.7, talkativeness: 0.4, sitsOften: 0.2, commerceInterest: 0.35, curiosity: 0.4, energy: 0.75, patience: 0.6, individualActivityInterest: 0.3, prefersBusyPlaces: 0.55, restFrequency: 0.2, environmentAttention: 0.5, preferredZones: [] },
    student: { sociability: 0.7, movement: 0.75, talkativeness: 0.7, sitsOften: 0.2, commerceInterest: 0.35, curiosity: 0.75, energy: 0.85, patience: 0.4, individualActivityInterest: 0.45, prefersBusyPlaces: 0.75, restFrequency: 0.15, environmentAttention: 0.7, preferredZones: [] },
    elder: { sociability: 0.6, movement: 0.35, talkativeness: 0.55, sitsOften: 0.75, commerceInterest: 0.3, curiosity: 0.45, energy: 0.35, patience: 0.85, individualActivityInterest: 0.55, prefersBusyPlaces: 0.45, restFrequency: 0.75, environmentAttention: 0.6, preferredZones: [] },
    visitor: { sociability: 0.5, movement: 0.7, talkativeness: 0.45, sitsOften: 0.2, commerceInterest: 0.45, curiosity: 0.8, energy: 0.7, patience: 0.5, individualActivityInterest: 0.4, prefersBusyPlaces: 0.7, restFrequency: 0.2, environmentAttention: 0.8, preferredZones: [] },
    resident: { sociability: 0.55, movement: 0.6, talkativeness: 0.5, sitsOften: 0.35, commerceInterest: 0.4, curiosity: 0.5, energy: 0.6, patience: 0.65, individualActivityInterest: 0.45, prefersBusyPlaces: 0.55, restFrequency: 0.35, environmentAttention: 0.55, preferredZones: [] },
  };
  const base = roleDefaults[role ?? 'resident'];
  return {
    sociability: clamp01(p?.sociability ?? base.sociability),
    movement: clamp01(p?.movement ?? base.movement),
    talkativeness: clamp01(p?.talkativeness ?? base.talkativeness),
    sitsOften: clamp01(p?.sitsOften ?? base.sitsOften),
    commerceInterest: clamp01(p?.commerceInterest ?? base.commerceInterest),
    curiosity: clamp01(p?.curiosity ?? base.curiosity),
    energy: clamp01(p?.energy ?? base.energy),
    patience: clamp01(p?.patience ?? base.patience),
    individualActivityInterest: clamp01(p?.individualActivityInterest ?? base.individualActivityInterest),
    prefersBusyPlaces: clamp01(p?.prefersBusyPlaces ?? base.prefersBusyPlaces),
    restFrequency: clamp01(p?.restFrequency ?? base.restFrequency),
    environmentAttention: clamp01(p?.environmentAttention ?? base.environmentAttention),
    preferredZones: p?.preferredZones ?? base.preferredZones ?? [],
  };
}

export type NPCMood = 'neutral' | 'interested' | 'attentive' | 'conversing' | 'curious' | 'resting' | 'surprised';

export type NPCActivityKind = 'phone' | 'reading' | 'resting' | 'observing' | 'eating_drinking' | 'working';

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

export type NPCHairStyle =
  | 'short'
  | 'buzz'
  | 'afro'
  | 'cap'
  | 'braids'
  | 'locs'
  | 'bun'
  | 'wrap'
  | 'bald';

export type NPCOutfit = 'tee' | 'blouse' | 'hoodie' | 'jacket' | 'dress' | 'workwear';
export type NPCSleeves = 'short' | 'long' | 'none';
export type NPCBottoms = 'pants' | 'jeans' | 'shorts' | 'skirt' | 'capulana';
export type NPCSilhouette = 'feminine' | 'masculine' | 'neutral';
export type NPCPattern = 'solid' | 'stripe' | 'capulana';
export type NPCFacialHair = 'none' | 'goatee' | 'mustache' | 'full';
export type NPCAccessory = 'bag' | 'cap' | 'apron' | 'glasses' | 'headwrap' | 'scarf' | 'earrings' | 'necklace' | 'watch' | 'bangles';
export type NPCAgeGroupStyle = 'young' | 'adult' | 'elder';

/**
 * Stage 5.2 appearance descriptor. Existing fields stay untouched so older
 * definitions/tests keep working; the new optional fields drive the richer
 * NPC avatar builder (silhouette, garments, hair, print textiles, accessories).
 */
export interface NPCAppearance {
  readonly skinColor: number;
  readonly shirtColor: number;
  readonly pantsColor: number;
  readonly shoesColor: number;
  readonly hairColor: number;
  readonly accentColor?: number;
  readonly hairStyle?: NPCHairStyle;
  /** Legacy single accessory (kept for compatibility). */
  readonly accessory?: 'none' | NPCAccessory;
  /** Additional accessories; merged with `accessory` and `glasses`. */
  readonly accessories?: readonly NPCAccessory[];
  readonly glasses?: boolean;
  readonly outfit?: NPCOutfit;
  readonly sleeves?: NPCSleeves;
  readonly bottoms?: NPCBottoms;
  readonly silhouette?: NPCSilhouette;
  readonly pattern?: NPCPattern;
  readonly facialHair?: NPCFacialHair;
  readonly ageGroup?: NPCAgeGroupStyle;
  readonly heightScale?: number;
  readonly bulkScale?: number;
  readonly build?: 'slim' | 'regular' | 'stocky' | 'curvy';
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
