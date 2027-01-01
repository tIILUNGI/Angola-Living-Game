import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { PLAYER_HIP_HEIGHT, Player } from '../../src/player/Player';
import {
  PlayerAnimation,
  resolveAnimationState,
  SEATED_ARM_INWARD,
  SEATED_ARM_PITCH,
  SEATED_ELBOW_BEND,
  SEATED_HIP_DROP,
  SEATED_KNEE_BEND,
  SEATED_LEG_SPLAY,
  SEATED_THIGH_PITCH,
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
    for (let i = 0; i < 20; i += 1) {
      animation.update(1 / 60, { grounded: true, verticalVelocity: 0, horizontalSpeed: 4.2 });
    }
    expect(animation.currentState).toBe('walk');
    expect(Math.abs(player.legL.rotation.x)).toBeGreaterThan(0.05);
    expect(Math.abs(player.legL.rotation.x + player.legR.rotation.x)).toBeLessThan(0.2); // contralateral

    // Run: larger swing and forward lean.
    let maxSwing = 0;
    for (let i = 0; i < 40; i += 1) {
      animation.update(1 / 60, { grounded: true, verticalVelocity: 0, horizontalSpeed: 7.4 });
      maxSwing = Math.max(maxSwing, Math.abs(player.legL.rotation.x));
    }
    expect(animation.currentState).toBe('run');
    expect(player.upperBody.rotation.x).toBeGreaterThan(0.1);
    expect(maxSwing).toBeGreaterThan(0.5);

    // Jump: rising.
    animation.update(1 / 60, { grounded: false, verticalVelocity: 4, horizontalSpeed: 0 });
    expect(animation.currentState).toBe('jump');
    expect(player.armL.rotation.x).toBeLessThan(-0.4);

    // Fall: descending.
    animation.update(1 / 60, { grounded: false, verticalVelocity: -3, horizontalSpeed: 0 });
    expect(animation.currentState).toBe('fall');

    // Landing then idle.
    animation.update(1 / 60, { grounded: true, verticalVelocity: 0, horizontalSpeed: 0 });
    expect(['landing', 'idle']).toContain(animation.currentState);
    for (let i = 0; i < 20; i += 1) {
      animation.update(1 / 60, { grounded: true, verticalVelocity: 0, horizontalSpeed: 0 });
    }
    expect(animation.currentState).toBe('idle');
    expect(Math.abs(player.legL.rotation.x)).toBeLessThan(0.05);
    expect(Math.abs(player.legR.rotation.x)).toBeLessThan(0.05);

    player.dispose();
  });
});

const SEATED_UPDATE = { grounded: true, verticalVelocity: 0, horizontalSpeed: 0 } as const;

function sit(animation: PlayerAnimation, frames = 10): void {
  animation.setForcedState('seated');
  for (let i = 0; i < frames; i += 1) {
    animation.update(1 / 60, SEATED_UPDATE);
  }
}

function stand(animation: PlayerAnimation): void {
  animation.setForcedState(null);
  animation.update(0, SEATED_UPDATE);
}

/** Pose fields that must be identical on every repeated sit/stand cycle. */
function seatedSnapshot(player: Player) {
  return {
    offset: player.getPoseOffsetY(),
    characterY: player.character.position.y,
    upperX: player.upperBody.rotation.x,
    upperZ: player.upperBody.rotation.z,
    legLX: player.legL.rotation.x,
    legRX: player.legR.rotation.x,
    legLZ: player.legL.rotation.z,
    legRZ: player.legR.rotation.z,
    shinLX: player.shinL.rotation.x,
    shinRX: player.shinR.rotation.x,
    footLX: player.footL.rotation.x,
    footRX: player.footR.rotation.x,
    armLX: player.armL.rotation.x,
    armRX: player.armR.rotation.x,
    armLZ: player.armL.rotation.z,
    armRZ: player.armR.rotation.z,
    forearmLX: player.forearmL.rotation.x,
    forearmRX: player.forearmR.rotation.x,
  };
}

