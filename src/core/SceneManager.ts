import {
  ACESFilmicToneMapping,
  PerspectiveCamera,
  Scene,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from 'three';
import { LightingSystem } from '../environment/lighting/LightingSystem';
import { getQualitySettings, type GraphicsQuality, type QualityLevel } from '../world/WorldConfiguration';
import type { GameConfiguration } from './GameConfiguration';

/**
 * Owns the renderer, camera, scene and lighting system. World geometry is
 * added by Game; this class only handles rendering and graphics quality.
 */
export class SceneManager {
  public readonly scene: Scene;
  public readonly camera: PerspectiveCamera;
  public readonly renderer: WebGLRenderer;
  public readonly lighting: LightingSystem;

  private readonly resizeHandler: () => void;
  private currentQuality: GraphicsQuality;
  private disposed = false;

  public constructor(canvas: HTMLCanvasElement, config: GameConfiguration) {
    this.scene = new Scene();

    const aspect = this.getAspect(canvas);
    this.camera = new PerspectiveCamera(
      config.cameraFov,
      aspect,
      config.cameraNear,
      config.cameraFar,
    );
    this.camera.position.set(0, 5, 10);
    this.camera.lookAt(new Vector3(0, 0, 0));

    this.renderer = new WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, config.maxPixelRatio));
    this.renderer.setSize(canvas.clientWidth || window.innerWidth, canvas.clientHeight || window.innerHeight, false);
    // Static world: refresh shadow map on a throttle instead of every frame.
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;

    this.lighting = new LightingSystem(this.scene, this.renderer, config.lighting);
    this.currentQuality = getQualitySettings(config.quality);
    this.lighting.applyQuality(this.currentQuality);

    this.resizeHandler = () => {
      this.handleResize();
    };
    window.addEventListener('resize', this.resizeHandler);

    // Apply initial sizing in case layout settled after construction.
    this.handleResize();
  }

  public get quality(): GraphicsQuality {
    return this.currentQuality;
  }

  /** Switches pixel ratio, shadows, anisotropy-related settings and fog live. */
  public applyQuality(level: QualityLevel): GraphicsQuality {
    const quality = getQualitySettings(level);
    this.currentQuality = quality;
    const deviceRatio = typeof window !== 'undefined' && window.devicePixelRatio > 0 ? window.devicePixelRatio : 1;
    this.renderer.setPixelRatio(Math.min(deviceRatio, quality.pixelRatio));
    this.lighting.applyQuality(quality);
    this.renderer.shadowMap.needsUpdate = true;
    this.handleResize();
    return quality;
  }

  public requestShadowRefresh(): void {
    this.renderer.shadowMap.needsUpdate = true;
  }

  public render(_deltaSeconds = 0): void {
    if (this.disposed) return;
    this.renderer.render(this.scene, this.camera);
  }

  public handleResize(): void {
    const canvas = this.renderer.domElement;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;

    if (width === 0 || height === 0) {
      return;
    }

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  public dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    window.removeEventListener('resize', this.resizeHandler);
    this.lighting.dispose();
    this.renderer.dispose();
  }

  private getAspect(canvas: HTMLCanvasElement): number {
    const width = canvas.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : 0) || 1;
    const height = canvas.clientHeight || (typeof window !== 'undefined' ? window.innerHeight : 0) || 1;
    return width / height;
  }
}
