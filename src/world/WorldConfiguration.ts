/** World constants and selectable graphics quality presets. */

export const DISTRICT_SIZE = 480;
export const DISTRICT_HALF_EXTENT = 240;
export const SIDEWALK_HEIGHT = 0.14;
export const PLAZA_HEIGHT = 0.14;

export type QualityLevel = 'low' | 'medium' | 'high';
export type ShadowQuality = 'basic' | 'pcf' | 'soft';

export interface GraphicsQuality {
  readonly level: QualityLevel;
  readonly label: string;
  /** Pixel ratio cap (effective ratio = min(devicePixelRatio, pixelRatio)). */
  readonly pixelRatio: number;
  readonly shadows: boolean;
  readonly shadowMapSize: number;
  readonly shadowType: ShadowQuality;
  readonly anisotropy: number;
  /** Fraction of optional foliage clusters that are visible. */
  readonly foliageDetail: number;
  readonly fog: boolean;
  /** NPCs farther than this from the player are deactivated (meters). */
  readonly npcActiveRadius: number;
  /** Hard cap for active NPCs near the player. */
  readonly npcMaxActive: number;
  /** How often (seconds) far NPCs receive full updates (near NPCs: every frame). */
  readonly npcFarUpdateInterval: number;
  /** Scales night point-light distance (0 disables non-essential lights). */
  readonly nightLightDistanceScale: number;
  /** Max dynamic night lights enabled (closest to player). */
  readonly maxNightLights: number;
}

export const QUALITY_PRESETS: Readonly<Record<QualityLevel, GraphicsQuality>> = {
  low: {
    level: 'low',
    label: 'Baixa',
    pixelRatio: 1,
    shadows: false,
    shadowMapSize: 512,
    shadowType: 'basic',
    anisotropy: 1,
    foliageDetail: 0.55,
    fog: true,
    npcActiveRadius: 28,
    npcMaxActive: 8,
    npcFarUpdateInterval: 0.35,
    nightLightDistanceScale: 0.7,
    maxNightLights: 6,
  },
  medium: {
    level: 'medium',
    label: 'Média',
    pixelRatio: 1,
    shadows: true,
    shadowMapSize: 1024,
    shadowType: 'pcf',
    anisotropy: 1,
    foliageDetail: 0.8,
    fog: true,
    npcActiveRadius: 40,
    npcMaxActive: 12,
    npcFarUpdateInterval: 0.2,
    nightLightDistanceScale: 1,
    maxNightLights: 12,
  },
  high: {
    level: 'high',
    label: 'Alta',
    pixelRatio: 1.5,
    shadows: true,
    shadowMapSize: 2048,
    shadowType: 'soft',
    anisotropy: 4,
    foliageDetail: 1,
    fog: true,
    npcActiveRadius: 55,
    npcMaxActive: 18,
    npcFarUpdateInterval: 0.1,
    nightLightDistanceScale: 1,
    maxNightLights: 12,
  },
};

export const DEFAULT_QUALITY_LEVEL: QualityLevel = 'low';

export function isQualityLevel(value: string | null | undefined): value is QualityLevel {
  return value === 'low' || value === 'medium' || value === 'high';
}

/** Parses a URL query value such as `?quality=low`. Returns null when invalid. */
export function parseQualityLevel(value: string | null | undefined): QualityLevel | null {
  if (value === null || value === undefined) {
    return null;
  }
  const normalized = value.trim().toLowerCase();
  return isQualityLevel(normalized) ? normalized : null;
}

export function getQualitySettings(level: QualityLevel): GraphicsQuality {
  return QUALITY_PRESETS[level];
}

/** Keyboard digits 1/2/3 map to low/medium/high. */
export function qualityFromDigit(code: string): QualityLevel | null {
  if (code === 'Digit1') return 'low';
  if (code === 'Digit2') return 'medium';
  if (code === 'Digit3') return 'high';
  return null;
}

export function qualityLabel(level: QualityLevel): string {
  return QUALITY_PRESETS[level].label;
}

export interface WorldBuildConfiguration {
  readonly halfExtent: number;
  readonly groundY: number;
  readonly sidewalkHeight: number;
  readonly plazaHeight: number;
}

export const DEFAULT_WORLD_BUILD_CONFIGURATION: WorldBuildConfiguration = {
  halfExtent: DISTRICT_HALF_EXTENT,
  groundY: 0,
  sidewalkHeight: SIDEWALK_HEIGHT,
  plazaHeight: PLAZA_HEIGHT,
};
