import {
  AmbientLight,
  BackSide,
  BasicShadowMap,
  Color,
  DirectionalLight,
  Fog,
  HemisphereLight,
  Mesh,
  PCFShadowMap,
  PCFSoftShadowMap,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
} from 'three';
import type { Material, Object3D, Scene, WebGLRenderer } from 'three';
import type { GraphicsQuality, ShadowQuality } from '../../world/WorldConfiguration';

export interface LightingConfiguration {
  /** Unit vector pointing from the scene toward the sun (computed from angles). */
  readonly sunAzimuth: number;
  readonly sunElevation: number;
  readonly sunColor: number;
  readonly sunIntensity: number;
  readonly sunDistance: number;
  readonly skyZenith: number;
  readonly skyHorizon: number;
  readonly skyGround: number;
  readonly ambientColor: number;
  readonly ambientIntensity: number;
  readonly hemisphereSky: number;
  readonly hemisphereGround: number;
  readonly hemisphereIntensity: number;
  readonly fogColor: number;
  readonly fogNear: number;
  readonly fogFar: number;
  readonly shadowExtent: number;
  readonly shadowBias: number;
  readonly shadowNormalBias: number;
}

/** Early-afternoon dry-season light: high sun to the south-east, hazy horizon. */
export const DEFAULT_LIGHTING_CONFIGURATION: LightingConfiguration = {
  sunAzimuth: 0.86,
  sunElevation: 0.9,
  sunColor: 0xfff0d2,
  sunIntensity: 2.55,
  sunDistance: 95,
  skyZenith: 0x2c7cd0,
  skyHorizon: 0xe4dac6,
  skyGround: 0xb8a17c,
  ambientColor: 0xffe9c9,
  ambientIntensity: 0.34,
  hemisphereSky: 0xd6e6ff,
  hemisphereGround: 0x9a7c55,
  hemisphereIntensity: 0.98,
  fogColor: 0xe0d4bf,
  fogNear: 78,
  fogFar: 265,
  shadowExtent: 74,
  shadowBias: -0.00035,
  shadowNormalBias: 0.045,
};

/**
 * Day/night hook. The district uses a single static sun for performance, so
 * phases are presets applied on demand (resting at home, future clock system)
 * rather than a per-frame cycle.
 */
export type TimeOfDay = 'morning' | 'afternoon' | 'dusk' | 'night';

/** Cycle order used when resting advances the day. */
export const TIME_OF_DAY_ORDER: readonly TimeOfDay[] = ['morning', 'afternoon', 'dusk', 'night'];

export const TIME_OF_DAY_LABELS: Record<TimeOfDay, string> = {
  morning: 'Manhã',
  afternoon: 'Tarde',
  dusk: 'Anoitecer',
  night: 'Noite',
};

export interface TimeOfDayPreset {
  readonly sunAzimuth: number;
  readonly sunElevation: number;
  readonly sunColor: number;
  readonly sunIntensity: number;
  readonly skyZenith: number;
  readonly skyHorizon: number;
  readonly skyGround: number;
  readonly ambientColor: number;
  readonly ambientIntensity: number;
  readonly hemisphereSky: number;
  readonly hemisphereGround: number;
  readonly hemisphereIntensity: number;
  readonly fogColor: number;
}

