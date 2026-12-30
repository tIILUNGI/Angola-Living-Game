export type VehicleState = 'parked' | 'entering' | 'driving' | 'braking' | 'reversing' | 'exiting' | 'disabled';

export interface VehicleConfig {
  id: string;
  name: string;
  width: number;
  length: number;
  height: number;
  wheelRadius: number;
  wheelBase: number;
  maxSpeedKmh: number;
  acceleration: number; // m/s^2
  brakeDecel: number;
  reverseMaxKmh: number;
  friction: number;
  steeringRate: number; // rad/s at low speed
  maxSteer: number; // rad
  color: number;
}

export interface VehicleInput {
  throttle: number; // -1..1
  steer: number; // -1..1
  brake: boolean;
  handbrake: boolean;
}
