import type { ResolvedVehicleConfig } from '../config/VehicleConfig';
import type { VehicleCondition, VehicleDamageState } from '../config/VehicleTypes';

export interface VehicleCrush {
  readonly front: number;
  readonly rear: number;
  readonly left: number;
  readonly right: number;
}

export interface VehicleImpactInput {
  /** Closing speed along the contact normal (m/s). */
  readonly speed: number;
  /** Contact normal in the car's local frame (forward, left). */
  readonly localForward: number;
  readonly localLeft: number;
}

export interface VehicleDamageSnapshot {
  readonly state: VehicleDamageState;
  readonly total: number;
  readonly strength: number;
  readonly ratio: number;
  readonly zones: VehicleCrush;
  readonly crush: VehicleCrush;
  readonly condition: VehicleCondition;
}

const ZONE_CRUSH_SCALE = 0.45;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Stage 5.3 modular damage model. Impacts add damage points proportional to the
 * square of the excess closing speed (kinetic-energy-like), vehicle mass and
 * the per-zone damage profile. Damage is accumulated across impacts, mapped to
 * five states and converted into functional penalties (`condition`).
 */
export class VehicleDamage {
  private cfg: ResolvedVehicleConfig;
  private front = 0;
  private rear = 0;
  private left = 0;
  private right = 0;
  private lastImpactSpeed = 0;
  private impactCount = 0;

  public constructor(cfg: ResolvedVehicleConfig) {
    this.cfg = cfg;
  }

  public setConfig(cfg: ResolvedVehicleConfig): void {
    this.cfg = cfg;
  }

  public get total(): number {
    return this.front + this.rear + this.left + this.right;
  }

  public get strength(): number {
    return Math.max(1, this.cfg.structuralStrength);
  }

  public get ratio(): number {
    return clamp(this.total / this.strength, 0, 1.25);
  }

  public getState(): VehicleDamageState {
    const r = this.ratio;
    if (r >= 1) return 'disabled';
    if (r >= 0.62) return 'severeDamage';
    if (r >= 0.3) return 'moderateDamage';
    if (this.total >= 1) return 'minorDamage';
    return 'pristine';
  }

  public getZones(): VehicleCrush {
    return { front: this.front, rear: this.rear, left: this.left, right: this.right };
  }

  /** 0..1 visual crush per zone (reaches 1 when the zone absorbed ~45% of structural strength). */
  public getCrush(): VehicleCrush {
    const scale = this.strength * ZONE_CRUSH_SCALE;
    return {
      front: clamp(this.front / scale, 0, 1),
      rear: clamp(this.rear / scale, 0, 1),
      left: clamp(this.left / scale, 0, 1),
      right: clamp(this.right / scale, 0, 1),
    };
  }

  /**
   * Applies an impact and returns the damage points added (0 when below the
   * threshold). `speed` is the closing speed along the contact normal.
   */
  public applyImpact(impact: VehicleImpactInput): number {
    const cfg = this.cfg;
    const speed = Math.max(0, impact.speed);
    this.lastImpactSpeed = speed;
    const excess = speed - cfg.damageThreshold;
    if (excess <= 0) return 0;

    const massFactor = Math.sqrt(clamp(cfg.massKg / 1400, 0.5, 2.2));
    // Tuned so ~55 km/h frontal sedan impact is moderate, ~90 km/h is severe/disabled.
    const base = 0.34 * massFactor * excess * excess;
    const absF = Math.abs(impact.localForward);
    const absL = Math.abs(impact.localLeft);
    const sum = absF + absL;
    if (sum < 1e-5) return 0;
    const longShare = absF / sum;
    const latShare = absL / sum;
    const prof = cfg.damageProfile;

    let added = 0;
    if (longShare > 0) {
      if (impact.localForward < 0) {
        const d = base * longShare * prof.front;
        this.front += d;
        added += d;
      } else {
        const d = base * longShare * prof.rear;
        this.rear += d;
        added += d;
      }
    }
    if (latShare > 0) {
      const d = base * latShare * prof.side;
      if (impact.localLeft < 0) this.left += d;
      else this.right += d;
      added += d;
    }
    if (added > 0) this.impactCount += 1;
    return added;
  }

  /** Functional condition derived from accumulated damage. */
  public getCondition(): VehicleCondition {
    const state = this.getState();
    const r = clamp(this.ratio, 0, 1);
    const leftShare = clamp(this.left / this.strength, 0, 1);
    const rightShare = clamp(this.right / this.strength, 0, 1);
    return {
      power: state === 'disabled' ? 0 : 1 - 0.58 * r,
      grip: 1 - 0.28 * r,
      brakes: 1 - 0.48 * r,
      // More damage on one side pulls the car toward that side (bent suspension).
      steeringPull: (rightShare - leftShare) * 0.55 + (this.front - this.rear) * 0,
      steeringWobble: 0.075 * r,
      engineDisabled: state === 'disabled',
    };
  }

  public repair(): void {
    this.front = 0;
    this.rear = 0;
    this.left = 0;
    this.right = 0;
    this.lastImpactSpeed = 0;
    this.impactCount = 0;
  }

  public getSnapshot(): VehicleDamageSnapshot {
    return {
      state: this.getState(),
      total: this.total,
      strength: this.strength,
      ratio: this.ratio,
      zones: this.getZones(),
      crush: this.getCrush(),
      condition: this.getCondition(),
    };
  }

  public getImpactCount(): number {
    return this.impactCount;
  }

  public getLastImpactSpeed(): number {
    return this.lastImpactSpeed;
  }
}
