import type { StaticCollisionWorld } from '../../physics/StaticCollisionWorld';
import { resolveVehicleConfig, type ResolvedVehicleConfig } from '../config/VehicleConfig';
import {
  NEUTRAL_VEHICLE_CONDITION,
  type VehicleCondition,
  type VehicleConfig,
  type VehicleInput,
} from '../config/VehicleTypes';
import { getSurfaceProfile, type VehicleSurface } from '../surfaces/VehicleSurface';
import {
  classifyImpact,
  obbAxes,
  obbVsObb,
  resolveObbWorld,
  type ObbContact,
  type VehicleImpact,
  type VehicleObb,
  type VehicleObstacle,
} from './VehicleCollision';

export interface VehiclePose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** Signed longitudinal speed (m/s, negative in reverse). */
  speed: number;
  steerAngle: number;
  /** World-space planar velocity (m/s). */
  vx: number;
  vz: number;
  /** Yaw rate (rad/s, positive turns left). */
  yawRate: number;
  /** Lateral (sliding) velocity in the car frame (m/s, positive to the left). */
  lateralSpeed: number;
  /** Smoothed engine speed (rpm) for HUD/audio. */
  rpm: number;
  /** Tyre slip intensity 0..1 (drift/squeal indicator). */
  slip: number;
  /** Surface under the car at the end of the last update. */
  surface: VehicleSurface;
}

export interface VehiclePhysicsOptions {
  readonly condition?: VehicleCondition;
  /** Other vehicles treated as moving/static OBB obstacles. */
  readonly obstacles?: readonly VehicleObstacle[];
  /** Forces a surface (tests/QA); otherwise sampled from the world surface map. */
  readonly surface?: VehicleSurface;
}

const GRAVITY = 9.81;
const AIR_DENSITY = 1.2;
/** Cornering stiffness per unit normal load (1/rad): tyres saturate near ~0.1 rad. */
const CORNERING_STIFFNESS = 11;
const MAX_SUBSTEP = 1 / 120;
const MAX_YAW_RATE = 3.2;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Stage 5.3 vehicle dynamics: dynamic bicycle model on the XZ plane.
 *
 * - Longitudinal: power-limited acceleration, speed limiter at the configured
 *   top speed, aerodynamic drag, rolling resistance, engine braking and
 *   progressive service/handbrake braking.
 * - Lateral: front/rear axle slip angles with saturating tyre forces (friction
 *   circle per axle), weight transfer under acceleration/braking, low-speed
 *   kinematic blending, handbrake that drops rear grip to drift and recovers
 *   when released. Countersteer works because front tyre force follows the
 *   steering angle.
 * - Collision: OBB vs static world + OBB vs other vehicles, with restitution,
 *   tangential scrub, off-centre yaw impulse and one-shot impact events.
 */
export class VehiclePhysics {
  public readonly pose: VehiclePose;
  public readonly config: ResolvedVehicleConfig;
  private readonly impacts: VehicleImpact[] = [];
  private rpmSmooth: number;
  private time = 0;

  public constructor(config: VehicleConfig, x: number, z: number, yaw = 0, y = 0) {
    this.config = resolveVehicleConfig(config);
    this.rpmSmooth = this.config.idleRpm;
    this.pose = {
      x,
      y,
      z,
      yaw,
      speed: 0,
      steerAngle: 0,
      vx: 0,
      vz: 0,
      yawRate: 0,
      lateralSpeed: 0,
      rpm: this.config.idleRpm,
      slip: 0,
      surface: 'asphalt',
    };
  }

