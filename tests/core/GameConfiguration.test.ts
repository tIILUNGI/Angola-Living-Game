import { describe, expect, it } from 'vitest';
import { DEFAULT_GAME_CONFIGURATION } from '../../src/core/GameConfiguration';
import {
  DEFAULT_QUALITY_LEVEL,
  QUALITY_PRESETS,
} from '../../src/world/WorldConfiguration';

describe('DEFAULT_GAME_CONFIGURATION', () => {
  it('defines the expected project identity', () => {
    expect(DEFAULT_GAME_CONFIGURATION.name).toBe('ANGOLA LIFE');
    expect(DEFAULT_GAME_CONFIGURATION.version).toBe('0.3.3');
    expect(DEFAULT_GAME_CONFIGURATION.canvasId).toBe('game-canvas');
  });

  it('includes the Stage 2 player, camera and world configuration', () => {
    expect(DEFAULT_GAME_CONFIGURATION.player.walkSpeed).toBeLessThan(
      DEFAULT_GAME_CONFIGURATION.player.runSpeed,
    );
    expect(DEFAULT_GAME_CONFIGURATION.player.gravity).toBeGreaterThan(0);
    expect(DEFAULT_GAME_CONFIGURATION.camera.distance).toBeGreaterThan(0);
    expect(DEFAULT_GAME_CONFIGURATION.camera.minPitch).toBeLessThan(
      DEFAULT_GAME_CONFIGURATION.camera.maxPitch,
    );
    expect(DEFAULT_GAME_CONFIGURATION.world.halfExtent).toBeGreaterThan(0);
    expect(DEFAULT_GAME_CONFIGURATION.showControlsHint).toBe(true);
  });

  it('uses safe rendering defaults for modest hardware', () => {
    expect(DEFAULT_GAME_CONFIGURATION.maxPixelRatio).toBeGreaterThan(0);
    expect(DEFAULT_GAME_CONFIGURATION.maxPixelRatio).toBeLessThanOrEqual(2);
    expect(DEFAULT_GAME_CONFIGURATION.maxDeltaSeconds).toBeGreaterThan(0);
    expect(DEFAULT_GAME_CONFIGURATION.fixedTimeStep).toBeCloseTo(1 / 60);
  });

  it('defines a valid camera and fog range', () => {
    expect(DEFAULT_GAME_CONFIGURATION.cameraFov).toBeGreaterThan(0);
    expect(DEFAULT_GAME_CONFIGURATION.cameraNear).toBeGreaterThan(0);
    expect(DEFAULT_GAME_CONFIGURATION.cameraFar).toBeGreaterThan(DEFAULT_GAME_CONFIGURATION.cameraNear);
    expect(DEFAULT_GAME_CONFIGURATION.fogFar).toBeGreaterThan(DEFAULT_GAME_CONFIGURATION.fogNear);
    // The sky dome (radius 300 m) and the whole 120 m district stay inside the far plane.
    expect(DEFAULT_GAME_CONFIGURATION.cameraFar).toBeGreaterThan(340);
  });

  it('wires the Stage 3 district and medium quality defaults', () => {
    const config = DEFAULT_GAME_CONFIGURATION;
    expect(config.world.halfExtent).toBe(240);
    expect(config.world.sidewalkHeight).toBeGreaterThan(0);
    // The curb is low enough to be stepped up and snapped down while walking.
    expect(config.world.sidewalkHeight).toBeGreaterThan(0.05);
    expect(config.world.sidewalkHeight).toBeLessThan(0.3);
    expect(config.world.plazaHeight).toBe(config.world.sidewalkHeight);
    expect(config.quality).toBe(DEFAULT_QUALITY_LEVEL);
    expect(config.quality).toBe('medium');
    expect(QUALITY_PRESETS[config.quality].pixelRatio).toBeLessThanOrEqual(config.maxPixelRatio);
  });

  it('keeps fog and background colours consistent with the lighting preset', () => {
    const config = DEFAULT_GAME_CONFIGURATION;
    expect(config.fogColor).toBe(config.lighting.fogColor);
    expect(config.fogNear).toBe(config.lighting.fogNear);
    expect(config.fogFar).toBe(config.lighting.fogFar);
    expect(config.backgroundColor).toBe(config.lighting.skyHorizon);
    expect(config.lighting.fogNear).toBeGreaterThan(config.camera.distance * 3);
    expect(config.lighting.fogFar).toBeLessThan(config.cameraFar);
    expect(config.lighting.sunElevation).toBeGreaterThan(0.5);
    expect(config.lighting.sunElevation).toBeLessThan(1.4);
  });
});