const DAY_TIME_PRESETS: Record<TimeOfDay, TimeOfDayPreset> = {
  morning: {
    sunAzimuth: 1.3,
    sunElevation: 0.48,
    sunColor: 0xffe2b8,
    sunIntensity: 2.15,
    skyZenith: 0x3c86d6,
    skyHorizon: 0xf2d8b8,
    skyGround: 0xb8a17c,
    ambientColor: 0xffe6c7,
    ambientIntensity: 0.32,
    hemisphereSky: 0xd6e6ff,
    hemisphereGround: 0x9a7c55,
    hemisphereIntensity: 0.9,
    fogColor: 0xead7bd,
  },
  afternoon: {
    sunAzimuth: DEFAULT_LIGHTING_CONFIGURATION.sunAzimuth,
    sunElevation: DEFAULT_LIGHTING_CONFIGURATION.sunElevation,
    sunColor: DEFAULT_LIGHTING_CONFIGURATION.sunColor,
    sunIntensity: DEFAULT_LIGHTING_CONFIGURATION.sunIntensity,
    skyZenith: DEFAULT_LIGHTING_CONFIGURATION.skyZenith,
    skyHorizon: DEFAULT_LIGHTING_CONFIGURATION.skyHorizon,
    skyGround: DEFAULT_LIGHTING_CONFIGURATION.skyGround,
    ambientColor: DEFAULT_LIGHTING_CONFIGURATION.ambientColor,
    ambientIntensity: DEFAULT_LIGHTING_CONFIGURATION.ambientIntensity,
    hemisphereSky: DEFAULT_LIGHTING_CONFIGURATION.hemisphereSky,
    hemisphereGround: DEFAULT_LIGHTING_CONFIGURATION.hemisphereGround,
    hemisphereIntensity: DEFAULT_LIGHTING_CONFIGURATION.hemisphereIntensity,
    fogColor: DEFAULT_LIGHTING_CONFIGURATION.fogColor,
  },
  dusk: {
    sunAzimuth: 2.2,
    sunElevation: 0.16,
    sunColor: 0xff9d5c,
    sunIntensity: 1.65,
    skyZenith: 0x4a4f8a,
    skyHorizon: 0xf29a5f,
    skyGround: 0x6b5145,
    ambientColor: 0xffb37a,
    ambientIntensity: 0.27,
    hemisphereSky: 0xf4b48a,
    hemisphereGround: 0x5a4438,
    hemisphereIntensity: 0.7,
    fogColor: 0xe6a074,
  },
  night: {
    sunAzimuth: 3.6,
    sunElevation: 0.55,
    sunColor: 0x9fb8ff,
    sunIntensity: 0.48,
    skyZenith: 0x070d22,
    skyHorizon: 0x1b2740,
    skyGround: 0x0d1119,
    ambientColor: 0x5e74a8,
    ambientIntensity: 0.22,
    hemisphereSky: 0x22335c,
    hemisphereGround: 0x141821,
    hemisphereIntensity: 0.42,
    fogColor: 0x141b2b,
  },
};

/** Computes the unit vector pointing toward the sun from azimuth/elevation. */
export function sunDirectionFromAngles(azimuth: number, elevation: number): Vector3 {
  const cosElevation = Math.cos(elevation);
  return new Vector3(
    Math.sin(azimuth) * cosElevation,
    Math.sin(elevation),
    Math.cos(azimuth) * cosElevation,
  ).normalize();
}

