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

export function timeOfDayFromHour(hour: number): TimeOfDay {
  const h = ((hour % 24) + 24) % 24;
  if (h >= 5 && h < 12) return 'morning';
  if (h >= 12 && h < 17) return 'afternoon';
  if (h >= 17 && h < 19) return 'dusk';
  return 'night';
}

export function formatGameHour(hour: number): string {
  const h = ((Math.floor(hour) % 24) + 24) % 24;
  return String(h).padStart(2, '0') + ':00';
}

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


export function sunDirectionFromAngles(azimuth: number, elevation: number): Vector3 {
  const cosEl = Math.cos(elevation);
  // Direction points from scene toward the sun.
  return new Vector3(
    Math.sin(azimuth) * cosEl,
    Math.sin(elevation),
    Math.cos(azimuth) * cosEl,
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
  private timeOfDay: TimeOfDay = 'night';
  private hour = 0;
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
    this.setHour(0);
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

  public getHour(): number { return this.hour; }
  public getNightFactor(): number {
    const h = ((this.hour % 24) + 24) % 24;
    if (h >= 19 || h < 5) return 1;
    if (h >= 17.5 && h < 19) return smoothstep(17.5, 19.0, h);
    if (h >= 5 && h < 6.5) return 1 - smoothstep(5.0, 6.5, h);
    return 0;
  }

  /** Advances in-game clock. minutesPerGameHour controls speed (GTA-like feel). */
  private lastShadowHour = -999;

  public tick(dt: number, minutesPerGameHour = 1): void {
    const safeDt = Math.min(Math.max(0, dt), 0.25); // avoid jumps on tab inactive / hitch
    const hoursPerSecond = 1 / Math.max(0.1, minutesPerGameHour * 60);
    this.setHour(this.hour + safeDt * hoursPerSecond);
  }

  public setHour(hour: number): void {
    this.hour = ((hour % 24) + 24) % 24;
    this.timeOfDay = timeOfDayFromHour(this.hour);
    this.applyHourLighting(this.hour);
  }

  private applyHourLighting(hour: number): void {
    // Sun path: rises ~6h, peaks ~12h, sets ~18h. Night uses moon-like low cool light.
    const h = ((hour % 24) + 24) % 24;
    const dayFactor = smoothstep(5, 6.5, h) * (1 - smoothstep(18, 19.5, h));
    const sunAngle = ((h - 6) / 12) * Math.PI; // 0 at 6h, PI at 18h
    const sunElevation = Math.max(-0.6, Math.sin(sunAngle) * 1.05);
    const sunAzimuth = 0.5 + (h / 24) * Math.PI * 1.2;
    this.sunDirection.copy(sunDirectionFromAngles(sunAzimuth, sunElevation));
    this.sun.position.copy(this.sunDirection).multiplyScalar(this.config.sunDistance);

    // Warm at sunrise/sunset, bright midday, cool moon at night
    const sunrise = bump(h, 6, 1.8);
    const sunset = bump(h, 18, 1.8);
    const noon = bump(h, 13, 4.5);
    const sunColor = lerpColor(0x8fa7ff, lerpColor(0xffc58a, 0xfff3d8, noon), dayFactor);
    const warm = lerpColor(sunColor, 0xffa86a, Math.max(sunrise, sunset) * 0.65);
    this.sun.color.setHex(warm);
    // Night remains visible (Luanda urban night), day is bright.
    this.sun.intensity = lerp(0.55, 0.8 + noon * 2.0, dayFactor);

    const skyZenith = lerpColor(0x13253f, lerpColor(0x3a86d8, 0x2c7cd0, noon), dayFactor);
    const skyHorizon = lerpColor(0x2a3342, lerpColor(0xffcf9a, 0xe8dcc8, noon), Math.max(dayFactor, sunrise * 0.9, sunset * 0.9));
    const skyGround = lerpColor(0x1a1d22, 0xb8a17c, dayFactor);
    const skyUniforms = this.sky.material.uniforms;
    (skyUniforms.uZenith.value as Color).setHex(skyZenith);
    (skyUniforms.uHorizon.value as Color).setHex(skyHorizon);
    (skyUniforms.uGround.value as Color).setHex(skyGround);
    (skyUniforms.uSunDirection.value as Vector3).copy(this.sunDirection);
    (skyUniforms.uSunColor.value as Color).setHex(warm);

    this.ambient.color.setHex(lerpColor(0x7088aa, 0xffe9c9, dayFactor));
    this.ambient.intensity = lerp(0.26, 0.34, dayFactor);
    this.hemisphere.color.setHex(lerpColor(0x6c8ab8, 0xd6e6ff, dayFactor));
    this.hemisphere.groundColor.setHex(lerpColor(0x2a2a30, 0x9a7c55, dayFactor));
    this.hemisphere.intensity = lerp(0.44, 0.98, dayFactor);

    if (this.scene.fog instanceof Fog) {
      this.scene.fog.color.setHex(lerpColor(0x1a2330, 0xe0d4bf, Math.max(dayFactor, sunrise * 0.7, sunset * 0.7)));
      this.scene.fog.near = lerp(45, this.config.fogNear, dayFactor);
      this.scene.fog.far = lerp(180, this.config.fogFar, dayFactor);
    }
    // Shadow map is expensive: refresh on meaningful sun movement only (every
    // ~10 in-game minutes) or when explicitly requested (quality/time jump).
    const hourDelta = Math.abs(this.hour - this.lastShadowHour);
    const wrappedDelta = Math.min(hourDelta, 24 - hourDelta);
    if (this.lastShadowHour < -100 || wrappedDelta >= 0.1667) {
      this.lastShadowHour = this.hour;
      this.requestShadowRefresh();
    }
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
    const hourMap: Record<TimeOfDay, number> = { morning: 8, afternoon: 14, dusk: 18, night: 22 };
    this.setHour(hourMap[phase]);
  }

  /** Advances to the next phase and returns it. */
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

function clamp01(v: number): number { return Math.max(0, Math.min(1, v)); }
function lerp(a: number, b: number, t: number): number { return a + (b - a) * clamp01(t); }
function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / Math.max(1e-6, edge1 - edge0));
  return t * t * (3 - 2 * t);
}
function bump(x: number, center: number, width: number): number {
  const d = Math.abs(x - center) / Math.max(0.001, width);
  return Math.max(0, 1 - d);
}
function lerpColor(a: number, b: number, t: number): number {
  const ar=(a>>16)&255, ag=(a>>8)&255, ab=a&255;
  const br=(b>>16)&255, bg=(b>>8)&255, bb=b&255;
  const rr=Math.round(lerp(ar,br,t));
  const rg=Math.round(lerp(ag,bg,t));
  const rb=Math.round(lerp(ab,bb,t));
  return (rr<<16)|(rg<<8)|rb;
}
