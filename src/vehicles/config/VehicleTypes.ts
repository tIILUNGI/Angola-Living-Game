export type VehicleState = 'parked' | 'entering' | 'driving' | 'braking' | 'reversing' | 'exiting' | 'disabled';

export type VehicleCategory = 'sedan' | 'suv' | 'sports' | 'taxi' | 'wawa' | 'bus' | 'truck' | 'motorcycle';

export type VehicleDamageState = 'pristine' | 'minorDamage' | 'moderateDamage' | 'severeDamage' | 'disabled';

export interface VehicleDamageProfile {
  /** Damage multiplier for frontal impacts. */
  readonly front: number;
  /** Damage multiplier for rear impacts. */
  readonly rear: number;
  /** Damage multiplier for side impacts. */
  readonly side: number;
}

/**
 * Vehicle configuration. The first block is the legacy (Stage 5.1) contract and
 * stays required so existing configs/tests keep working; the Stage 5.3 handling
 * fields are optional and resolved with category-aware defaults by
 * `resolveVehicleConfig`.
 */
export interface VehicleConfig {
  id: string;
  name: string;
  width: number;
  length: number;
  height: number;
  wheelRadius: number;
  wheelBase: number;
  maxSpeedKmh: number;
  acceleration: number; // m/s^2 at low speed (legacy field)
  brakeDecel: number; // m/s^2
  reverseMaxKmh: number;
  friction: number; // legacy coasting deceleration hint (m/s^2)
  steeringRate: number; // rad/s at low speed
  maxSteer: number; // rad
  color: number;

  // --- Stage 5.3 handling / damage configuration (all optional) ---
  readonly category?: VehicleCategory;
  readonly massKg?: number;
  readonly powerKw?: number;
  readonly dragCoefficient?: number;
  readonly frontalArea?: number;
  readonly rollingResistance?: number;
  readonly engineBraking?: number;
  readonly maxLateralGrip?: number;
  readonly frontGrip?: number;
  readonly rearGrip?: number;
  /** Rear lateral grip multiplier while the handbrake is held. */
  readonly driftGrip?: number;
  readonly handbrakeDecel?: number;
  /** Extra yaw assist while drifting with the handbrake (rad/s^2 at full steer). */
  readonly handbrakeYawAssist?: number;
  readonly steeringSpeedFalloff?: number;
  readonly steeringReturnRate?: number;
  readonly centerOfMassHeight?: number;
  readonly yawInertiaFactor?: number;
  /** Structural integrity in damage points (impact speed weighted). */
  readonly structuralStrength?: number;
  /** Minimum impact speed (m/s) that registers damage. */
  readonly damageThreshold?: number;
  readonly damageProfile?: VehicleDamageProfile;
  readonly reverseAcceleration?: number;
  readonly idleRpm?: number;
  readonly maxRpm?: number;
}

export interface VehicleInput {
  throttle: number; // -1..1
  steer: number; // -1..1
  brake: boolean;
  handbrake: boolean;
}

/** Functional condition derived from the damage system. */
export interface VehicleCondition {
  /** Engine power multiplier 0..1. */
  readonly power: number;
  /** Lateral grip multiplier 0..1. */
  readonly grip: number;
  /** Braking efficiency multiplier 0..1. */
  readonly brakes: number;
  /** Constant steering pull (rad/s^2 yaw bias) caused by bent suspension. */
  readonly steeringPull: number;
  /** Steering wobble amplitude at speed (rad). */
  readonly steeringWobble: number;
  /** Engine stalled / immobilized: throttle is ignored. */
  readonly engineDisabled: boolean;
}

export const NEUTRAL_VEHICLE_CONDITION: VehicleCondition = {
  power: 1,
  grip: 1,
  brakes: 1,
  steeringPull: 0,
  steeringWobble: 0,
  engineDisabled: false,
};