  public update(
    dt: number,
    input: VehicleInput,
    world: StaticCollisionWorld,
    options: VehiclePhysicsOptions = {},
  ): void {
    const clamped = Math.max(0, Math.min(dt, 0.05));
    if (clamped <= 0) return;
    this.impacts.length = 0;
    const condition = options.condition ?? NEUTRAL_VEHICLE_CONDITION;
    const speed = Math.hypot(this.pose.vx, this.pose.vz);
    const steps = Math.max(1, Math.min(8, Math.max(Math.ceil(clamped / MAX_SUBSTEP), Math.ceil((speed * clamped) / 0.4))));
    const stepDt = clamped / steps;
    for (let i = 0; i < steps; i += 1) {
      this.step(stepDt, input, world, condition, options);
    }

    const p = this.pose;
    p.speed = p.vx * Math.sin(p.yaw) + p.vz * Math.cos(p.yaw);
    const latSlip = clamp((Math.abs(p.lateralSpeed) - 0.7) / 3.2, 0, 1);
    const spinSlip = clamp((Math.abs(p.yawRate) * Math.abs(p.lateralSpeed)) / 5.5, 0, 1);
    p.slip = Math.max(latSlip, spinSlip * 0.85);
    this.updateRpm(input);
  }

  /** Impact events produced during the last `update` call. */
  public consumeImpacts(): VehicleImpact[] {
    if (this.impacts.length === 0) return [];
    const out = this.impacts.slice();
    this.impacts.length = 0;
    return out;
  }

