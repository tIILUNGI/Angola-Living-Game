import type { VehicleCategory, VehicleConfig, VehicleDamageProfile } from './VehicleTypes';

/**
 * Fully resolved handling configuration used by VehiclePhysics. Legacy configs
 * that only implement the Stage 5.1 fields are completed with category-aware
 * defaults, so every vehicle goes through the same physics model.
 */
export interface ResolvedVehicleConfig {
  readonly source: VehicleConfig;
  readonly id: string;
  readonly category: VehicleCategory;
  readonly width: number;
  readonly length: number;
  readonly height: number;
  readonly wheelRadius: number;
  readonly wheelBase: number;
  readonly maxSpeedKmh: number;
  readonly maxSpeed: number; // m/s
  readonly acceleration: number; // m/s^2 at low speed
  readonly brakeDecel: number;
  readonly reverseMaxKmh: number;
  readonly reverseMax: number; // m/s
  readonly reverseAcceleration: number;
  readonly friction: number;
  readonly steeringRate: number;
  readonly maxSteer: number;
  readonly massKg: number;
  readonly powerKw: number;
  readonly dragCoefficient: number;
  readonly frontalArea: number;
  readonly rollingResistance: number;
  readonly engineBraking: number;
  readonly maxLateralGrip: number;
  readonly frontGrip: number;
  readonly rearGrip: number;
  readonly driftGrip: number;
  readonly handbrakeDecel: number;
  readonly handbrakeYawAssist: number;
  readonly steeringSpeedFalloff: number;
  readonly steeringReturnRate: number;
  readonly centerOfMassHeight: number;
  readonly yawInertiaFactor: number;
  readonly structuralStrength: number;
  readonly damageThreshold: number;
  readonly damageProfile: VehicleDamageProfile;
  readonly idleRpm: number;
  readonly maxRpm: number;
  /** Distance from centre of gravity to front axle (m). */
  readonly cogToFront: number;
  /** Distance from centre of gravity to rear axle (m). */
  readonly cogToRear: number;
  /** Yaw moment of inertia (kg m^2). */
  readonly yawInertia: number;
}

interface CategoryDefaults {
  massKg: number;
  powerKw: number;
  dragCoefficient: number;
  frontalArea: number;
  rollingResistance: number;
  engineBraking: number;
  maxLateralGrip: number;
  frontGrip: number;
  rearGrip: number;
  driftGrip: number;
  handbrakeDecel: number;
  handbrakeYawAssist: number;
  steeringSpeedFalloff: number;
  steeringReturnRate: number;
  centerOfMassHeight: number;
  yawInertiaFactor: number;
  structuralStrength: number;
  damageThreshold: number;
  reverseAcceleration: number;
  idleRpm: number;
  maxRpm: number;
}

