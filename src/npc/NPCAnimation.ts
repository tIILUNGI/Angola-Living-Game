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

  public constructor(rig: NPCRig) {
    this.rig = rig;
  }

  public update(dt: number, metrics: NPCAnimationMetrics): void {
    const d = Math.min(0.05, Math.max(0, dt));
    this.idlePhase += d * 1.6;
    const speed = Math.max(0, metrics.horizontalSpeed);
    const moving = metrics.state === 'walking' || metrics.state === 'wandering';
    const targetBlend = moving ? clamp01(speed / 1.2) : 0;
    const k = 1 - Math.exp(-10 * d);
    this.blend += (targetBlend - this.blend) * k;

    if (moving) {
      this.phase += d * (4.5 + speed * 2.5);
    } else {
      this.phase += d * 0.8;
    }

    const walk = this.blend;
    const swing = Math.sin(this.phase) * 0.55 * walk;
    const counter = Math.sin(this.phase) * 0.35 * walk;
    const bob = Math.abs(Math.sin(this.phase * 2)) * 0.015 * walk;
    const breathe = Math.sin(this.idlePhase) * 0.01;

    // Reset base pose
    this.rig.setPoseOffsetY(bob);
    this.rig.torso.rotation.set(0, 0, 0);
    this.rig.head.rotation.set(0, 0, 0);
    this.rig.hips.rotation.set(0, 0, 0);
    this.rig.armL.rotation.set(0, 0, 0);
    this.rig.armR.rotation.set(0, 0, 0);
    this.rig.legL.rotation.set(0, 0, 0);
    this.rig.legR.rotation.set(0, 0, 0);

    if (metrics.state === 'sitting') {
      this.rig.setPoseOffsetY(-0.28);
      this.rig.legL.rotation.x = -1.45;
      this.rig.legR.rotation.x = -1.45;
      this.rig.armL.rotation.x = -0.25;
      this.rig.armR.rotation.x = -0.25;
      this.rig.torso.rotation.x = -0.05 + breathe * 0.3;
      this.rig.head.rotation.y = Math.sin(this.idlePhase * 0.4) * 0.15;
      return;
    }

    // Walk / idle locomotion
    this.rig.legL.rotation.x = swing;
    this.rig.legR.rotation.x = -swing;
    this.rig.armL.rotation.x = -counter;
    this.rig.armR.rotation.x = counter;
    this.rig.torso.rotation.y = Math.sin(this.phase) * 0.05 * walk;
    this.rig.torso.rotation.x = breathe * 0.2;

    if (metrics.state === 'observing') {
      this.rig.head.rotation.y = Math.sin(this.idlePhase * 0.7) * 0.55;
      this.rig.head.rotation.x = Math.sin(this.idlePhase * 0.35) * 0.06;
      this.rig.armL.rotation.x = -0.15;
      this.rig.armR.rotation.x = -0.15;
      this.rig.armL.rotation.z = 0.06;
      this.rig.armR.rotation.z = -0.06;
    } else if (metrics.state === 'waiting') {
      this.rig.head.rotation.y = Math.sin(this.idlePhase * 0.45) * 0.2;
      this.rig.armL.rotation.x = -0.08;
      this.rig.armR.rotation.x = -0.08;
    } else {
      // idle / wandering subtle look
      this.rig.head.rotation.y = Math.sin(this.idlePhase * 0.3) * 0.12 * (1 - walk);
    }
  }
}
