import type { NPCActivityKind, NPCBehaviorState, NPCMood } from './NPCTypes';
import type { NPCRig } from './NPCRig';

export interface NPCAnimationMetrics {
  readonly horizontalSpeed: number;
  readonly state: NPCBehaviorState;
  readonly activity?: NPCActivityKind | null;
  readonly mood?: NPCMood;
  /** Local head look yaw offset (radians), already relative to body facing. */
  readonly lookYaw?: number;
  /** Local head look pitch offset (radians). */
  readonly lookPitch?: number;
  /** 0-1 extra gesture emphasis. */
  readonly gesture?: number;
  /** Stage 5.3: vehicle-threat overlay pose (startle / dodge / recover). */
  readonly reaction?: 'startle' | 'dodge' | 'recover' | null;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}
function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export class NPCAnimation {
  private readonly rig: NPCRig;
  private phase = Math.random() * Math.PI * 2;
  private idlePhase = Math.random() * Math.PI * 2;
  private blend = 0;
  private gesturePhase = Math.random() * Math.PI * 2;
  private lookYaw = 0;
  private lookPitch = 0;
  private gestureAmt = 0;

  public constructor(rig: NPCRig) {
    this.rig = rig;
  }

  public update(dt: number, metrics: NPCAnimationMetrics): void {
    const d = Math.min(0.05, Math.max(0, dt));
    this.idlePhase += d * 1.4;
    this.gesturePhase += d * 0.9;
    const speed = Math.max(0, metrics.horizontalSpeed);
    const reaction = metrics.reaction ?? null;
    const moving = reaction === 'dodge' || metrics.state === 'walking' || metrics.state === 'wandering';
    const targetBlend = moving ? clamp01(speed / 1.1) : 0;
    const k = 1 - Math.exp(-8 * d);
    this.blend += (targetBlend - this.blend) * k;

    if (reaction === 'dodge') {
      this.phase += d * (8.5 + speed * 2.2);
    } else if (moving) {
      this.phase += d * (4.2 + speed * 2.8);
    } else {
      this.phase += d * 0.7;
    }

    const walk = this.blend;
    const swing = Math.sin(this.phase) * 0.58 * walk;
    const counter = Math.sin(this.phase) * 0.32 * walk;
    const bob = Math.abs(Math.sin(this.phase * 2)) * 0.018 * walk;
    const breathe = Math.sin(this.idlePhase) * 0.012;
    const lookTargetYaw = clamp(metrics.lookYaw ?? 0, -1.1, 1.1);
    const lookTargetPitch = clamp(metrics.lookPitch ?? 0, -0.45, 0.45);
    const gestureTarget = clamp01(metrics.gesture ?? 0);
    const lookK = 1 - Math.exp(-6 * d);
    this.lookYaw += (lookTargetYaw - this.lookYaw) * lookK;
    this.lookPitch += (lookTargetPitch - this.lookPitch) * lookK;
    this.gestureAmt += (gestureTarget - this.gestureAmt) * lookK;

    // Reset base pose
    this.rig.setPoseOffsetY(bob);
    this.rig.torso.rotation.set(0, 0, 0);
    this.rig.head.rotation.set(0, 0, 0);
    this.rig.hips.rotation.set(0, 0, 0);
    this.rig.armL.rotation.set(0, 0, 0);
    this.rig.armR.rotation.set(0, 0, 0);
    this.rig.legL.rotation.set(0, 0, 0);
    this.rig.legR.rotation.set(0, 0, 0);
    this.rig.forearmL.rotation.set(0, 0, 0);
    this.rig.forearmR.rotation.set(0, 0, 0);
    this.rig.shinL.rotation.set(0, 0, 0);
    this.rig.shinR.rotation.set(0, 0, 0);

    // Stage 5.3: vehicle-threat overlay poses (override every routine pose).
    if (reaction === 'startle') {
      // Flinch: lean back, arms fly up, knees bend, head snaps toward the car.
      this.rig.setPoseOffsetY(-0.03);
      this.rig.torso.rotation.x = -0.17;
      this.rig.head.rotation.x = -0.14 + this.lookPitch * 0.4;
      this.rig.head.rotation.y = this.lookYaw * 0.7;
      this.rig.armL.rotation.x = -1.05;
      this.rig.armR.rotation.x = -1.15;
      this.rig.armL.rotation.z = 0.5;
      this.rig.armR.rotation.z = -0.5;
      this.rig.forearmL.rotation.x = -1.15;
      this.rig.forearmR.rotation.x = -1.2;
      this.rig.legL.rotation.x = -0.16;
      this.rig.legR.rotation.x = 0.1;
      this.rig.shinL.rotation.x = 0.3;
      this.rig.shinR.rotation.x = 0.2;
      this.rig.setProp('none');
      return;
    }
    if (reaction === 'dodge') {
      // Crouched protective sprint to the side: quick steps, arms shielding the head.
      const step = Math.sin(this.phase) * 0.72;
      this.rig.setPoseOffsetY(-0.06 + Math.abs(Math.sin(this.phase * 2)) * 0.022);
      this.rig.legL.rotation.x = step;
      this.rig.legR.rotation.x = -step;
      this.rig.shinL.rotation.x = Math.max(0, -Math.sin(this.phase) * 0.7);
      this.rig.shinR.rotation.x = Math.max(0, Math.sin(this.phase) * 0.7);
      this.rig.torso.rotation.x = 0.26;
      this.rig.torso.rotation.y = Math.sin(this.phase) * 0.08;
      this.rig.head.rotation.x = -0.1;
      this.rig.armL.rotation.x = -0.95 + step * 0.22;
      this.rig.armR.rotation.x = -0.95 - step * 0.22;
      this.rig.armL.rotation.z = 0.34;
      this.rig.armR.rotation.z = -0.34;
      this.rig.forearmL.rotation.x = -1.35;
      this.rig.forearmR.rotation.x = -1.35;
      this.rig.setProp('none');
      return;
    }
    if (reaction === 'recover') {
      // Bent over, hands on knees, catching breath and looking around.
      this.rig.setPoseOffsetY(-0.07 + breathe * 0.6);
      this.rig.torso.rotation.x = 0.34 + breathe * 0.25;
      this.rig.head.rotation.x = 0.08 + this.lookPitch * 0.4;
      this.rig.head.rotation.y = this.lookYaw * 0.6 + Math.sin(this.idlePhase * 0.45) * 0.12;
      this.rig.armL.rotation.x = -0.38;
      this.rig.armR.rotation.x = -0.38;
      this.rig.armL.rotation.z = 0.12;
      this.rig.armR.rotation.z = -0.12;
      this.rig.forearmL.rotation.x = -0.18;
      this.rig.forearmR.rotation.x = -0.18;
      this.rig.legL.rotation.x = -0.14;
      this.rig.legR.rotation.x = -0.14;
      this.rig.shinL.rotation.x = 0.26;
      this.rig.shinR.rotation.x = 0.26;
      this.rig.setProp('none');
      return;
    }

    if (metrics.state === 'sitting') {
      this.rig.setPoseOffsetY(-0.28);
      this.rig.legL.rotation.x = -1.35;
      this.rig.legR.rotation.x = -1.35;
      this.rig.shinL.rotation.x = 1.25;
      this.rig.shinR.rotation.x = 1.25;
      this.rig.armL.rotation.x = -0.28;
      this.rig.armR.rotation.x = -0.28;
      this.rig.forearmL.rotation.x = -0.35;
      this.rig.forearmR.rotation.x = -0.35;
      this.rig.torso.rotation.x = -0.06 + breathe * 0.3;
      this.rig.head.rotation.y = Math.sin(this.idlePhase * 0.35) * 0.18 + this.lookYaw * 0.5;
      this.rig.head.rotation.x = Math.sin(this.idlePhase * 0.2) * 0.03 + this.lookPitch * 0.4;
      this.rig.torso.rotation.y += this.lookYaw * 0.08;
      return;
    }

    if (metrics.state === 'talking') {
      const talk = Math.sin(this.gesturePhase * 2.2);
      this.rig.head.rotation.y = Math.sin(this.idlePhase * 0.5) * 0.2 + this.lookYaw * 0.6;
      this.rig.head.rotation.x = -0.02 + Math.sin(this.idlePhase * 0.8) * 0.03 + this.lookPitch * 0.4;
      this.rig.torso.rotation.y = Math.sin(this.gesturePhase * 0.6) * 0.06 + this.lookYaw * 0.12;
      this.rig.armL.rotation.x = -0.35 - this.gestureAmt * 0.05;
      this.rig.armR.rotation.x = -0.45 + talk * (0.12 + this.gestureAmt * 0.08);
      this.rig.armR.rotation.z = -0.12;
      this.rig.forearmL.rotation.x = -0.55;
      this.rig.forearmR.rotation.x = -0.65 + Math.max(0, talk) * (0.25 + this.gestureAmt * 0.1);
      return;
    }

    if (metrics.state === 'queueing') {
      this.rig.head.rotation.y = Math.sin(this.idlePhase * 0.25) * 0.12 + this.lookYaw * 0.4;
      this.rig.head.rotation.x = this.lookPitch * 0.3;
      this.rig.torso.rotation.x = 0.01 + breathe * 0.15;
      this.rig.torso.rotation.y += this.lookYaw * 0.05;
      this.rig.armL.rotation.x = -0.12;
      this.rig.armR.rotation.x = -0.12;
      this.rig.forearmL.rotation.x = -0.28;
      this.rig.forearmR.rotation.x = -0.28;
      return;
    }

    if (metrics.state === 'shopping') {
      const pick = Math.sin(this.gesturePhase * 1.8);
      this.rig.head.rotation.y = Math.sin(this.idlePhase * 0.4) * 0.18 + this.lookYaw * 0.35;
      this.rig.head.rotation.x = 0.08 + this.lookPitch * 0.3;
      this.rig.torso.rotation.x = 0.04;
      this.rig.armR.rotation.x = -0.55 + pick * 0.1;
      this.rig.forearmR.rotation.x = -0.75;
      this.rig.armL.rotation.x = -0.2;
      this.rig.forearmL.rotation.x = -0.35;
      return;
    }

    // Activity-specific poses (override idle/waiting/observing)
    if (metrics.activity === 'phone') {
      this.rig.head.rotation.y = this.lookYaw * 0.2;
      this.rig.head.rotation.x = 0.35 + Math.sin(this.idlePhase * 0.3) * 0.02 + this.lookPitch * 0.2;
      this.rig.torso.rotation.x = 0.05;
      this.rig.armR.rotation.x = -0.95;
      this.rig.armL.rotation.x = -0.25;
      this.rig.forearmR.rotation.x = -1.15;
      this.rig.forearmL.rotation.x = -0.35;
      this.rig.armR.rotation.z = -0.15;
      this.rig.setProp('phone');
      return;
    }
    if (metrics.activity === 'reading') {
      this.rig.head.rotation.y = this.lookYaw * 0.15;
      this.rig.head.rotation.x = 0.28 + Math.sin(this.idlePhase * 0.2) * 0.015 + this.lookPitch * 0.15;
      this.rig.torso.rotation.x = 0.06;
      this.rig.armL.rotation.x = -0.75;
      this.rig.armR.rotation.x = -0.75;
      this.rig.forearmL.rotation.x = -0.95;
      this.rig.forearmR.rotation.x = -0.95;
      this.rig.armL.rotation.z = 0.08;
      this.rig.armR.rotation.z = -0.08;
      this.rig.setProp('book');
      return;
    }
    if (metrics.activity === 'eating_drinking') {
      const sip = Math.max(0, Math.sin(this.gesturePhase * 1.2));
      this.rig.head.rotation.y = this.lookYaw * 0.2;
      this.rig.head.rotation.x = -0.05 + sip * -0.05 + this.lookPitch * 0.2;
      this.rig.torso.rotation.x = 0.03;
      this.rig.armR.rotation.x = -0.75 - sip * 0.45;
      this.rig.forearmR.rotation.x = -1.1 - sip * 0.35;
      this.rig.armL.rotation.x = -0.25;
      this.rig.forearmL.rotation.x = -0.35;
      this.rig.setProp('cup');
      return;
    }
    if (metrics.activity === 'working') {
      const work = Math.sin(this.gesturePhase * 1.6);
      this.rig.head.rotation.y = Math.sin(this.idlePhase * 0.4) * 0.18 + this.lookYaw * 0.4;
      this.rig.head.rotation.x = 0.05 + this.lookPitch * 0.2;
      this.rig.torso.rotation.y = work * 0.05;
      this.rig.armR.rotation.x = -0.45 + work * 0.15;
      this.rig.armL.rotation.x = -0.35 - work * 0.1;
      this.rig.forearmR.rotation.x = -0.65;
      this.rig.forearmL.rotation.x = -0.55;
      this.rig.setProp('none');
      return;
    }

    // Walk / idle locomotion
    this.rig.legL.rotation.x = swing;
    this.rig.legR.rotation.x = -swing;
    this.rig.shinL.rotation.x = Math.max(0, -Math.sin(this.phase) * 0.55 * walk);
    this.rig.shinR.rotation.x = Math.max(0, Math.sin(this.phase) * 0.55 * walk);
    this.rig.armL.rotation.x = -counter;
    this.rig.armR.rotation.x = counter;
    this.rig.forearmL.rotation.x = -0.18 - Math.max(0, counter) * 0.35;
    this.rig.forearmR.rotation.x = -0.18 - Math.max(0, -counter) * 0.35;
    this.rig.torso.rotation.y = Math.sin(this.phase) * 0.05 * walk;
    this.rig.torso.rotation.x = 0.02 + breathe * 0.2;
    this.rig.hips.rotation.y = Math.sin(this.phase) * 0.03 * walk;

    if (metrics.state === 'observing') {
      this.rig.head.rotation.y = Math.sin(this.idlePhase * 0.6) * 0.55;
      this.rig.head.rotation.x = Math.sin(this.idlePhase * 0.35) * 0.06;
      this.rig.armL.rotation.x = -0.18;
      this.rig.armR.rotation.x = -0.18;
      this.rig.armL.rotation.z = 0.05;
      this.rig.armR.rotation.z = -0.05;
      this.rig.forearmL.rotation.x = -0.35;
      this.rig.forearmR.rotation.x = -0.35;
    } else if (metrics.state === 'waiting') {
      this.rig.head.rotation.y = Math.sin(this.idlePhase * 0.45) * 0.25;
      this.rig.armL.rotation.x = -0.1 + Math.sin(this.gesturePhase) * 0.02;
      this.rig.armR.rotation.x = -0.1 - Math.sin(this.gesturePhase) * 0.02;
      this.rig.forearmL.rotation.x = -0.25;
      this.rig.forearmR.rotation.x = -0.25;
    } else {
      // idle / wandering subtle look and breathing
      this.rig.head.rotation.y = Math.sin(this.idlePhase * 0.28) * 0.14 * (1 - walk);
      this.rig.head.rotation.x = Math.sin(this.idlePhase * 0.22) * 0.03 * (1 - walk);
      this.rig.armL.rotation.z = 0.02 * (1 - walk);
      this.rig.armR.rotation.z = -0.02 * (1 - walk);
    }

    // Contextual look overlay (smoothed). Applied to non-sitting states.
    const lookMul = metrics.state === 'observing' ? 1.0 : 0.7;
    this.rig.head.rotation.y += this.lookYaw * lookMul;
    this.rig.head.rotation.x += this.lookPitch * lookMul;
    this.rig.torso.rotation.y += this.lookYaw * 0.08 * lookMul;
    if (this.gestureAmt > 0.01 && (metrics.state === 'waiting' || metrics.state === 'idle')) {
      this.rig.armR.rotation.x += -0.08 * this.gestureAmt;
      this.rig.forearmR.rotation.x += -0.12 * this.gestureAmt;
    }

    // Visible activity props (shared meshes, toggled only)
    this.rig.setProp('none');
  }
}