  private step(
    dt: number,
    input: VehicleInput,
    world: StaticCollisionWorld,
    cond: VehicleCondition,
    options: VehiclePhysicsOptions,
  ): void {
    const cfg = this.config;
    const p = this.pose;
    this.time += dt;

    const surface = options.surface ?? world.surfaceMap?.sample(p.x, p.z) ?? 'asphalt';
    p.surface = surface;
    const prof = getSurfaceProfile(surface);

    const sinY = Math.sin(p.yaw);
    const cosY = Math.cos(p.yaw);
    let vLong = p.vx * sinY + p.vz * cosY;
    let vLat = p.vx * cosY - p.vz * sinY;

    // ------------------------------------------------------------------
    // Steering: progressive rate, speed-sensitive range, self-centering.
    // ------------------------------------------------------------------
    const speedAbs = Math.abs(vLong);
    const speedSteerLimit = 0.22 + 0.78 / (1 + cfg.steeringSpeedFalloff * Math.pow(speedAbs / 14, 1.45));
    const steerInput = clamp(input.steer, -1, 1);
    const targetSteer = steerInput * cfg.maxSteer * speedSteerLimit;
    const isReturning = Math.abs(targetSteer) < Math.abs(p.steerAngle) * 0.92;
    const steerRate = isReturning ? cfg.steeringReturnRate : cfg.steeringRate;
    p.steerAngle += (targetSteer - p.steerAngle) * (1 - Math.exp(-steerRate * dt));
    const wobble = cond.steeringWobble > 0
      ? Math.sin(this.time * 19) * cond.steeringWobble * clamp(speedAbs / 12, 0, 1)
      : 0;
    const steer = p.steerAngle + wobble;

    // ------------------------------------------------------------------
    // Longitudinal forces.
    // ------------------------------------------------------------------
    const throttle = clamp(input.throttle, -1, 1);
    const handbrake = input.handbrake;
    const engineOff = cond.engineDisabled;

    let brakeDecel = 0;
    if (input.brake || engineOff) {
      brakeDecel = Math.max(brakeDecel, cfg.brakeDecel * cond.brakes * prof.braking);
    }
    if (handbrake) {
      const hb = cfg.handbrakeDecel * (0.55 + 0.45 * prof.braking) * (0.8 + 0.2 * cond.brakes);
      brakeDecel = Math.max(brakeDecel, hb);
    }

    let driveAccel = 0;
    if (!engineOff && !handbrake) {
      if (throttle > 0) {
        if (vLong < -0.25) {
          // Braking while still rolling backwards.
          brakeDecel = Math.max(brakeDecel, cfg.brakeDecel * cond.brakes * prof.braking * throttle);
        } else {
          const powerAccel = (cfg.powerKw * 1000 * 0.85) / (cfg.massKg * Math.max(vLong, 5));
          const limiter = clamp((cfg.maxSpeed - vLong) / (cfg.maxSpeed * 0.04), 0, 1);
          driveAccel = Math.min(cfg.acceleration, powerAccel) * throttle * limiter * cond.power;
        }
      } else if (throttle < 0) {
        if (vLong > 0.25) {
          // Service braking while rolling forwards.
          brakeDecel = Math.max(brakeDecel, cfg.brakeDecel * cond.brakes * prof.braking * -throttle);
        } else {
          const revLimiter = clamp((cfg.reverseMax + vLong) / (cfg.reverseMax * 0.08), 0, 1);
          driveAccel = -cfg.reverseAcceleration * (-throttle) * revLimiter * cond.power;
        }
      }
    }

    // Longitudinal traction limit (tyre grip): wet/sand/grass reduce launch force.
    if (driveAccel !== 0) {
      const tractionLimit = cfg.maxLateralGrip * cfg.frontGrip * GRAVITY * 0.62 * prof.grip;
      driveAccel = Math.sign(driveAccel) * Math.min(Math.abs(driveAccel), tractionLimit);
    }

    const vLongStart = vLong;
    vLong += driveAccel * dt;

    const drag = (0.5 * AIR_DENSITY * cfg.dragCoefficient * cfg.frontalArea * vLong * vLong) / cfg.massKg;
    const rolling = cfg.rollingResistance * prof.rollingResistance * GRAVITY * Math.tanh(vLong / 0.9);
    let coast = 0;
    if (throttle === 0 && brakeDecel === 0 && !engineOff) {
      coast = (cfg.engineBraking + cfg.friction) * Math.tanh(vLong / 0.7);
    }
    const resistDelta = (drag + Math.abs(rolling) + Math.abs(coast) + brakeDecel) * dt;
    if (Math.abs(vLong) <= resistDelta) vLong = 0;
    else vLong -= Math.sign(vLong) * resistDelta;

    if (Math.abs(vLong) < 0.06 && Math.abs(throttle) < 0.02) vLong = 0;

    const aLongActual = clamp((vLong - vLongStart) / dt, -22, 22);

    // ------------------------------------------------------------------
    // Weight transfer -> axle normal loads.
    // ------------------------------------------------------------------
    const mass = cfg.massKg;
    const wheelBase = cfg.wheelBase;
    const h = cfg.centerOfMassHeight;
    const minLoad = mass * GRAVITY * 0.12;
    const FzFront = Math.max(minLoad, mass * GRAVITY * (cfg.cogToRear / wheelBase) - (mass * aLongActual * h) / wheelBase);
    const FzRear = Math.max(minLoad, mass * GRAVITY * (cfg.cogToFront / wheelBase) + (mass * aLongActual * h) / wheelBase);

    // ------------------------------------------------------------------
    // Lateral tyre forces (slip angles + saturating friction per axle).
    // ------------------------------------------------------------------
    const gripScale = cond.grip * prof.grip;
    const vRef = Math.max(Math.abs(vLong), 0.6);
    const dir = vLong >= 0 ? 1 : -1;
    const alphaF = Math.atan2(vLat + p.yawRate * cfg.cogToFront, vRef) - steer * dir;
    const alphaR = Math.atan2(vLat - p.yawRate * cfg.cogToRear, vRef);
    const muF = cfg.maxLateralGrip * cfg.frontGrip * gripScale;
    const driftGrip = clamp(cfg.driftGrip / prof.drift, 0.12, 0.9);
    const muR = cfg.maxLateralGrip * cfg.rearGrip * gripScale * (handbrake ? driftGrip : 1);
    const FyF = clamp(-CORNERING_STIFFNESS * FzFront * alphaF, -muF * FzFront, muF * FzFront);
    const FyR = clamp(-CORNERING_STIFFNESS * FzRear * alphaR, -muR * FzRear, muR * FzRear);
    const cosSteer = Math.cos(steer);

    let vLatNext = vLat + ((FyF * cosSteer + FyR) / mass - vLong * p.yawRate) * dt;

    // ------------------------------------------------------------------
    // Yaw dynamics.
    // ------------------------------------------------------------------
    const steerNorm = clamp(steer / Math.max(0.05, cfg.maxSteer), -1, 1);
    let Mz = cfg.cogToFront * FyF * cosSteer - cfg.cogToRear * FyR;
    if (handbrake && speedAbs > 2.5) {
      const assist = cfg.handbrakeYawAssist * mass * (wheelBase * 0.5) * steerNorm * Math.sign(vLong) * clamp(speedAbs / 8, 0, 1);
      Mz += assist;
    }
    Mz -= p.yawRate * cfg.yawInertia * 0.5;
    const yawAccel = Mz / cfg.yawInertia + cond.steeringPull * clamp(speedAbs / 10, 0, 1);
    p.yawRate = clamp(p.yawRate + yawAccel * dt, -MAX_YAW_RATE, MAX_YAW_RATE);

    // Low-speed blending: kinematic steering keeps parking/turn-in stable.
    if (speedAbs < 3) {
      const lowK = 1 - speedAbs / 3;
      const kinematicYaw = (vLong * Math.tan(steer)) / wheelBase;
      p.yawRate += (kinematicYaw - p.yawRate) * Math.min(1, lowK * 7 * dt);
      vLatNext *= Math.exp(-7 * lowK * dt);
    }
    vLat = vLatNext;
    vLong += vLat * p.yawRate * dt;

    if (Math.abs(vLong) < 0.25) {
      p.yawRate *= Math.exp(-9 * dt);
    }
    if (Math.abs(vLong) < 0.03 && brakeDecel > 0) {
      vLong = 0;
      p.yawRate *= Math.exp(-20 * dt);
    }

    // ------------------------------------------------------------------
    // Integrate pose.
    // ------------------------------------------------------------------
    p.yaw += p.yawRate * dt;
    const ny = Math.sin(p.yaw);
    const cy = Math.cos(p.yaw);
    p.vx = vLong * ny + vLat * cy;
    p.vz = vLong * cy - vLat * ny;
    let nx = p.x + p.vx * dt;
    let nz = p.z + p.vz * dt;

    // ------------------------------------------------------------------
    // Collisions: static world (OBB vs AABB/circle/bounds) then vehicles.
    // ------------------------------------------------------------------
    const halfWidth = cfg.width * 0.5;
    const halfLength = cfg.length * 0.5;
    const baseObb: VehicleObb = { x: nx, z: nz, yaw: p.yaw, halfWidth, halfLength };
    const resolved = resolveObbWorld(baseObb, world);
    nx = resolved.x;
    nz = resolved.z;
    const handled = new Set<string>();
    for (const contact of resolved.contacts) {
      if (handled.has(contact.colliderId)) continue;
      handled.add(contact.colliderId);
      this.applyContact(nx, nz, contact, 0, 0);
    }

    const obstacles = options.obstacles;
    if (obstacles && obstacles.length > 0) {
      for (let pass = 0; pass < 2; pass += 1) {
        let any = false;
        for (const other of obstacles) {
          const hit = obbVsObb({ x: nx, z: nz, yaw: p.yaw, halfWidth, halfLength }, other);
          if (!hit) continue;
          nx += hit.normalX * (hit.penetration + 1e-4);
          nz += hit.normalZ * (hit.penetration + 1e-4);
          any = true;
          if (pass === 0) {
            const key = `obb:${other.id}`;
            if (!handled.has(key)) {
              handled.add(key);
              this.applyContact(nx, nz, hit, hit.obstacleVx, hit.obstacleVz);
            }
          }
        }
        if (!any) break;
      }
    }

    p.x = nx;
    p.z = nz;
    p.y = world.groundY ?? 0;
    const sinN = Math.sin(p.yaw);
    const cosN = Math.cos(p.yaw);
    p.speed = p.vx * sinN + p.vz * cosN;
    p.lateralSpeed = p.vx * cosN - p.vz * sinN;
  }

