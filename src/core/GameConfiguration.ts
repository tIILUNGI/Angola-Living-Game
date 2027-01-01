import {
  DEFAULT_LIGHTING_CONFIGURATION,
  type LightingConfiguration,
} from '../environment/lighting/LightingSystem';
import {
  DEFAULT_PLAYER_CONFIGURATION,
  type PlayerConfiguration,
} from '../player/PlayerConfiguration';
import {
  DEFAULT_CAMERA_CONFIGURATION,
  type ThirdPersonCameraConfiguration,
} from '../world/CameraConfiguration';
import {
  DEFAULT_QUALITY_LEVEL,
  DISTRICT_HALF_EXTENT,
  PLAZA_HEIGHT,
  SIDEWALK_HEIGHT,
  type QualityLevel,
} from '../world/WorldConfiguration';

export interface WorldConfiguration {
  /** Ground plane height (metres). */
  readonly groundY: number;
  /** Half-size of the square playable area (metres). */
  readonly halfExtent: number;
  /** Height of raised sidewalks, plazas and curbs (metres). */
  readonly sidewalkHeight: number;
  /** Height of the raised public plaza slab (metres). */
  readonly plazaHeight: number;
}

export interface GameConfiguration {
  readonly name: string;
  readonly version: string;
  readonly canvasId: string;
  readonly fixedTimeStep: number;
  readonly maxDeltaSeconds: number;
  readonly maxPixelRatio: number;
  readonly backgroundColor: number;
  readonly fogColor: number;
  readonly fogNear: number;
  readonly fogFar: number;
  readonly cameraFov: number;
  readonly cameraNear: number;
  readonly cameraFar: number;
  readonly showFpsMonitor: boolean;
  readonly showControlsHint: boolean;
  /** Graphics preset active at start-up (`?quality=` or keys 1/2/3). */
  readonly quality: QualityLevel;
  readonly lighting: LightingConfiguration;
  readonly world: WorldConfiguration;
  readonly player: PlayerConfiguration;
  readonly camera: ThirdPersonCameraConfiguration;
}

const LIGHTING = DEFAULT_LIGHTING_CONFIGURATION;

export const DEFAULT_GAME_CONFIGURATION: GameConfiguration = {
  name: 'ANGOLA LIFE',
  version: '0.3.3',
  canvasId: 'game-canvas',
  fixedTimeStep: 1 / 60,
  maxDeltaSeconds: 0.1,
  maxPixelRatio: 2,
  backgroundColor: LIGHTING.skyHorizon,
  fogColor: LIGHTING.fogColor,
  fogNear: LIGHTING.fogNear,
  fogFar: LIGHTING.fogFar,
  cameraFov: 60,
  cameraNear: 0.1,
  cameraFar: 900,
  showFpsMonitor: import.meta.env.DEV,
  showControlsHint: true,
  quality: DEFAULT_QUALITY_LEVEL,
  lighting: LIGHTING,
  world: {
    groundY: 0,
    halfExtent: DISTRICT_HALF_EXTENT,
    sidewalkHeight: SIDEWALK_HEIGHT,
    plazaHeight: PLAZA_HEIGHT,
  },
  player: DEFAULT_PLAYER_CONFIGURATION,
  camera: DEFAULT_CAMERA_CONFIGURATION,
};
