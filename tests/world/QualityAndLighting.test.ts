import { describe, expect, it } from 'vitest';
import {
  AmbientLight,
  BasicShadowMap,
  DirectionalLight,
  Fog,
  HemisphereLight,
  Mesh,
  PCFShadowMap,
  PCFSoftShadowMap,
  Scene,
  SphereGeometry,
} from 'three';
import type { WebGLRenderer } from 'three';
import {
  DEFAULT_LIGHTING_CONFIGURATION,
  LightingSystem,
  sunDirectionFromAngles,
} from '../../src/environment/lighting/LightingSystem';
import {
  DEFAULT_QUALITY_LEVEL,
  QUALITY_PRESETS,
  getQualitySettings,
  isQualityLevel,
  parseQualityLevel,
  qualityFromDigit,
  qualityLabel,
  type QualityLevel,
} from '../../src/world/WorldConfiguration';

function fakeRenderer(): {
  renderer: WebGLRenderer;
  state: { enabled: boolean; type: number; autoUpdate: boolean; needsUpdate: boolean };
} {
  const state = { enabled: false, type: 1, autoUpdate: true, needsUpdate: false };
  const renderer = { shadowMap: state } as unknown as WebGLRenderer;
  return { renderer, state };
}

describe('graphics quality presets', () => {
  it('exposes low, medium and high, defaulting to medium', () => {
    expect(Object.keys(QUALITY_PRESETS).sort()).toEqual(['high', 'low', 'medium']);
    expect(DEFAULT_QUALITY_LEVEL).toBe('medium');
    expect(isQualityLevel('low')).toBe(true);
    expect(isQualityLevel('ultra')).toBe(false);
    expect(qualityLabel('low')).toBe('Baixa');
    expect(qualityLabel('medium')).toBe('Média');
    expect(qualityLabel('high')).toBe('Alta');
    for (const level of ['low', 'medium', 'high'] as const) {
      expect(getQualitySettings(level)).toBe(QUALITY_PRESETS[level]);
      expect(QUALITY_PRESETS[level].level).toBe(level);
      expect(QUALITY_PRESETS[level].fog).toBe(true);
    }
  });

  it('scales cost from low to high with an Iris Xe-safe medium default', () => {
    const low = QUALITY_PRESETS.low;
    const medium = QUALITY_PRESETS.medium;
    const high = QUALITY_PRESETS.high;
    // Medium stays pixel-ratio conservative for integrated GPUs; high is the opt-in tier.
    expect(low.pixelRatio).toBe(1);
    expect(medium.pixelRatio).toBe(1);
    expect(high.pixelRatio).toBeGreaterThan(medium.pixelRatio);
    expect(high.pixelRatio).toBeLessThanOrEqual(2);
    expect(low.shadows).toBe(false);
    expect(medium.shadows).toBe(true);
    expect(high.shadows).toBe(true);
    expect(low.shadowMapSize).toBeLessThan(medium.shadowMapSize);
    expect(medium.shadowMapSize).toBeLessThan(high.shadowMapSize);
    expect(medium.shadowMapSize).toBeLessThanOrEqual(1024);
    expect(low.anisotropy).toBeLessThanOrEqual(medium.anisotropy);
    expect(medium.anisotropy).toBeLessThanOrEqual(high.anisotropy);
    expect(low.anisotropy).toBe(1);
    expect(medium.anisotropy).toBe(1);
    expect(low.foliageDetail).toBeLessThanOrEqual(medium.foliageDetail);
    expect(medium.foliageDetail).toBeLessThanOrEqual(high.foliageDetail);
    expect(high.foliageDetail).toBe(1);
    expect(low.shadowType).toBe('basic');
    expect(medium.shadowType).toBe('pcf');
    expect(high.shadowType).toBe('soft');
  });

  it('parses the ?quality= query value leniently and ignores invalid input', () => {
    expect(parseQualityLevel('low')).toBe('low');
    expect(parseQualityLevel('  HIGH ')).toBe('high');
    expect(parseQualityLevel('Medium')).toBe('medium');
    expect(parseQualityLevel('ultra')).toBeNull();
    expect(parseQualityLevel('')).toBeNull();
    expect(parseQualityLevel(null)).toBeNull();
    expect(parseQualityLevel(undefined)).toBeNull();
  });

  it('maps keyboard digits 1/2/3 to the three presets', () => {
    const mapping: [string, QualityLevel | null][] = [
      ['Digit1', 'low'],
      ['Digit2', 'medium'],
      ['Digit3', 'high'],
      ['Digit4', null],
      ['KeyW', null],
      ['Numpad1', null],
    ];
    for (const [code, expected] of mapping) {
      expect(qualityFromDigit(code), code).toBe(expected);
    }
  });
});

