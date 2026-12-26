import { describe, expect, it } from 'vitest';
import { DEFAULT_GAME_CONFIGURATION } from '../../src/core/GameConfiguration';

describe('DEFAULT_GAME_CONFIGURATION', () => {
  it('defines the expected project identity', () => {
    expect(DEFAULT_GAME_CONFIGURATION.name).toBe('ANGOLA LIFE');
    expect(DEFAULT_GAME_CONFIGURATION.version).toBe('0.2.0');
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
  });
});