const SKY_VERTEX_SHADER = /* glsl */ `
  varying vec3 vDirection;
  void main() {
    vDirection = normalize(position);
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const SKY_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uZenith;
  uniform vec3 uHorizon;
  uniform vec3 uGround;
  uniform vec3 uSunDirection;
  uniform vec3 uSunColor;
  varying vec3 vDirection;

  void main() {
    vec3 direction = normalize(vDirection);
    float elevation = direction.y;
    // Thin warm haze band hugs the horizon, then the sky clears to deep blue
    // within the first ~10 degrees of elevation (what the follow camera sees).
    float blue = smoothstep(0.0, 0.17, elevation);
    vec3 sky = mix(uHorizon, uZenith, blue);
    // Warm dust haze below the horizon blends into the distant ground tone.
    vec3 below = mix(uHorizon, uGround, clamp(-elevation * 4.0, 0.0, 1.0));
    vec3 color = elevation >= 0.0 ? sky : below;
    // Soft solar glow around the sun direction.
    float sunAmount = max(dot(direction, uSunDirection), 0.0);
    color += uSunColor * (pow(sunAmount, 420.0) * 1.5 + pow(sunAmount, 14.0) * 0.22);
    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function shadowTypeFor(quality: ShadowQuality): typeof BasicShadowMap | typeof PCFShadowMap | typeof PCFSoftShadowMap {
  if (quality === 'basic') {
    return BasicShadowMap;
  }
  if (quality === 'soft') {
    return PCFSoftShadowMap;
  }
  return PCFShadowMap;
}

/**
 * Owns the sky dome, sun, hemisphere/ambient fill, fog and shadow settings.
 * Shadow maps are rendered once per quality change because the neighbourhood
 * geometry and sun are static, which keeps the per-frame cost low on iGPUs.
 */
export class LightingSystem {
  public readonly group: Object3D;
  private readonly scene: Scene;
  private readonly config: LightingConfiguration;
  private readonly sky: Mesh<SphereGeometry, ShaderMaterial>;
  private readonly ambient: AmbientLight;
  private readonly hemisphere: HemisphereLight;
  private readonly sun: DirectionalLight;
  private readonly sunDirection: Vector3;
  private readonly renderer: WebGLRenderer;
  private timeOfDay: TimeOfDay = 'afternoon';
  private disposed = false;

  public constructor(
    scene: Scene,
    renderer: WebGLRenderer,
    config: LightingConfiguration = DEFAULT_LIGHTING_CONFIGURATION,
  ) {
    this.scene = scene;
    this.renderer = renderer;
    this.config = config;
    this.sunDirection = sunDirectionFromAngles(config.sunAzimuth, config.sunElevation);

    // Sky dome (fog-free gradient shader rendered behind everything).
    const skyMaterial = new ShaderMaterial({
      uniforms: {
        uZenith: { value: new Color(config.skyZenith) },
        uHorizon: { value: new Color(config.skyHorizon) },
        uGround: { value: new Color(config.skyGround) },
        uSunDirection: { value: this.sunDirection.clone() },
        uSunColor: { value: new Color(config.sunColor) },
      },
      vertexShader: SKY_VERTEX_SHADER,
      fragmentShader: SKY_FRAGMENT_SHADER,
      side: BackSide,
      depthWrite: false,
      fog: false,
    });
    this.sky = new Mesh(new SphereGeometry(300, 32, 18), skyMaterial);
    this.sky.name = 'sky-dome';
    this.sky.renderOrder = -10;
    this.sky.frustumCulled = false;

    this.ambient = new AmbientLight(config.ambientColor, config.ambientIntensity);
    this.ambient.name = 'ambient-fill';

    this.hemisphere = new HemisphereLight(
      config.hemisphereSky,
      config.hemisphereGround,
      config.hemisphereIntensity,
    );
    this.hemisphere.name = 'hemisphere-fill';
    this.hemisphere.position.set(0, 40, 0);

    this.sun = new DirectionalLight(config.sunColor, config.sunIntensity);
    this.sun.name = 'sun';
    this.sun.position.copy(this.sunDirection).multiplyScalar(config.sunDistance);
    this.sun.target.position.set(0, 0, 0);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.left = -config.shadowExtent;
    this.sun.shadow.camera.right = config.shadowExtent;
    this.sun.shadow.camera.top = config.shadowExtent;
    this.sun.shadow.camera.bottom = -config.shadowExtent;
    this.sun.shadow.camera.near = 12;
    this.sun.shadow.camera.far = 230;
    this.sun.shadow.bias = config.shadowBias;
    this.sun.shadow.normalBias = config.shadowNormalBias;
    this.sun.shadow.camera.updateProjectionMatrix();

    scene.add(this.sky, this.ambient, this.hemisphere, this.sun, this.sun.target);
    this.group = this.sky;

    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    scene.fog = new Fog(config.fogColor, config.fogNear, config.fogFar);
  }

  /** Applies a quality preset: pixel ratio is handled by SceneManager. */
  public applyQuality(quality: GraphicsQuality): void {
    const renderer = this.renderer;
    const shadowsChanged = renderer.shadowMap.enabled !== quality.shadows;
    const sizeChanged = this.sun.shadow.mapSize.x !== quality.shadowMapSize;

    renderer.shadowMap.enabled = quality.shadows;
    renderer.shadowMap.type = shadowTypeFor(quality.shadowType);
    this.sun.castShadow = quality.shadows;

    if (sizeChanged) {
      this.sun.shadow.mapSize.set(quality.shadowMapSize, quality.shadowMapSize);
      if (this.sun.shadow.map) {
        this.sun.shadow.map.dispose();
        this.sun.shadow.map = null;
      }
    }
    if (!quality.shadows) {
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    }

    if (quality.fog) {
      if (!(this.scene.fog instanceof Fog)) {
        this.scene.fog = new Fog(this.config.fogColor, this.config.fogNear, this.config.fogFar);
      }
      this.scene.fog.color.setHex(this.config.fogColor);
      this.scene.fog.near = this.config.fogNear;
      this.scene.fog.far = this.config.fogFar;
    } else {
      this.scene.fog = null;
    }

    // Toggling shadows changes shader defines, so existing materials must
    // rebuild their programs; this only runs on an explicit quality switch.
    if (shadowsChanged) {
      this.scene.traverse((object) => {
        const material = (object as { material?: Material | Material[] }).material;
        if (Array.isArray(material)) {
          for (const entry of material) {
            entry.needsUpdate = true;
          }
        } else if (material) {
          material.needsUpdate = true;
        }
      });
    }
    renderer.shadowMap.needsUpdate = true;
  }

  /** Current day/night phase applied to sun, sky, fill lights and fog. */
  public getTimeOfDay(): TimeOfDay {
    return this.timeOfDay;
  }

  /**
   * Applies a day/night preset. A single shadow refresh is requested because
   * the sun direction changed; per-frame cost stays unchanged.
   */
  public setTimeOfDay(phase: TimeOfDay): void {
    const preset = DAY_TIME_PRESETS[phase];
    this.timeOfDay = phase;
    this.sunDirection.copy(sunDirectionFromAngles(preset.sunAzimuth, preset.sunElevation));
    this.sun.position.copy(this.sunDirection).multiplyScalar(this.config.sunDistance);
    this.sun.color.setHex(preset.sunColor);
    this.sun.intensity = preset.sunIntensity;
    const skyUniforms = this.sky.material.uniforms;
    (skyUniforms.uZenith.value as Color).setHex(preset.skyZenith);
    (skyUniforms.uHorizon.value as Color).setHex(preset.skyHorizon);
    (skyUniforms.uGround.value as Color).setHex(preset.skyGround);
    (skyUniforms.uSunDirection.value as Vector3).copy(this.sunDirection);
    (skyUniforms.uSunColor.value as Color).setHex(preset.sunColor);
    this.ambient.color.setHex(preset.ambientColor);
    this.ambient.intensity = preset.ambientIntensity;
    this.hemisphere.color.setHex(preset.hemisphereSky);
    this.hemisphere.groundColor.setHex(preset.hemisphereGround);
    this.hemisphere.intensity = preset.hemisphereIntensity;
    if (this.scene.fog instanceof Fog) {
      this.scene.fog.color.setHex(preset.fogColor);
    }
    this.requestShadowRefresh();
  }

  /** Advances to the next phase (morning → afternoon → dusk → night) and returns it. */
  public advanceTimeOfDay(): TimeOfDay {
    const current = TIME_OF_DAY_ORDER.indexOf(this.timeOfDay);
    const next = TIME_OF_DAY_ORDER[(current + 1) % TIME_OF_DAY_ORDER.length];
    this.setTimeOfDay(next);
    return next;
  }

  /** Marks the static shadow map for a single re-render on the next frame. */
  public requestShadowRefresh(): void {
    if (this.renderer.shadowMap.enabled) {
      this.renderer.shadowMap.needsUpdate = true;
    }
  }

  /** Keeps the sky dome centred on the camera (no parallax at 120 m scale). */
  public update(cameraPosition: { x: number; y: number; z: number }): void {
    this.sky.position.set(cameraPosition.x, 0, cameraPosition.z);
  }

  public get sunDir(): Vector3 {
    return this.sunDirection;
  }

  public get sunLight(): DirectionalLight {
    return this.sun;
  }

  public dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    this.scene.remove(this.sky, this.ambient, this.hemisphere, this.sun, this.sun.target);
    this.sky.geometry.dispose();
    this.sky.material.dispose();
    this.sun.shadow.map?.dispose();
    this.sun.dispose();
    this.scene.fog = null;
  }
}