describe('LightingSystem', () => {
  it('computes a normalized sun direction in the upper hemisphere', () => {
    const dir = sunDirectionFromAngles(0.86, 0.9);
    expect(dir.length()).toBeCloseTo(1, 6);
    expect(dir.y).toBeGreaterThan(0.7);
    expect(dir.y).toBeLessThan(0.85);
  });

  it('installs sky, ambient, hemisphere and sun lights, fog and static shadows', () => {
    const scene = new Scene();
    const { renderer, state } = fakeRenderer();
    const lighting = new LightingSystem(scene, renderer);

    const sky = scene.children.find((child) => child.name === 'sky-dome') as Mesh;
    expect(sky).toBeDefined();
    expect(sky.geometry).toBeInstanceOf(SphereGeometry);
    expect((sky.geometry as SphereGeometry).parameters.radius).toBe(300);
    expect(sky.renderOrder).toBe(-10);
    expect(sky.frustumCulled).toBe(false);

    expect(scene.children.find((child) => child.name === 'ambient-fill')).toBeInstanceOf(AmbientLight);
    expect(scene.children.find((child) => child.name === 'hemisphere-fill')).toBeInstanceOf(HemisphereLight);
    const sun = lighting.sunLight;
    expect(sun).toBeInstanceOf(DirectionalLight);
    expect(sun.intensity).toBe(DEFAULT_LIGHTING_CONFIGURATION.sunIntensity);
    expect(sun.castShadow).toBe(true);
    expect(sun.shadow.camera.left).toBe(-DEFAULT_LIGHTING_CONFIGURATION.shadowExtent);
    expect(sun.shadow.camera.right).toBe(DEFAULT_LIGHTING_CONFIGURATION.shadowExtent);
    expect(sun.shadow.bias).toBe(DEFAULT_LIGHTING_CONFIGURATION.shadowBias);
    expect(sun.position.dot(lighting.sunDir)).toBeGreaterThan(0);

    expect(scene.fog).toBeInstanceOf(Fog);
    const fog = scene.fog as Fog;
    expect(fog.color.getHex()).toBe(DEFAULT_LIGHTING_CONFIGURATION.fogColor);
    expect(fog.near).toBe(DEFAULT_LIGHTING_CONFIGURATION.fogNear);
    expect(fog.far).toBe(DEFAULT_LIGHTING_CONFIGURATION.fogFar);
    // Early-afternoon Angolan dry season: bright sun, strong fill, light haze far away.
    expect(DEFAULT_LIGHTING_CONFIGURATION.sunIntensity).toBeGreaterThan(1.8);
    expect(DEFAULT_LIGHTING_CONFIGURATION.ambientIntensity).toBeGreaterThan(0.2);
    expect(DEFAULT_LIGHTING_CONFIGURATION.hemisphereIntensity).toBeGreaterThan(0.6);
    expect(fog.near).toBeGreaterThan(60);

    // Shadow map renders once on demand rather than every frame.
    expect(state.autoUpdate).toBe(false);
    expect(state.needsUpdate).toBe(true);
    lighting.dispose();
  });

  it('applies quality presets to shadows, shadow type, map size and fog', () => {
    const scene = new Scene();
    const { renderer, state } = fakeRenderer();
    const lighting = new LightingSystem(scene, renderer);

    lighting.applyQuality(QUALITY_PRESETS.medium);
    expect(state.enabled).toBe(true);
    expect(state.type).toBe(PCFShadowMap);
    expect(lighting.sunLight.castShadow).toBe(true);
    expect(lighting.sunLight.shadow.mapSize.x).toBe(1024);
    expect(state.needsUpdate).toBe(true);

    state.needsUpdate = false;
    lighting.applyQuality(QUALITY_PRESETS.low);
    expect(state.enabled).toBe(false);
    expect(state.type).toBe(BasicShadowMap);
    expect(lighting.sunLight.castShadow).toBe(false);
    expect(lighting.sunLight.shadow.mapSize.x).toBe(512);
    expect(scene.fog).toBeInstanceOf(Fog); // fog stays on in every preset

    state.needsUpdate = false;
    lighting.requestShadowRefresh();
    expect(state.needsUpdate).toBe(false); // shadows off → nothing to refresh

    lighting.applyQuality(QUALITY_PRESETS.high);
    expect(state.enabled).toBe(true);
    expect(state.type).toBe(PCFSoftShadowMap);
    expect(lighting.sunLight.shadow.mapSize.x).toBe(2048);
    expect(lighting.sunLight.castShadow).toBe(true);
    state.needsUpdate = false;
    lighting.requestShadowRefresh();
    expect(state.needsUpdate).toBe(true);
    lighting.dispose();
  });

  it('keeps the sky centred on the camera and disposes cleanly', () => {
    const scene = new Scene();
    const { renderer } = fakeRenderer();
    const lighting = new LightingSystem(scene, renderer);
    lighting.update({ x: 24, y: 4, z: -38 });
    expect(lighting.group.position.x).toBe(24);
    expect(lighting.group.position.y).toBe(0);
    expect(lighting.group.position.z).toBe(-38);
    const childrenBefore = scene.children.length;
    expect(childrenBefore).toBeGreaterThanOrEqual(5);
    lighting.dispose();
    expect(scene.children).toHaveLength(0);
    expect(scene.fog).toBeNull();
    expect(() => lighting.dispose()).not.toThrow();
  });
});
