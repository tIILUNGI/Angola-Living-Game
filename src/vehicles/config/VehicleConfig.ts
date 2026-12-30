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
  sedan: {
    massKg: 1400,
    powerKw: 110,
    dragCoefficient: 0.3,
    frontalArea: 2.2,
    rollingResistance: 0.014,
    engineBraking: 0.8,
    maxLateralGrip: 1.08,
    frontGrip: 1,
    rearGrip: 1,
    driftGrip: 0.38,
    handbrakeDecel: 7.2,
    handbrakeYawAssist: 1.15,
    steeringSpeedFalloff: 0.68,
    steeringReturnRate: 5.2,
    centerOfMassHeight: 0.52,
    yawInertiaFactor: 1,
    structuralStrength: 100,
    damageThreshold: 2.2,
    reverseAcceleration: 2.6,
    idleRpm: 820,
    maxRpm: 6500,
  },
  suv: {
    massKg: 1900,
    powerKw: 140,
    dragCoefficient: 0.36,
    frontalArea: 2.75,
    rollingResistance: 0.016,
    engineBraking: 0.95,
    maxLateralGrip: 1.0,
    frontGrip: 0.95,
    rearGrip: 0.98,
    driftGrip: 0.44,
    handbrakeDecel: 7.8,
    handbrakeYawAssist: 0.9,
    steeringSpeedFalloff: 0.72,
    steeringReturnRate: 4.6,
    centerOfMassHeight: 0.68,
    yawInertiaFactor: 1.12,
    structuralStrength: 128,
    damageThreshold: 2.4,
    reverseAcceleration: 2.4,
    idleRpm: 780,
    maxRpm: 5800,
  },
  sports: {
    massKg: 1260,
    powerKw: 230,
    dragCoefficient: 0.27,
    frontalArea: 1.95,
    rollingResistance: 0.013,
    engineBraking: 0.7,
    maxLateralGrip: 1.28,
    frontGrip: 1.05,
    rearGrip: 1.06,
    driftGrip: 0.32,
    handbrakeDecel: 9.5,
    handbrakeYawAssist: 1.45,
    steeringSpeedFalloff: 0.62,
    steeringReturnRate: 5.8,
    centerOfMassHeight: 0.42,
    yawInertiaFactor: 0.92,
    structuralStrength: 82,
    damageThreshold: 2.0,
    reverseAcceleration: 2.8,
    idleRpm: 950,
    maxRpm: 7600,
  },
};

const DEFAULT_DAMAGE_PROFILE: Readonly<Record<VehicleCategory, VehicleDamageProfile>> = {
  sedan: { front: 1, rear: 0.85, side: 0.9 },
  suv: { front: 0.9, rear: 0.85, side: 0.8 },
  sports: { front: 1.05, rear: 0.9, side: 1.0 },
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
