import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CAMERA_CONFIGURATION,
  type ThirdPersonCameraConfiguration,
} from '../../src/world/CameraConfiguration';
import {
  applyLookDelta,
  clampPitch,
  computeOrbitOffset,
} from '../../src/world/CameraController';

const CONFIG: ThirdPersonCameraConfiguration = { ...DEFAULT_CAMERA_CONFIGURATION };

describe('third-person camera math', () => {
  it('clamps pitch to the configured vertical limits', () => {
    expect(clampPitch(-10, CONFIG.minPitch, CONFIG.maxPitch)).toBe(CONFIG.minPitch);
    expect(clampPitch(10, CONFIG.minPitch, CONFIG.maxPitch)).toBe(CONFIG.maxPitch);
    expect(clampPitch(0.2, CONFIG.minPitch, CONFIG.maxPitch)).toBe(0.2);
  });

  it('places the camera behind the player at yaw 0', () => {
    const offset = computeOrbitOffset(0, 0, CONFIG);
    expect(offset.x).toBeCloseTo(0, 6);
    expect(offset.z).toBeCloseTo(CONFIG.distance, 6);
    expect(offset.y).toBeCloseTo(CONFIG.height, 6);
  });

  it('raises the camera and shortens horizontal distance as pitch increases', () => {
    const level = computeOrbitOffset(0, 0, CONFIG);
    const high = computeOrbitOffset(0, CONFIG.maxPitch, CONFIG);

    expect(high.y).toBeGreaterThan(level.y);
    expect(high.z).toBeLessThan(level.z);
    expect(high.z).toBeGreaterThan(0);
    expect(Math.hypot(high.x, high.z)).toBeCloseTo(
      CONFIG.distance * Math.cos(CONFIG.maxPitch),
      6,
    );
  });

  it('orbits around the player when yaw changes', () => {
    const right = computeOrbitOffset(Math.PI / 2, 0, CONFIG);
    expect(right.x).toBeCloseTo(CONFIG.distance, 6);
    expect(right.z).toBeCloseTo(0, 6);

    const back = computeOrbitOffset(Math.PI, 0, CONFIG);
    expect(back.x).toBeCloseTo(0, 6);
    expect(back.z).toBeCloseTo(-CONFIG.distance, 6);
  });

  it('turns the view with mouse movement and limits vertical rotation', () => {
    const start = applyLookDelta(0, 0, 100, 0, CONFIG);
    expect(start.yaw).toBeCloseTo(-100 * CONFIG.sensitivity, 6);
    expect(start.pitch).toBeCloseTo(0, 6);

    const up = applyLookDelta(0, 0, 0, -1000, CONFIG);
    expect(up.pitch).toBe(CONFIG.minPitch);

    const down = applyLookDelta(0, 0, 0, 1000, CONFIG);
    expect(down.pitch).toBe(CONFIG.maxPitch);
  });

  it('keeps yaw wrapped within [-PI, PI] after large mouse movements', () => {
    const result = applyLookDelta(0, 0, 100000, 0, CONFIG);
    expect(result.yaw).toBeGreaterThanOrEqual(-Math.PI);
    expect(result.yaw).toBeLessThanOrEqual(Math.PI);
  });
});