  private applyContact(
    cx: number,
    cz: number,
    contact: ObbContact,
    obstacleVx: number,
    obstacleVz: number,
  ): void {
    const cfg = this.config;
    const p = this.pose;
    const rvx = p.vx - obstacleVx;
    const rvz = p.vz - obstacleVz;
    const vn = rvx * contact.normalX + rvz * contact.normalZ;
    if (vn >= -0.02) return;
    const closing = -vn;
    const restitution = closing > 3 ? 0.16 : 0.02;
    const j = (1 + restitution) * closing;
    p.vx += contact.normalX * j;
    p.vz += contact.normalZ * j;

    // Tangential scrub: sliding along a wall bleeds speed.
    const tx = -contact.normalZ;
    const tz = contact.normalX;
    const vt = rvx * tx + rvz * tz;
    const scrub = Math.min(Math.abs(vt) * 0.25, closing * 0.6) * (vt >= 0 ? 1 : -1);
    p.vx -= tx * scrub;
    p.vz -= tz * scrub;

    // Off-centre impulse spins the car (wall on the front-right corner turns the nose left).
    const rx = contact.pointX - cx;
    const rz = contact.pointZ - cz;
    const torquePerMass = rz * (contact.normalX * j) - rx * (contact.normalZ * j);
    const inertiaPerMass = Math.max(1.5, cfg.yawInertia / cfg.massKg);
    p.yawRate = clamp(p.yawRate + clamp(torquePerMass / inertiaPerMass, -1.8, 1.8), -MAX_YAW_RATE, MAX_YAW_RATE);
    p.yawRate *= 1 - clamp(closing * 0.03, 0, 0.35);

    if (closing > 1.0) {
      const axes = obbAxes(p.yaw);
      const localForward = contact.normalX * axes.forwardX + contact.normalZ * axes.forwardZ;
      const localLeft = contact.normalX * axes.leftX + contact.normalZ * axes.leftZ;
      const zone = classifyImpact(
        { x: cx, z: cz, yaw: p.yaw, halfWidth: cfg.width * 0.5, halfLength: cfg.length * 0.5 },
        contact.normalX,
        contact.normalZ,
      );
      this.impacts.push({
        speed: closing,
        normalX: contact.normalX,
        normalZ: contact.normalZ,
        zone,
        localForward,
        localLeft,
        colliderId: contact.colliderId,
        colliderType: contact.colliderType,
        pointX: contact.pointX,
        pointZ: contact.pointZ,
      });
    }
  }

