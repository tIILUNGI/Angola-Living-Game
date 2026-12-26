import {
  ACESFilmicToneMapping,
  AmbientLight,
  Color,
  DirectionalLight,
  Fog,
  GridHelper,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from 'three';
import type { GameConfiguration } from './GameConfiguration';

export class SceneManager {
  public readonly scene: Scene;
  public readonly camera: PerspectiveCamera;
  public readonly renderer: WebGLRenderer;

  private readonly ground: Mesh<PlaneGeometry, MeshStandardMaterial>;
  private readonly grid: GridHelper;
  private readonly ambientLight: AmbientLight;
  private readonly hemisphereLight: HemisphereLight;
  private readonly directionalLight: DirectionalLight;
  private readonly resizeHandler: () => void;

  public constructor(canvas: HTMLCanvasElement, config: GameConfiguration) {
    this.scene = new Scene();
    this.scene.background = new Color(config.backgroundColor);
    this.scene.fog = new Fog(config.fogColor, config.fogNear, config.fogFar);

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
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, config.maxPixelRatio));
    this.renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);

    this.ambientLight = new AmbientLight(0xfff4df, 0.45);

    this.hemisphereLight = new HemisphereLight(0xf6e7c8, 0x6e5b3a, 0.7);
    this.hemisphereLight.position.set(0, 20, 0);

    this.directionalLight = new DirectionalLight(0xfff1d6, 1.1);
    this.directionalLight.position.set(10, 18, 8);

    const groundGeometry = new PlaneGeometry(120, 120);
    const groundMaterial = new MeshStandardMaterial({
      color: 0x7a6a4a,
      roughness: 1,
      metalness: 0,
    });
    this.ground = new Mesh(groundGeometry, groundMaterial);
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.receiveShadow = true;
    this.ground.name = 'ground';

    this.grid = new GridHelper(120, 60, 0x8c7a56, 0x8c7a56);
    const gridMaterials = Array.isArray(this.grid.material)
      ? this.grid.material
      : [this.grid.material];
    for (const material of gridMaterials) {
      material.transparent = true;
      material.opacity = 0.18;
    }
    this.grid.position.y = 0.01;

    this.scene.add(this.ambientLight);
    this.scene.add(this.hemisphereLight);
    this.scene.add(this.directionalLight);
    this.scene.add(this.directionalLight.target);
    this.scene.add(this.ground);
    this.scene.add(this.grid);

    this.resizeHandler = () => {
      this.handleResize();
    };
    window.addEventListener('resize', this.resizeHandler);

    // Apply initial sizing in case layout settled after construction.
    this.handleResize();
  }

  public render(): void {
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
    window.removeEventListener('resize', this.resizeHandler);

    this.scene.remove(this.ground);
    this.scene.remove(this.grid);
    this.scene.remove(this.ambientLight);
    this.scene.remove(this.hemisphereLight);
    this.scene.remove(this.directionalLight);
    this.scene.remove(this.directionalLight.target);

    this.ground.geometry.dispose();
    this.ground.material.dispose();

    this.grid.geometry.dispose();
    const gridMaterials = Array.isArray(this.grid.material)
      ? this.grid.material
      : [this.grid.material];
    for (const material of gridMaterials) {
      material.dispose();
    }

    this.renderer.dispose();
  }

  private getAspect(canvas: HTMLCanvasElement): number {
    const width = canvas.clientWidth || window.innerWidth || 1;
    const height = canvas.clientHeight || window.innerHeight || 1;
    return width / height;
  }
}