describe('PlayerAnimation seated pose', () => {
  it('sits with a natural, aligned pose (no lateral leg displacement)', () => {
    const player = new Player();
    const animation = new PlayerAnimation(player, THRESHOLDS);
    player.setTransform(0, 0, 0, 0, 0);
    sit(animation);

    expect(animation.currentState).toBe('seated');
    // Whole body drops together onto the seat; torso keeps its hip pivot.
    expect(player.getPoseOffsetY()).toBeCloseTo(-SEATED_HIP_DROP, 6);
    expect(player.character.position.y).toBeCloseTo(-SEATED_HIP_DROP, 6);
    expect(player.upperBody.position.y).toBeCloseTo(PLAYER_HIP_HEIGHT, 2);
    expect(Math.abs(player.upperBody.rotation.x)).toBeLessThan(0.15);

    // Thighs forward/horizontal, knees bent ~90 degrees, mirrored small splay.
    expect(player.legL.rotation.x).toBeCloseTo(SEATED_THIGH_PITCH, 5);
    expect(player.legR.rotation.x).toBeCloseTo(SEATED_THIGH_PITCH, 5);
    expect(player.legL.rotation.x).toBeLessThan(-1.2);
    expect(player.shinL.rotation.x).toBeCloseTo(SEATED_KNEE_BEND, 5);
    expect(player.shinR.rotation.x).toBeCloseTo(SEATED_KNEE_BEND, 5);
    expect(player.shinL.rotation.x).toBeGreaterThan(1.2);
    expect(player.legL.rotation.z).toBeCloseTo(-SEATED_LEG_SPLAY, 5);
    expect(player.legR.rotation.z).toBeCloseTo(SEATED_LEG_SPLAY, 5);
    expect(player.legL.rotation.z + player.legR.rotation.z).toBeCloseTo(0, 6);
    expect(Math.abs(player.legL.rotation.z)).toBeLessThan(0.15);

    // Arms rest symmetrically near the lap (mirrored inward rotation, bent elbows).
    expect(player.armL.rotation.x).toBeCloseTo(SEATED_ARM_PITCH, 5);
    expect(player.armR.rotation.x).toBeCloseTo(SEATED_ARM_PITCH, 5);
    expect(player.armL.rotation.z).toBeCloseTo(SEATED_ARM_INWARD, 5);
    expect(player.armR.rotation.z).toBeCloseTo(-SEATED_ARM_INWARD, 5);
    expect(player.armL.rotation.z + player.armR.rotation.z).toBeCloseTo(0, 6);
    expect(player.forearmL.rotation.x).toBeCloseTo(SEATED_ELBOW_BEND, 5);
    expect(player.forearmR.rotation.x).toBeCloseTo(SEATED_ELBOW_BEND, 5);
    expect(player.forearmL.rotation.x).toBeLessThan(-0.6);

    // World-space rig check: pelvis on the seat, feet flat near the ground and
    // forward of the hips, symmetric around the body centerline.
    player.object3D.updateMatrixWorld(true);
    const footL = player.footL.getWorldPosition(new Vector3());
    const footR = player.footR.getWorldPosition(new Vector3());
    const shinL = player.shinL.getWorldPosition(new Vector3());
    const hipY = player.character.position.y + PLAYER_HIP_HEIGHT;
    expect(hipY).toBeGreaterThan(0.5);
    expect(hipY).toBeLessThan(0.65);
    expect(footL.y).toBeGreaterThan(0);
    expect(footL.y).toBeLessThan(0.25);
    expect(Math.abs(footL.y - footR.y)).toBeLessThan(0.02);
    expect(shinL.y).toBeGreaterThan(footL.y + 0.2);
    expect(footL.z).toBeGreaterThan(0.3);
    expect(footR.z).toBeGreaterThan(0.3);
    expect(Math.abs(footL.x)).toBeLessThan(0.3);
    expect(Math.abs(footR.x)).toBeLessThan(0.3);
    expect(Math.abs(footL.x + footR.x)).toBeLessThan(0.03);
    expect(footL.x).toBeLessThan(0);
    expect(footR.x).toBeGreaterThan(0);

    // Holding the seat for many frames does not drift or deform the pose.
    for (let i = 0; i < 180; i += 1) {
      animation.update(1 / 60, SEATED_UPDATE);
    }
    expect(animation.currentState).toBe('seated');
    player.object3D.updateMatrixWorld(true);
    const later = player.footL.getWorldPosition(new Vector3());
    expect(later.x).toBeCloseTo(footL.x, 4);
    expect(later.y).toBeCloseTo(footL.y, 2);
    expect(later.z).toBeCloseTo(footL.z, 4);
    expect(player.getPoseOffsetY()).toBeCloseTo(-SEATED_HIP_DROP, 6);

    player.dispose();
  });

  it('restores the full standing pose and control state when standing up', () => {
    const player = new Player();
    const animation = new PlayerAnimation(player, THRESHOLDS);
    player.setTransform(1, 0, 1, 0, 0);
    sit(animation, 30);

    stand(animation);
    expect(animation.forced).toBeNull();
    expect(animation.currentState).toBe('idle');
    expect(player.getPoseOffsetY()).toBe(0);
    expect(player.character.position.y).toBe(0);
    expect(player.upperBody.position.y).toBeCloseTo(PLAYER_HIP_HEIGHT, 1);
    expect(player.legL.rotation.x).toBeCloseTo(0, 6);
    expect(player.legR.rotation.x).toBeCloseTo(0, 6);
    expect(player.legL.rotation.z).toBeCloseTo(0, 6);
    expect(player.legR.rotation.z).toBeCloseTo(0, 6);
    expect(player.shinL.rotation.x).toBeCloseTo(0, 6);
    expect(player.shinR.rotation.x).toBeCloseTo(0, 6);
    expect(player.footL.rotation.x).toBeCloseTo(0, 6);
    expect(player.footR.rotation.x).toBeCloseTo(0, 6);
    expect(player.armL.rotation.z).toBeLessThan(0);
    expect(player.armR.rotation.z).toBeGreaterThan(0);
    player.object3D.updateMatrixWorld(true);
    const foot = player.footL.getWorldPosition(new Vector3());
    expect(foot.y).toBeLessThan(0.15);
    expect(Math.abs(foot.z - player.object3D.position.z)).toBeLessThan(0.05);
    expect(Math.abs(foot.x - player.object3D.position.x)).toBeLessThan(0.2);

    // Walking, running and jumping work immediately after standing up.
    animation.update(1 / 60, { grounded: true, verticalVelocity: 0, horizontalSpeed: 4.2 });
    expect(animation.currentState).toBe('walk');
    animation.update(1 / 60, { grounded: true, verticalVelocity: 0, horizontalSpeed: 7.4 });
    expect(animation.currentState).toBe('run');
    animation.update(1 / 60, { grounded: false, verticalVelocity: 4, horizontalSpeed: 0 });
    expect(animation.currentState).toBe('jump');
    animation.update(1 / 60, { grounded: true, verticalVelocity: 0, horizontalSpeed: 0 });
    for (let i = 0; i < 20; i += 1) {
      animation.update(1 / 60, SEATED_UPDATE);
    }
    expect(animation.currentState).toBe('idle');
    expect(player.getPoseOffsetY()).toBe(0);

    player.dispose();
  });

  it('sitting after a jump/landing does not leave stale airborne state after standing', () => {
    const player = new Player();
    const animation = new PlayerAnimation(player, THRESHOLDS);
    animation.update(1 / 60, { grounded: false, verticalVelocity: 5, horizontalSpeed: 0 });
    expect(animation.currentState).toBe('jump');
    sit(animation, 5);
    expect(animation.currentState).toBe('seated');

    stand(animation);
    animation.update(1 / 60, SEATED_UPDATE);
    expect(animation.currentState).toBe('idle');
    expect(player.getPoseOffsetY()).toBe(0);

    // Sit while landing recovery is still active, then stand: no landing pose.
    animation.update(1 / 60, { grounded: false, verticalVelocity: -4, horizontalSpeed: 0 });
    animation.update(1 / 60, { grounded: true, verticalVelocity: 0, horizontalSpeed: 0 });
    expect(animation.currentState).toBe('landing');
    sit(animation, 3);
    stand(animation);
    animation.update(1 / 60, SEATED_UPDATE);
    expect(animation.currentState).toBe('idle');
    expect(Math.abs(player.legL.rotation.x)).toBeLessThan(0.05);
    expect(Math.abs(player.upperBody.rotation.x)).toBeLessThan(0.1);

    player.dispose();
  });

  it('repeated sit/stand cycles are identical and leave no residual deformation', () => {
    const player = new Player();
    const animation = new PlayerAnimation(player, THRESHOLDS);
    player.setTransform(0, 0, 0, 0, 0);

    let reference: ReturnType<typeof seatedSnapshot> | null = null;
    for (let cycle = 0; cycle < 6; cycle += 1) {
      sit(animation, 15);
      const snap = seatedSnapshot(player);
      if (!reference) reference = snap;
      expect(snap.offset).toBeCloseTo(reference.offset, 8);
      expect(snap.characterY).toBeCloseTo(reference.characterY, 8);
      expect(snap.upperX).toBeCloseTo(reference.upperX, 8);
      expect(snap.upperZ).toBeCloseTo(reference.upperZ, 8);
      expect(snap.legLX).toBeCloseTo(reference.legLX, 8);
      expect(snap.legRX).toBeCloseTo(reference.legRX, 8);
      expect(snap.legLZ).toBeCloseTo(reference.legLZ, 8);
      expect(snap.legRZ).toBeCloseTo(reference.legRZ, 8);
      expect(snap.shinLX).toBeCloseTo(reference.shinLX, 8);
      expect(snap.shinRX).toBeCloseTo(reference.shinRX, 8);
      expect(snap.footLX).toBeCloseTo(reference.footLX, 8);
      expect(snap.footRX).toBeCloseTo(reference.footRX, 8);
      expect(snap.armLX).toBeCloseTo(reference.armLX, 8);
      expect(snap.armRX).toBeCloseTo(reference.armRX, 8);
      expect(snap.armLZ).toBeCloseTo(reference.armLZ, 8);
      expect(snap.armRZ).toBeCloseTo(reference.armRZ, 8);
      expect(snap.forearmLX).toBeCloseTo(reference.forearmLX, 8);
      expect(snap.forearmRX).toBeCloseTo(reference.forearmRX, 8);

      // Walk briefly between cycles to exercise the transition both ways.
      stand(animation);
      expect(player.getPoseOffsetY()).toBe(0);
      expect(player.character.position.y).toBeCloseTo(0, 8);
      expect(player.legL.rotation.x).toBeCloseTo(0, 8);
      expect(player.legL.rotation.z).toBeCloseTo(0, 8);
      expect(player.legR.rotation.z).toBeCloseTo(0, 8);
      expect(player.shinL.rotation.x).toBeCloseTo(0, 8);
      expect(player.armL.rotation.x).toBeGreaterThan(0.0);
      expect(player.armL.rotation.x).toBeLessThan(0.16);
      expect(player.armL.rotation.z).toBeCloseTo(-0.06, 6);
      expect(player.armR.rotation.z).toBeCloseTo(0.06, 6);
      animation.update(1 / 60, { grounded: true, verticalVelocity: 0, horizontalSpeed: 4.2 });
      expect(animation.currentState).toBe('walk');
      animation.update(1 / 60, SEATED_UPDATE);
      expect(animation.currentState).toBe('idle');
    }

    player.dispose();
  });

  it('anchors the seated pose to elevated surfaces (sidewalk/pavement height)', () => {
    const player = new Player();
    const animation = new PlayerAnimation(player, THRESHOLDS);
    player.setTransform(10, 3.12, -5, 1.2, 3.0);
    sit(animation, 5);
    expect(player.object3D.position.y).toBe(3.0);
    // `character` is a child of the root (which sits on the ground surface),
    // so its local Y is heightAboveGround + pose offset.
    expect(player.character.position.y).toBeCloseTo(0.12 - SEATED_HIP_DROP, 6);
    player.object3D.updateMatrixWorld(true);
    const seatedFoot = player.footL.getWorldPosition(new Vector3());
    expect(seatedFoot.y).toBeGreaterThan(3.12);
    expect(seatedFoot.y).toBeLessThan(3.12 + 0.25);

    // Standing restores the walkable height exactly (no leftover drop).
    stand(animation);
    expect(player.character.position.y).toBeCloseTo(0.12, 6);
    player.setTransform(10, 3.0, -5, 1.2, 3.0);
    expect(player.character.position.y).toBeCloseTo(0, 6);
    expect(player.getPoseOffsetY()).toBe(0);

    player.dispose();
  });
});
