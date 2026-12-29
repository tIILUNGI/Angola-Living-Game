import { describe, expect, it } from 'vitest';
import { Scene } from 'three';
import { LightingSystem } from '../../src/environment/lighting/LightingSystem';

function fakeRenderer() {
  return {
    shadowMap: { enabled: false, autoUpdate: false, needsUpdate: false, type: 0 },
  } as unknown as import('three').WebGLRenderer;
}

describe('LightingSystem day/night hook', () => {
  it('starts at hour 0 (night) and cycles time of day phases', () => {
    const scene = new Scene();
    const lighting = new LightingSystem(scene, fakeRenderer());

    expect(lighting.getHour()).toBe(0);
    expect(lighting.getTimeOfDay()).toBe('night');
    expect(lighting.advanceTimeOfDay()).toBe('morning');
    expect(lighting.getTimeOfDay()).toBe('morning');
    expect(lighting.advanceTimeOfDay()).toBe('afternoon');
    expect(lighting.advanceTimeOfDay()).toBe('dusk');
    expect(lighting.advanceTimeOfDay()).toBe('night');

    lighting.setTimeOfDay('afternoon');
    expect(lighting.getTimeOfDay()).toBe('afternoon');
    expect(lighting.getHour()).toBe(14);

    lighting.dispose();
  });
});
