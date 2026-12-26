import type { Group } from 'three';
import { PLAYER_HIP_HEIGHT, type Player } from './Player';

export type PlayerAnimationState = 'idle' | 'walk' | 'run' | 'jump' | 'fall';

export interface AnimationThresholds {
  readonly idleSpeedThreshold: number;
  readonly runSpeedThreshold: number;
}

export interface AnimationUpdate {
  readonly grounded: boolean;
  readonly verticalVelocity: number;
  readonly horizontalSpeed: number;
}

/**
 * Pure mapping from real player physics state to the visual animation state.
 */
export function resolveAnimationState(
  grounded: boolean,
  verticalVelocity: number,
  horizontalSpeed: number,
  thresholds: AnimationThresholds,
): PlayerAnimationState {
  if (!grounded) {
    return verticalVelocity > 0 ? 'jump' : 'fall';
  }
  if (horizontalSpeed <= thresholds.idleSpeedThreshold) {
    return 'idle';
  }
  if (horizontalSpeed >= thresholds.runSpeedThreshold) {
    return 'run';
  }
  return 'walk';
}

function setLimb(group: Group, rotationX: number, rotationZ: number): void {
  group.rotation.x = rotationX;
  group.rotation.z = rotationZ;
}

/**
 * Procedural animation for the placeholder humanoid: idle, walk, run, jump and
 * fall poses are derived from the real movement state.
 */
export class PlayerAnimation {
  private readonly player: Player;
  private readonly thresholds: AnimationThresholds;
  private state: PlayerAnimationState = 'idle';
  private phase = 0;
  private clock = 0;

  public constructor(player: Player, thresholds: AnimationThresholds) {
    this.player = player;
    this.thresholds = thresholds;
    // Apply the initial idle pose immediately.
    this.applyPose();
  }

  public get currentState(): PlayerAnimationState {
    return this.state;
  }

  public update(deltaSeconds: number, update: AnimationUpdate): void {
    const dt = Math.max(0, deltaSeconds);
    this.clock += dt;

    const next = resolveAnimationState(
      update.grounded,
      update.verticalVelocity,
      update.horizontalSpeed,
      this.thresholds,
    );

    if (next !== this.state) {
      const wasLocomotion = this.state === 'walk' || this.state === 'run';
      const isLocomotion = next === 'walk' || next === 'run';
      if (!(wasLocomotion && isLocomotion)) {
        this.phase = 0;
      }
      this.state = next;
    }

    if (this.state === 'walk') {
      this.phase += dt * 7.5;
    } else if (this.state === 'run') {
      this.phase += dt * 11.5;
    }

    this.applyPose();
  }

  private applyPose(): void {
    const p = this.player;

    switch (this.state) {
      case 'idle': {
        const breathe = Math.sin(this.clock * 2.2);
        p.upperBody.position.y = PLAYER_HIP_HEIGHT + breathe * 0.012;
        p.upperBody.rotation.x = 0;
        setLimb(p.legL, 0, 0);
        setLimb(p.legR, 0, 0);
        setLimb(p.armL, breathe * 0.04, -0.07);
        setLimb(p.armR, -breathe * 0.04, 0.07);
        break;
      }
      case 'walk': {
        const swing = Math.sin(this.phase);
        p.upperBody.position.y = PLAYER_HIP_HEIGHT + Math.abs(Math.cos(this.phase)) * 0.025;
        p.upperBody.rotation.x = 0.05;
        setLimb(p.legL, swing * 0.55, 0);
        setLimb(p.legR, -swing * 0.55, 0);
        setLimb(p.armL, -swing * 0.45, -0.05);
        setLimb(p.armR, swing * 0.45, 0.05);
        break;
      }
      case 'run': {
        const swing = Math.sin(this.phase);
        p.upperBody.position.y = PLAYER_HIP_HEIGHT + Math.abs(Math.cos(this.phase)) * 0.05;
        p.upperBody.rotation.x = 0.17;
        setLimb(p.legL, swing * 0.95, 0);
        setLimb(p.legR, -swing * 0.95, 0);
        setLimb(p.armL, -swing * 0.85, -0.08);
        setLimb(p.armR, swing * 0.85, 0.08);
        break;
      }
      case 'jump': {
        p.upperBody.position.y = PLAYER_HIP_HEIGHT;
        p.upperBody.rotation.x = 0.06;
        setLimb(p.legL, -0.5, 0);
        setLimb(p.legR, 0.3, 0);
        setLimb(p.armL, -0.95, -0.3);
        setLimb(p.armR, -0.95, 0.3);
        break;
      }
      case 'fall': {
        p.upperBody.position.y = PLAYER_HIP_HEIGHT;
        p.upperBody.rotation.x = -0.04;
        setLimb(p.legL, 0.25, 0);
        setLimb(p.legR, -0.2, 0);
        setLimb(p.armL, -0.25, -0.85);
        setLimb(p.armR, -0.25, 0.85);
        break;
      }
    }
  }
}
