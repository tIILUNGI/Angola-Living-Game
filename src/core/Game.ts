import { FpsMonitor } from '../interface/FpsMonitor';
import { checkWebGLSupport } from '../utils/WebGL';
import { DEFAULT_GAME_CONFIGURATION, type GameConfiguration } from './GameConfiguration';
import { GameLoop } from './GameLoop';
import { SceneManager } from './SceneManager';

export class Game {
  private readonly config: GameConfiguration;
  private readonly sceneManager: SceneManager;
  private readonly loop: GameLoop;
  private readonly fpsMonitor: FpsMonitor | null;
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
    this.fpsMonitor = config.showFpsMonitor ? new FpsMonitor(overlayRoot) : null;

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
    this.sceneManager.dispose();
  }

  public isRunning(): boolean {
    return this.loop.isRunning();
  }

  public getVersion(): string {
    return this.config.version;
  }

  private update(deltaSeconds: number): void {
    this.fpsMonitor?.update(deltaSeconds);
    // Stage 1 foundation: no gameplay systems yet.
  }

  private render(): void {
    this.sceneManager.render();
  }
}
