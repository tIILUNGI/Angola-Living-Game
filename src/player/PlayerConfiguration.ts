export interface PlayerConfiguration {
  /** Walk speed in metres per second. */
  readonly walkSpeed: number;
  /** Run speed in metres per second. */
  readonly runSpeed: number;
  /** Initial upward velocity applied on a jump (m/s). */
  readonly jumpSpeed: number;
  /** Downward acceleration (m/s^2). */
  readonly gravity: number;
  /** Horizontal acceleration/deceleration (m/s^2). */
  readonly acceleration: number;
  /** How fast the character turns toward its movement direction (rad/s, exponential rate). */
  readonly turnSpeed: number;
  /** Collision radius used against the physics world (metres). */
  readonly radius: number;
  /** Below this horizontal speed the character is considered idle. */
  readonly idleSpeedThreshold: number;
  /** At or above this horizontal speed the character is considered running. */
  readonly runSpeedThreshold: number;
}

export const DEFAULT_PLAYER_CONFIGURATION: PlayerConfiguration = {
  walkSpeed: 4.2,
  runSpeed: 7.4,
  jumpSpeed: 6.6,
  gravity: 20,
  acceleration: 38,
  turnSpeed: 12,
  radius: 0.35,
  idleSpeedThreshold: 0.15,
  runSpeedThreshold: 5.6,
};