const CATEGORY_DEFAULTS: Readonly<Record<VehicleCategory, CategoryDefaults>> = {
  sedan: { massKg: 1400, powerKw: 110, dragCoefficient: 0.3, frontalArea: 2.2, rollingResistance: 0.014, engineBraking: 0.8, maxLateralGrip: 1.08, frontGrip: 1, rearGrip: 1, driftGrip: 0.38, handbrakeDecel: 7.2, handbrakeYawAssist: 1.15, steeringSpeedFalloff: 0.68, steeringReturnRate: 5.2, centerOfMassHeight: 0.52, yawInertiaFactor: 1, structuralStrength: 100, damageThreshold: 2.2, reverseAcceleration: 2.6, idleRpm: 820, maxRpm: 6500 },
  suv: { massKg: 1900, powerKw: 140, dragCoefficient: 0.36, frontalArea: 2.75, rollingResistance: 0.016, engineBraking: 0.95, maxLateralGrip: 1.0, frontGrip: 0.95, rearGrip: 0.98, driftGrip: 0.44, handbrakeDecel: 7.8, handbrakeYawAssist: 0.9, steeringSpeedFalloff: 0.72, steeringReturnRate: 4.6, centerOfMassHeight: 0.68, yawInertiaFactor: 1.12, structuralStrength: 128, damageThreshold: 2.4, reverseAcceleration: 2.4, idleRpm: 780, maxRpm: 5800 },
  sports: { massKg: 1260, powerKw: 230, dragCoefficient: 0.27, frontalArea: 1.95, rollingResistance: 0.013, engineBraking: 0.7, maxLateralGrip: 1.28, frontGrip: 1.05, rearGrip: 1.06, driftGrip: 0.32, handbrakeDecel: 9.5, handbrakeYawAssist: 1.45, steeringSpeedFalloff: 0.62, steeringReturnRate: 5.8, centerOfMassHeight: 0.42, yawInertiaFactor: 0.92, structuralStrength: 82, damageThreshold: 2.0, reverseAcceleration: 2.8, idleRpm: 950, maxRpm: 7600 },
  taxi: { massKg: 1420, powerKw: 95, dragCoefficient: 0.31, frontalArea: 2.18, rollingResistance: 0.015, engineBraking: 0.85, maxLateralGrip: 1.02, frontGrip: 0.98, rearGrip: 0.98, driftGrip: 0.42, handbrakeDecel: 6.8, handbrakeYawAssist: 1.0, steeringSpeedFalloff: 0.7, steeringReturnRate: 5.0, centerOfMassHeight: 0.54, yawInertiaFactor: 1.02, structuralStrength: 96, damageThreshold: 2.0, reverseAcceleration: 2.4, idleRpm: 800, maxRpm: 6200 },
  wawa: { massKg: 2850, powerKw: 110, dragCoefficient: 0.38, frontalArea: 3.4, rollingResistance: 0.018, engineBraking: 1.1, maxLateralGrip: 0.92, frontGrip: 0.92, rearGrip: 0.9, driftGrip: 0.5, handbrakeDecel: 5.5, handbrakeYawAssist: 0.6, steeringSpeedFalloff: 0.78, steeringReturnRate: 4.0, centerOfMassHeight: 0.86, yawInertiaFactor: 1.25, structuralStrength: 150, damageThreshold: 2.6, reverseAcceleration: 1.8, idleRpm: 750, maxRpm: 5200 },
  bus: { massKg: 11500, powerKw: 210, dragCoefficient: 0.55, frontalArea: 7.2, rollingResistance: 0.012, engineBraking: 1.5, maxLateralGrip: 0.8, frontGrip: 0.85, rearGrip: 0.8, driftGrip: 0.55, handbrakeDecel: 3.5, handbrakeYawAssist: 0.3, steeringSpeedFalloff: 0.85, steeringReturnRate: 2.8, centerOfMassHeight: 1.15, yawInertiaFactor: 1.7, structuralStrength: 280, damageThreshold: 3.2, reverseAcceleration: 1.0, idleRpm: 650, maxRpm: 3800 },
  truck: { massKg: 6200, powerKw: 170, dragCoefficient: 0.48, frontalArea: 5.8, rollingResistance: 0.014, engineBraking: 1.3, maxLateralGrip: 0.86, frontGrip: 0.88, rearGrip: 0.84, driftGrip: 0.52, handbrakeDecel: 4.2, handbrakeYawAssist: 0.4, steeringSpeedFalloff: 0.82, steeringReturnRate: 3.2, centerOfMassHeight: 1.0, yawInertiaFactor: 1.45, structuralStrength: 220, damageThreshold: 2.9, reverseAcceleration: 1.2, idleRpm: 700, maxRpm: 4200 },
  motorcycle: { massKg: 145, powerKw: 9, dragCoefficient: 0.62, frontalArea: 0.7, rollingResistance: 0.01, engineBraking: 0.6, maxLateralGrip: 1.18, frontGrip: 1.05, rearGrip: 1.0, driftGrip: 0.35, handbrakeDecel: 4.0, handbrakeYawAssist: 0.2, steeringSpeedFalloff: 0.55, steeringReturnRate: 7.0, centerOfMassHeight: 0.55, yawInertiaFactor: 0.55, structuralStrength: 35, damageThreshold: 1.4, reverseAcceleration: 0, idleRpm: 1200, maxRpm: 9000 },
};

