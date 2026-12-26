export interface ThirdPersonCameraConfiguration {
  /** Distance from the follow target to the camera (metres). */
  readonly distance: number;
  /** Extra height added above the orbit pivot (metres). */
  readonly height: number;
  /** Height above the player feet where the camera looks (metres). */
  readonly targetHeight: number;
  /** Lowest allowed pitch in radians (negative looks up from below). */
  readonly minPitch: number;
  /** Highest allowed pitch in radians (positive looks down from above). */
  readonly maxPitch: number;
  /** Pitch used when the game starts. */
  readonly initialPitch: number;
  /** Mouse look sensitivity in radians per pixel. */
  readonly sensitivity: number;
  /** Exponential smoothing rate for the follow target (1/s). */
  readonly followSmoothing: number;
}

export const DEFAULT_CAMERA_CONFIGURATION: ThirdPersonCameraConfiguration = {
  distance: 6,
  height: 0.8,
  targetHeight: 1.5,
  minPitch: -0.25,
  maxPitch: 1.15,
  initialPitch: 0.3,
  sensitivity: 0.0025,
  followSmoothing: 10,
};