  private updateRpm(input: VehicleInput): void {
    const cfg = this.config;
    const p = this.pose;
    const throttle = clamp(input.throttle, -1, 1);
    const vNorm = clamp(Math.abs(p.speed) / cfg.maxSpeed, 0, 1);
    // Six virtual gear ratios: rpm climbs inside each band and drops on shifts.
    const bounds = [0, 0.14, 0.27, 0.42, 0.6, 0.8, 1.02];
    let gear = 0;
    while (gear < bounds.length - 2 && vNorm > bounds[gear + 1]!) gear += 1;
    const lo = bounds[gear]!;
    const hi = bounds[gear + 1]!;
    const within = clamp((vNorm - lo) / (hi - lo), 0, 1);
    let target = cfg.idleRpm + (cfg.maxRpm - cfg.idleRpm) * (0.18 + 0.82 * within);
    if (Math.abs(p.speed) < 1) {
      target = cfg.idleRpm + Math.max(0, throttle) * (cfg.maxRpm - cfg.idleRpm) * 0.35;
    }
    this.rpmSmooth += (target - this.rpmSmooth) * 0.22;
    p.rpm = this.rpmSmooth;
  }

  /** Planar speed magnitude in km/h (HUD). */
  public getSpeedKmh(): number {
    return Math.hypot(this.pose.vx, this.pose.vz) * 3.6;
  }

  public getSlip(): number {
    return this.pose.slip;
  }

  public getSurface(): VehicleSurface {
    return this.pose.surface;
  }
}