const DEFAULT_DAMAGE_PROFILE: Readonly<Record<VehicleCategory, VehicleDamageProfile>> = {
  sedan: { front: 1, rear: 0.85, side: 0.9 },
  suv: { front: 0.9, rear: 0.85, side: 0.8 },
  sports: { front: 1.05, rear: 0.9, side: 1.0 },
  taxi: { front: 1.0, rear: 0.9, side: 0.95 },
  wawa: { front: 0.85, rear: 0.8, side: 0.75 },
  bus: { front: 0.7, rear: 0.7, side: 0.6 },
  truck: { front: 0.75, rear: 0.75, side: 0.65 },
  motorcycle: { front: 1.3, rear: 1.1, side: 1.4 },
};

export function resolveVehicleConfig(config: VehicleConfig): ResolvedVehicleConfig {
  const category = config.category ?? 'sedan';
  const d = CATEGORY_DEFAULTS[category];
  const massKg = config.massKg ?? d.massKg;
  const wheelBase = config.wheelBase;
  const cogToFront = wheelBase * 0.47;
  const cogToRear = wheelBase - cogToFront;
  return {
    source: config,
    id: config.id,
    category,
    width: config.width,
    length: config.length,
    height: config.height,
    wheelRadius: config.wheelRadius,
    wheelBase,
    maxSpeedKmh: config.maxSpeedKmh,
    maxSpeed: config.maxSpeedKmh / 3.6,
    acceleration: config.acceleration,
    brakeDecel: config.brakeDecel,
    reverseMaxKmh: config.reverseMaxKmh,
    reverseMax: config.reverseMaxKmh / 3.6,
    reverseAcceleration: config.reverseAcceleration ?? d.reverseAcceleration,
    friction: config.friction,
    steeringRate: config.steeringRate,
    maxSteer: config.maxSteer,
    massKg,
    powerKw: config.powerKw ?? d.powerKw,
    dragCoefficient: config.dragCoefficient ?? d.dragCoefficient,
    frontalArea: config.frontalArea ?? d.frontalArea,
    rollingResistance: config.rollingResistance ?? d.rollingResistance,
    engineBraking: config.engineBraking ?? d.engineBraking,
    maxLateralGrip: config.maxLateralGrip ?? d.maxLateralGrip,
    frontGrip: config.frontGrip ?? d.frontGrip,
    rearGrip: config.rearGrip ?? d.rearGrip,
    driftGrip: config.driftGrip ?? d.driftGrip,
    handbrakeDecel: config.handbrakeDecel ?? d.handbrakeDecel,
    handbrakeYawAssist: config.handbrakeYawAssist ?? d.handbrakeYawAssist,
    steeringSpeedFalloff: config.steeringSpeedFalloff ?? d.steeringSpeedFalloff,
    steeringReturnRate: config.steeringReturnRate ?? d.steeringReturnRate,
    centerOfMassHeight: config.centerOfMassHeight ?? d.centerOfMassHeight,
    yawInertiaFactor: config.yawInertiaFactor ?? d.yawInertiaFactor,
    structuralStrength: config.structuralStrength ?? d.structuralStrength,
    damageThreshold: config.damageThreshold ?? d.damageThreshold,
    damageProfile: config.damageProfile ?? DEFAULT_DAMAGE_PROFILE[category],
    idleRpm: config.idleRpm ?? d.idleRpm,
    maxRpm: config.maxRpm ?? d.maxRpm,
    cogToFront,
    cogToRear,
    yawInertia: massKg * wheelBase * wheelBase * 0.28 * (config.yawInertiaFactor ?? d.yawInertiaFactor),
  };
}
