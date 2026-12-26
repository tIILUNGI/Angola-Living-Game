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
}

export const DEFAULT_GAME_CONFIGURATION: GameConfiguration = {
  name: 'ANGOLA LIFE',
  version: '0.1.0',
  canvasId: 'game-canvas',
  fixedTimeStep: 1 / 60,
  maxDeltaSeconds: 0.1,
  maxPixelRatio: 2,
  backgroundColor: 0xc9b48a,
  fogColor: 0xc9b48a,
  fogNear: 20,
  fogFar: 120,
  cameraFov: 60,
  cameraNear: 0.1,
  cameraFar: 300,
  showFpsMonitor: import.meta.env.DEV,
};
