import type { NPCBehaviorState } from './NPCTypes';
import type { NPCRig } from './NPCRig';

export interface NPCAnimationMetrics {
  readonly horizontalSpeed: number;
  readonly state: NPCBehaviorState;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export class NPCAnimation {
  private readonly rig: NPCRig;
  private phase = Math.random() * Math.PI * 2;
  private idlePhase = Math.random() * Math.PI * 2;
  private blend = 0;
  private gesturePhase = Math.random() * Math.PI * 2;

  public constructor(rig: NPCRig) {
    this.rig = rig;
  }

  public update(dt: number, metrics: NPCAnimationMetrics): void {
    const d = Math.min(0.05, Math.max(0, dt));
    this.idlePhase += d * 1.4;
    this.gesturePhase += d * 0.9;
    const speed = Math.max(0, metrics.horizontalSpeed);
    const moving = metrics.state === 'walking' || metrics.state === 'wandering';
    const targetBlend = moving ? clamp01(speed / 1.1) : 0;
    const k = 1 - Math.exp(-8 * d);
    this.blend += (targetBlend - this.blend) * k;

    if (moving) {
      this.phase += d * (4.2 + speed * 2.8);
    } else {
      this.phase += d * 0.7;
    }

    const walk = this.blend;
    const swing = Math.sin(this.phase) * 0.58 * walk;
    const counter = Math.sin(this.phase) * 0.32 * walk;
    const bob = Math.abs(Math.sin(this.phase * 2)) * 0.018 * walk;
    const breathe = Math.sin(this.idlePhase) * 0.012;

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
      this.rig.head.rotation.y = Math.sin(this.idlePhase * 0.35) * 0.18;
      this.rig.head.rotation.x = Math.sin(this.idlePhase * 0.2) * 0.03;
      return;
    }

    if (metrics.state === 'talking') {
      const talk = Math.sin(this.gesturePhase * 2.2);
      this.rig.head.rotation.y = Math.sin(this.idlePhase * 0.5) * 0.2;
      this.rig.head.rotation.x = -0.02 + Math.sin(this.idlePhase * 0.8) * 0.03;
      this.rig.torso.rotation.y = Math.sin(this.gesturePhase * 0.6) * 0.06;
      this.rig.armL.rotation.x = -0.35;
      this.rig.armR.rotation.x = -0.45 + talk * 0.12;
      this.rig.armR.rotation.z = -0.12;
      this.rig.forearmL.rotation.x = -0.55;
      this.rig.forearmR.rotation.x = -0.65 + Math.max(0, talk) * 0.25;
      return;
    }

    if (metrics.state === 'queueing') {
      this.rig.head.rotation.y = Math.sin(this.idlePhase * 0.25) * 0.12;
      this.rig.torso.rotation.x = 0.01 + breathe * 0.15;
      this.rig.armL.rotation.x = -0.12;
      this.rig.armR.rotation.x = -0.12;
      this.rig.forearmL.rotation.x = -0.28;
      this.rig.forearmR.rotation.x = -0.28;
      return;
    }

    if (metrics.state === 'shopping') {
      const pick = Math.sin(this.gesturePhase * 1.8);
      this.rig.head.rotation.y = Math.sin(this.idlePhase * 0.4) * 0.18;
      this.rig.head.rotation.x = 0.08;
      this.rig.torso.rotation.x = 0.04;
      this.rig.armR.rotation.x = -0.55 + pick * 0.1;
      this.rig.forearmR.rotation.x = -0.75;
      this.rig.armL.rotation.x = -0.2;
      this.rig.forearmL.rotation.x = -0.35;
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
  }
}
