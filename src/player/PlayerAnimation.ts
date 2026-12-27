import type { Group } from 'three';
import { PLAYER_HIP_HEIGHT, type Player } from './Player';

export type PlayerAnimationState = 'idle' | 'walk' | 'run' | 'jump' | 'fall' | 'landing';

export interface AnimationThresholds {
  readonly idleSpeedThreshold: number;
  readonly runSpeedThreshold: number;
}

export interface AnimationUpdate {
  readonly grounded: boolean;
  readonly verticalVelocity: number;
  readonly horizontalSpeed: number;
}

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

function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function setLimb(group: Group, rotationX: number, rotationZ = 0, rotationY = 0): void {
  group.rotation.x = rotationX;
  group.rotation.z = rotationZ;
  group.rotation.y = rotationY;
}

/**
 * Procedural animation for the placeholder humanoid.
 * Supports idle, walk, run, jump, fall and a short landing recovery.
 */
export class PlayerAnimation {
  private readonly player: Player;
  private readonly thresholds: AnimationThresholds;
  private state: PlayerAnimationState = 'idle';
  private phase = 0;
  private clock = 0;
  private landingTimer = 0;
  private wasGrounded = true;

  public constructor(player: Player, thresholds: AnimationThresholds) {
    this.player = player;
    this.thresholds = thresholds;
    this.applyPose(0);
  }

  public get currentState(): PlayerAnimationState {
    return this.state;
  }

  public update(deltaSeconds: number, update: AnimationUpdate): void {
    const dt = Math.max(0, deltaSeconds);
    this.clock += dt;

    const base = resolveAnimationState(
      update.grounded,
      update.verticalVelocity,
      update.horizontalSpeed,
      this.thresholds,
    );

    // Detect landing impact.
    if (!this.wasGrounded && update.grounded) {
      this.landingTimer = 0.18;
    }
    this.wasGrounded = update.grounded;

    if (this.landingTimer > 0) {
      this.landingTimer = Math.max(0, this.landingTimer - dt);
      // Landing takes precedence over idle/walk when very recent, but allow movement blend.
      this.state = this.landingTimer > 0.04 && update.horizontalSpeed < 1.0 ? 'landing' : base;
    } else {
      this.state = base;
    }

    const locomotionSpeed = this.state === 'run' ? 11.5 : this.state === 'walk' ? 8.5 : 0;
    if (locomotionSpeed > 0) {
      this.phase += dt * locomotionSpeed;
    }

    this.applyPose(dt);
  }

