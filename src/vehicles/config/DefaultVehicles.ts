import type { VehicleConfig } from './VehicleTypes';

export const COMPACT_SEDAN: VehicleConfig = {
  id: 'compact-sedan',
  name: 'Sedan Urbano',
  width: 1.78,
  length: 4.1,
  height: 1.45,
  wheelRadius: 0.34,
  wheelBase: 2.45,
  maxSpeedKmh: 85,
  acceleration: 5.2,
  brakeDecel: 8.5,
  reverseMaxKmh: 22,
  friction: 1.8,
  steeringRate: 2.8,
  maxSteer: 0.55,
  color: 0xd8c27a,
};

export const VEHICLE_COLORS = [0xd8c27a, 0xc4543a, 0x4d7fa8, 0xe8e4dc, 0x556b4e];
