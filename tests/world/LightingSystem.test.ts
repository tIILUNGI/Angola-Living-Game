import { describe, expect, it } from 'vitest';
import { Scene } from 'three';
import { LightingSystem } from '../../src/environment/lighting/LightingSystem';

function fakeRenderer() {
  return {
    shadowMap: { enabled: false, autoUpdate: false, needsUpdate: false, type: 0 },
  } as unknown as import('three').WebGLRenderer;
}

describe('LightingSystem day/night hook', () => {
  it('cycles time of day and keeps the selected phase', () => {
    const scene = new Scene();
    const lighting = new LightingSystem(scene, fakeRenderer());

    expect(lighting.getTimeOfDay()).toBe('afternoon');
    expect(lighting.advanceTimeOfDay()).toBe('dusk');
    expect(lighting.getTimeOfDay()).toBe('dusk');
    expect(lighting.advanceTimeOfDay()).toBe('night');
    expect(lighting.advanceTimeOfDay()).toBe('morning');
    expect(lighting.advanceTimeOfDay()).toBe('afternoon');

    lighting.setTimeOfDay('night');
    expect(lighting.getTimeOfDay()).toBe('night');

    lighting.dispose();
  });
});