  private applyPose(_dt: number): void {
    const p = this.player;
    const walkSwing = Math.sin(this.phase);
    const walkSwing2 = Math.sin(this.phase + Math.PI);
    const bounce = Math.abs(Math.cos(this.phase));

    switch (this.state) {
      case 'idle': {
        const breathe = Math.sin(this.clock * 2.0);
        p.upperBody.position.y = PLAYER_HIP_HEIGHT + breathe * 0.01;
        p.upperBody.rotation.x = 0.02;
        p.upperBody.rotation.z = Math.sin(this.clock * 1.2) * 0.01;
        p.upperBody.rotation.y = 0;
        setLimb(p.legL, 0, 0);
        setLimb(p.legR, 0, 0);
        setLimb(p.shinL, 0);
        setLimb(p.shinR, 0);
        setLimb(p.footL, 0);
        setLimb(p.footR, 0);
        setLimb(p.armL, 0.08 + breathe * 0.03, -0.06);
        setLimb(p.armR, 0.08 - breathe * 0.03, 0.06);
        setLimb(p.forearmL, -0.18);
        setLimb(p.forearmR, -0.18);
        break;
      }
      case 'walk': {
        p.upperBody.position.y = PLAYER_HIP_HEIGHT + bounce * 0.02;
        p.upperBody.rotation.x = 0.06;
        p.upperBody.rotation.z = walkSwing * 0.025;
        p.upperBody.rotation.y = walkSwing * -0.03;
        // Legs (contralateral)
        setLimb(p.legL, walkSwing * 0.55, 0);
        setLimb(p.legR, walkSwing2 * 0.55, 0);
        setLimb(p.shinL, Math.max(0, -walkSwing) * 0.55);
        setLimb(p.shinR, Math.max(0, -walkSwing2) * 0.55);
        setLimb(p.footL, walkSwing * -0.1);
        setLimb(p.footR, walkSwing2 * -0.1);
        // Arms opposite to legs
        setLimb(p.armL, walkSwing2 * 0.38, -0.05);
        setLimb(p.armR, walkSwing * 0.38, 0.05);
        setLimb(p.forearmL, -0.28 + Math.max(0, walkSwing2) * -0.15);
        setLimb(p.forearmR, -0.28 + Math.max(0, walkSwing) * -0.15);
        break;
      }
      case 'run': {
        p.upperBody.position.y = PLAYER_HIP_HEIGHT + bounce * 0.04;
        p.upperBody.rotation.x = 0.16;
        p.upperBody.rotation.z = walkSwing * 0.04;
        p.upperBody.rotation.y = walkSwing * -0.05;
        setLimb(p.legL, walkSwing * 0.85, 0);
        setLimb(p.legR, walkSwing2 * 0.85, 0);
        setLimb(p.shinL, 0.25 + Math.max(0, -walkSwing) * 0.75);
        setLimb(p.shinR, 0.25 + Math.max(0, -walkSwing2) * 0.75);
        setLimb(p.footL, walkSwing * -0.15);
        setLimb(p.footR, walkSwing2 * -0.15);
        setLimb(p.armL, walkSwing2 * 0.75, -0.1);
        setLimb(p.armR, walkSwing * 0.75, 0.1);
        setLimb(p.forearmL, -0.75);
        setLimb(p.forearmR, -0.75);
        break;
      }
      case 'jump': {
        p.upperBody.position.y = PLAYER_HIP_HEIGHT;
        p.upperBody.rotation.x = 0.04;
        p.upperBody.rotation.z = 0;
        p.upperBody.rotation.y = 0;
        setLimb(p.legL, -0.35, 0);
        setLimb(p.legR, 0.2, 0);
        setLimb(p.shinL, 0.35);
        setLimb(p.shinR, 0.15);
        setLimb(p.footL, 0.15);
        setLimb(p.footR, -0.05);
        setLimb(p.armL, -0.9, -0.25);
        setLimb(p.armR, -0.9, 0.25);
        setLimb(p.forearmL, -0.2);
        setLimb(p.forearmR, -0.2);
        break;
      }
      case 'fall': {
        p.upperBody.position.y = PLAYER_HIP_HEIGHT;
        p.upperBody.rotation.x = -0.03;
        p.upperBody.rotation.z = 0;
        p.upperBody.rotation.y = 0;
        setLimb(p.legL, 0.2, -0.04);
        setLimb(p.legR, -0.12, 0.04);
        setLimb(p.shinL, 0.18);
        setLimb(p.shinR, 0.12);
        setLimb(p.footL, 0.18);
        setLimb(p.footR, 0.1);
        setLimb(p.armL, -0.35, -0.55);
        setLimb(p.armR, -0.35, 0.55);
        setLimb(p.forearmL, -0.15);
        setLimb(p.forearmR, -0.15);
        break;
      }
      case 'landing': {
        const t = clamp01(this.landingTimer / 0.18);
        const compress = t * 0.08;
        p.upperBody.position.y = PLAYER_HIP_HEIGHT - compress;
        p.upperBody.rotation.x = lerp(0.06, 0.16, t);
        p.upperBody.rotation.z = 0;
        p.upperBody.rotation.y = 0;
        setLimb(p.legL, lerp(0.05, 0.25, t), 0);
        setLimb(p.legR, lerp(-0.05, 0.18, t), 0);
        setLimb(p.shinL, lerp(0.05, 0.35, t));
        setLimb(p.shinR, lerp(0.05, 0.28, t));
        setLimb(p.footL, lerp(0, -0.08, t));
        setLimb(p.footR, lerp(0, -0.06, t));
        setLimb(p.armL, lerp(0.1, -0.25, t), lerp(-0.06, -0.2, t));
        setLimb(p.armR, lerp(0.1, -0.25, t), lerp(0.06, 0.2, t));
        setLimb(p.forearmL, -0.25);
        setLimb(p.forearmR, -0.25);
        break;
      }
    }
  }
}
