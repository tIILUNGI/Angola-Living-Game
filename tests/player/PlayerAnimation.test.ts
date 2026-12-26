import { describe, expect, it } from 'vitest';
import { Player } from '../../src/player/Player';
import {
  PlayerAnimation,
  resolveAnimationState,
} from '../../src/player/PlayerAnimation';

const THRESHOLDS = { idleSpeedThreshold: 0.15, runSpeedThreshold: 5.6 };

describe('resolveAnimationState', () => {
  it('maps grounded speeds to idle, walk and run', () => {
    expect(resolveAnimationState(true, 0, 0, THRESHOLDS)).toBe('idle');
    expect(resolveAnimationState(true, 0, 0.15, THRESHOLDS)).toBe('idle');
    expect(resolveAnimationState(true, 0, 0.16, THRESHOLDS)).toBe('walk');
    expect(resolveAnimationState(true, 0, 4.2, THRESHOLDS)).toBe('walk');
    expect(resolveAnimationState(true, 0, 5.6, THRESHOLDS)).toBe('run');
    expect(resolveAnimationState(true, 0, 7.4, THRESHOLDS)).toBe('run');
  });

  it('maps airborne states to jump while rising and fall while descending', () => {
    expect(resolveAnimationState(false, 6.2, 0, THRESHOLDS)).toBe('jump');
    expect(resolveAnimationState(false, 0.01, 0, THRESHOLDS)).toBe('jump');
    expect(resolveAnimationState(false, -0.01, 0, THRESHOLDS)).toBe('fall');
    expect(resolveAnimationState(false, -5, 4.2, THRESHOLDS)).toBe('fall');
  });
});

describe('PlayerAnimation', () => {
  it('switches poses to match the real movement state', () => {
    const player = new Player();
    const animation = new PlayerAnimation(player, THRESHOLDS);
    expect(animation.currentState).toBe('idle');

    // Walk: limbs should swing away from the idle pose.
    for (let i = 0; i < 12; i += 1) {
      animation.update(1 / 60, { grounded: true, verticalVelocity: 0, horizontalSpeed: 4.2 });
    }
    expect(animation.currentState).toBe('walk');
    expect(Math.abs(player.legL.rotation.x)).toBeGreaterThan(0.05);
    expect(player.legL.rotation.x).toBeCloseTo(-player.legR.rotation.x, 6);
    expect(player.armL.rotation.x).toBeCloseTo(-player.armR.rotation.x, 6);

    // Run: larger swing and forward lean.
    for (let i = 0; i < 12; i += 1) {
      animation.update(1 / 60, { grounded: true, verticalVelocity: 0, horizontalSpeed: 7.4 });
    }
    expect(animation.currentState).toBe('run');
    expect(player.upperBody.rotation.x).toBeGreaterThan(0.1);
    expect(Math.abs(player.legL.rotation.x)).toBeGreaterThan(0.5);

    // Jump: rising.
    animation.update(1 / 60, { grounded: false, verticalVelocity: 4, horizontalSpeed: 0 });
    expect(animation.currentState).toBe('jump');
    expect(player.armL.rotation.x).toBeCloseTo(-0.95, 6);
    expect(player.legL.rotation.x).toBeCloseTo(-0.5, 6);

    // Fall: descending.
    animation.update(1 / 60, { grounded: false, verticalVelocity: -3, horizontalSpeed: 0 });
    expect(animation.currentState).toBe('fall');
    expect(player.armL.rotation.z).toBeCloseTo(-0.85, 6);

    // Back to idle on landing.
    animation.update(1 / 60, { grounded: true, verticalVelocity: 0, horizontalSpeed: 0 });
    expect(animation.currentState).toBe('idle');
    expect(player.legL.rotation.x).toBe(0);
    expect(player.legR.rotation.x).toBe(0);

    player.dispose();
  });
});
