/**
 * Stage 5.3 Phase F - NPC awareness of nearby vehicles.
 *
 * A vehicle threat is a lightweight snapshot (position, heading, velocity and
 * footprint) published by the vehicle system every frame. `assessVehicleThreat`
 * answers two questions for a pedestrian: is the car's path about to cross
 * where I am standing (dodge), or is it merely sweeping past close enough to
 * startle me? Reactions are non-graphic: pedestrians step aside and recover.
 */
export interface VehicleThreat {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  /** Signed longitudinal speed (m/s, negative when reversing). */
  readonly speed: number;
  readonly vx: number;
  readonly vz: number;
  readonly halfWidth: number;
  readonly halfLength: number;
}

export type NPCVehicleReactionPhase = 'startle' | 'dodge' | 'recover';

export interface VehicleThreatAssessment {
  readonly vehicleId: string;
  readonly vehicleX: number;
  readonly vehicleZ: number;
  /** Seconds until the car's bumper reaches the pedestrian (0 if alongside). */
  readonly timeToImpact: number;
  /** Signed lateral offset of the pedestrian in the car frame (+ = car's left). */
  readonly lateral: number;
  /** 0..1 urgency (1 = imminent). */
  readonly urgency: number;
  /** True when the pedestrian must step out of the car's corridor. */
  readonly dodge: boolean;
  /** World-space unit direction to dodge toward. */
  readonly dodgeX: number;
  readonly dodgeZ: number;
  /** Metres to travel sideways to clear the corridor. */
  readonly dodgeDistance: number;
}

/** Extra margin beyond the car half-width where a pedestrian would be hit. */
const CORRIDOR_MARGIN = 0.85;
/** Reaction horizon: cars further than this many seconds away are not a threat yet. */
const REACT_TIME = 2.2;
const LOOKAHEAD_BASE = 2.2;
const LOOKAHEAD_PER_SPEED = 2.0;
const MIN_THREAT_SPEED = 1.0;
const PROXIMITY_GAP = 1.3;
const PROXIMITY_MIN_SPEED = 3.0;

export function assessVehicleThreat(
  npcX: number,
  npcZ: number,
  threats: readonly VehicleThreat[],
): VehicleThreatAssessment | null {
  let best: VehicleThreatAssessment | null = null;
  for (const t of threats) {
    const speedAbs = Math.hypot(t.vx, t.vz);
    if (speedAbs < MIN_THREAT_SPEED) continue;
    const sinY = Math.sin(t.yaw);
    const cosY = Math.cos(t.yaw);
    const dx = npcX - t.x;
    const dz = npcZ - t.z;
    // Car local frame: +forward along heading, +left to the driver's left.
    const forward = dx * sinY + dz * cosY;
    const left = dx * cosY - dz * sinY;
    const vLong = t.vx * sinY + t.vz * cosY;
    const travelDir = vLong >= 0 ? 1 : -1;
    const ahead = forward * travelDir;
    const corridor = t.halfWidth + CORRIDOR_MARGIN;

    if (Math.abs(left) <= corridor && ahead >= -t.halfLength - 0.2) {
      const distanceToCar = Math.max(0, ahead - t.halfLength);
      const lookahead = LOOKAHEAD_BASE + speedAbs * LOOKAHEAD_PER_SPEED;
      if (distanceToCar > lookahead) continue;
      const timeToImpact = distanceToCar / speedAbs;
      // Step out on the side the pedestrian is already on; if dead-centre pick the left.
      const side = Math.abs(left) < 0.05 ? 1 : (left >= 0 ? 1 : -1);
      const dodgeX = cosY * side;
      const dodgeZ = -sinY * side;
      const needed = corridor + 0.55 - Math.abs(left);
      const dodgeDistance = Math.max(0.9, Math.min(4.5, needed + 0.4));
      const urgency = Math.max(0, Math.min(1, 1 - timeToImpact / REACT_TIME));
      const dodge = timeToImpact < REACT_TIME;
      const candidate: VehicleThreatAssessment = {
        vehicleId: t.id,
        vehicleX: t.x,
        vehicleZ: t.z,
        timeToImpact,
        lateral: left,
        urgency,
        dodge,
        dodgeX,
        dodgeZ,
        dodgeDistance,
      };
      if (!best || candidate.urgency > best.urgency) best = candidate;
      continue;
    }

    // Outside the corridor: a fast car brushing past within arm's reach startles.
    const lateralGap = Math.max(0, Math.abs(left) - t.halfWidth);
    const longGap = Math.max(0, Math.abs(forward) - t.halfLength);
    const gap = Math.hypot(lateralGap, longGap);
    if (gap < PROXIMITY_GAP && speedAbs > PROXIMITY_MIN_SPEED) {
      const urgency = Math.max(0, Math.min(1, (PROXIMITY_GAP - gap) / PROXIMITY_GAP)) * 0.7;
      const dist = Math.hypot(dx, dz);
      const dodgeX = dist > 1e-4 ? dx / dist : cosY;
      const dodgeZ = dist > 1e-4 ? dz / dist : -sinY;
      const candidate: VehicleThreatAssessment = {
        vehicleId: t.id,
        vehicleX: t.x,
        vehicleZ: t.z,
        timeToImpact: 0,
        lateral: left,
        urgency,
        dodge: false,
        dodgeX,
        dodgeZ,
        dodgeDistance: 0,
      };
      if (!best || candidate.urgency > best.urgency) best = candidate;
    }
  }
  return best;
}
