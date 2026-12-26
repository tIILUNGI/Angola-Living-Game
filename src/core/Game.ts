import { ControlsHint } from '../interface/ControlsHint';
import { FpsMonitor } from '../interface/FpsMonitor';
import { FlatGroundWorld } from '../physics/FlatGroundWorld';
import { Player } from '../player/Player';
import { PlayerController, type PlayerDebugState } from '../player/PlayerController';
import { PlayerInput } from '../player/PlayerInput';
import { checkWebGLSupport } from '../utils/WebGL';
import { CameraController } from '../world/CameraController';
import { DEFAULT_GAME_CONFIGURATION, type GameConfiguration } from './GameConfiguration';
import { GameLoop } from './GameLoop';
import { SceneManager } from './SceneManager';

export interface GameDebugState {
  readonly version: string;
  readonly player: PlayerDebugState;
  readonly camera: {
    readonly yaw: number;
    readonly pitch: number;
    readonly position: { x: number; y: number; z: number };
  };
  readonly fps: number | null;
}

export class Game {
  private readonly config: GameConfiguration;
  private readonly sceneManager: SceneManager;
  private readonly loop: GameLoop;
  private readonly fpsMonitor: FpsMonitor | null;
  private readonly controlsHint: ControlsHint | null;
  private readonly player: PlayerController;
  private readonly cameraController: CameraController;
  private disposed = false;

  public constructor(
    canvas: HTMLCanvasElement,
    overlayRoot: HTMLElement,
    config: GameConfiguration = DEFAULT_GAME_CONFIGURATION,
  ) {
    this.config = config;

    const webgl = checkWebGLSupport();
    if (!webgl.supported) {
      throw new Error(webgl.reason ?? 'WebGL não é suportado neste ambiente.');
    }

    this.sceneManager = new SceneManager(canvas, config);

    const world = new FlatGroundWorld(config.world.groundY, config.world.halfExtent);
    const input = new PlayerInput();
    const playerView = new Player();
    this.player = new PlayerController(config.player, world, input, playerView);
    this.sceneManager.scene.add(playerView.object3D);

    this.cameraController = new CameraController(
      this.sceneManager.camera,
      canvas,
      config.camera,
    );

    this.fpsMonitor = config.showFpsMonitor ? new FpsMonitor(overlayRoot) : null;
    this.controlsHint = config.showControlsHint ? new ControlsHint(overlayRoot) : null;

    this.loop = new GameLoop((deltaSeconds) => {
      this.update(deltaSeconds);
      this.render();
    }, config.maxDeltaSeconds);
  }

  public start(): void {
    if (this.disposed) {
      throw new Error('Não é possível iniciar um jogo que já foi destruído.');
    }
    this.loop.start();
  }

  public stop(): void {
    this.loop.stop();
  }

  public dispose(): void {
    if (this.disposed) {
      return;
    }

    this.disposed = true;
    this.loop.stop();
    this.fpsMonitor?.dispose();
    this.controlsHint?.dispose();
    this.player.dispose();
    this.cameraController.dispose();
    this.sceneManager.dispose();
  }

  public isRunning(): boolean {
    return this.loop.isRunning();
  }

  public getVersion(): string {
    return this.config.version;
  }

  /** Read-only snapshot used by the dev-only debug handle and tests. */
  public getDebugState(): GameDebugState {
    const camPos = this.sceneManager.camera.position;
    return {
      version: this.config.version,
      player: this.player.getDebugState(),
      camera: {
        yaw: this.cameraController.yaw,
        pitch: this.cameraController.pitch,
        position: { x: camPos.x, y: camPos.y, z: camPos.z },
      },
      fps: this.fpsMonitor?.currentFps ?? null,
    };
  }

  private update(deltaSeconds: number): void {
    this.player.update(deltaSeconds, this.cameraController.yaw);
    this.cameraController.update(deltaSeconds, this.player.movement.position);
    this.fpsMonitor?.update(deltaSeconds);
  }

  private render(): void {
    this.sceneManager.render();
  }
}
