import { describe, expect, it } from 'vitest';
import { FlatGroundWorld } from '../../src/physics/FlatGroundWorld';
import {
  DEFAULT_PLAYER_CONFIGURATION,
  type PlayerConfiguration,
} from '../../src/player/PlayerConfiguration';
import {
  PlayerMovement,
  cameraRelativeDirection,
  normalizeMoveInput,
  wrapAngle,
  type MovementInput,
} from '../../src/player/PlayerMovement';

const CONFIG: PlayerConfiguration = { ...DEFAULT_PLAYER_CONFIGURATION };
const FRAME = 1 / 60;

function input(overrides: Partial<MovementInput> = {}): MovementInput {
  return {
    moveX: 0,
    moveZ: 0,
    cameraYaw: 0,
    run: false,
    jump: false,
    ...overrides,
  };
}

function simulate(
  movement: PlayerMovement,
  seconds: number,
  command: MovementInput,
  step = FRAME,
): void {
  const frames = Math.round(seconds / step);
  for (let i = 0; i < frames; i += 1) {
    movement.update(step, command);
  }
}

describe('movement input helpers', () => {
  it('normalizes diagonal input to unit length', () => {
    const diagonal = normalizeMoveInput(1, 1);
    expect(diagonal.x).toBeCloseTo(Math.SQRT1_2, 6);
    expect(diagonal.z).toBeCloseTo(Math.SQRT1_2, 6);
    expect(Math.hypot(diagonal.x, diagonal.z)).toBeCloseTo(1, 6);

    const oppositeDiagonal = normalizeMoveInput(-1, -1);
    expect(Math.hypot(oppositeDiagonal.x, oppositeDiagonal.z)).toBeCloseTo(1, 6);
  });

  it('keeps cardinal input unchanged and treats invalid values as zero', () => {
    expect(normalizeMoveInput(1, 0)).toEqual({ x: 1, z: 0 });
    expect(normalizeMoveInput(0, -1)).toEqual({ x: 0, z: -1 });
    expect(normalizeMoveInput(0, 0)).toEqual({ x: 0, z: 0 });
    expect(normalizeMoveInput(Number.NaN, 1)).toEqual({ x: 0, z: 1 });
  });

  it('rotates input relative to the camera yaw', () => {
    const forward = cameraRelativeDirection(0, 1, 0);
    expect(forward.x).toBeCloseTo(0, 6);
    expect(forward.z).toBeCloseTo(-1, 6);

    const right = cameraRelativeDirection(1, 0, 0);
    expect(right.x).toBeCloseTo(1, 6);
    expect(right.z).toBeCloseTo(0, 6);

    const turnedForward = cameraRelativeDirection(0, 1, Math.PI / 2);
    expect(turnedForward.x).toBeCloseTo(-1, 6);
    expect(turnedForward.z).toBeCloseTo(0, 6);
  });

  it('wraps angles to the (-PI, PI] range', () => {
    expect(wrapAngle(3 * Math.PI * 0.5)).toBeCloseTo(-Math.PI / 2, 6);
    expect(wrapAngle(Math.PI / 4)).toBeCloseTo(Math.PI / 4, 6);
  });
});

describe('PlayerMovement — horizontal velocity', () => {
  it('accelerates toward walk speed and caps at the configured value', () => {
    const movement = new PlayerMovement(CONFIG, new FlatGroundWorld());
    movement.update(0.05, input({ moveZ: 1 }));
    expect(movement.velocity.z).toBeCloseTo(-CONFIG.acceleration * 0.05, 6);
    expect(movement.velocity.x).toBe(0);

    simulate(movement, 1, input({ moveZ: 1 }));
    expect(movement.velocity.z).toBeCloseTo(-CONFIG.walkSpeed, 5);
    expect(movement.horizontalSpeed).toBeCloseTo(CONFIG.walkSpeed, 5);
  });

  it('does not move faster diagonally than straight', () => {
    const movement = new PlayerMovement(CONFIG, new FlatGroundWorld());
    simulate(movement, 1, input({ moveX: 1, moveZ: 1 }));

    const expectedComponent = CONFIG.walkSpeed * Math.SQRT1_2;
    expect(movement.velocity.x).toBeCloseTo(expectedComponent, 4);
    expect(movement.velocity.z).toBeCloseTo(-expectedComponent, 4);
    expect(movement.horizontalSpeed).toBeCloseTo(CONFIG.walkSpeed, 4);
  });

  it('switches between walking and running when Shift is held', () => {
    const movement = new PlayerMovement(CONFIG, new FlatGroundWorld());
    simulate(movement, 1, input({ moveZ: 1, run: false }));
    expect(movement.horizontalSpeed).toBeCloseTo(CONFIG.walkSpeed, 5);

    simulate(movement, 1, input({ moveZ: 1, run: true }));
    expect(movement.horizontalSpeed).toBeCloseTo(CONFIG.runSpeed, 5);

    simulate(movement, 1, input({ moveZ: 1, run: false }));
    expect(movement.horizontalSpeed).toBeCloseTo(CONFIG.walkSpeed, 5);
  });

  it('decelerates to a stop when input is released', () => {
    const movement = new PlayerMovement(CONFIG, new FlatGroundWorld());
    simulate(movement, 1, input({ moveZ: 1 }));
    movement.update(0.05, input());
    expect(movement.horizontalSpeed).toBeCloseTo(CONFIG.walkSpeed - CONFIG.acceleration * 0.05, 5);

    simulate(movement, 1, input());
    expect(movement.horizontalSpeed).toBe(0);
  });

  it('is frame-rate independent for the same elapsed time', () => {
    const highFps = new PlayerMovement(CONFIG, new FlatGroundWorld());
    const normalFps = new PlayerMovement(CONFIG, new FlatGroundWorld());
    const lowFps = new PlayerMovement(CONFIG, new FlatGroundWorld());
    simulate(highFps, 0.5, input({ moveZ: 1 }), 1 / 120);
    simulate(normalFps, 0.5, input({ moveZ: 1 }), 1 / 60);
    simulate(lowFps, 0.5, input({ moveZ: 1 }), 1 / 30);

    // Velocity depends only on elapsed time, so it matches exactly.
    expect(highFps.velocity.z).toBeCloseTo(lowFps.velocity.z, 6);
    expect(normalFps.velocity.z).toBeCloseTo(lowFps.velocity.z, 6);

    // Distance matches closely; the remaining sub-centimetre drift comes from
    // the single frame where acceleration reaches the target speed.
    expect(Math.abs(highFps.position.z - lowFps.position.z)).toBeLessThan(0.01);
    expect(Math.abs(normalFps.position.z - lowFps.position.z)).toBeLessThan(0.01);
  });

  it('moves relative to the camera yaw', () => {
    const movement = new PlayerMovement(CONFIG, new FlatGroundWorld());
    simulate(movement, 1, input({ moveZ: 1, cameraYaw: Math.PI / 2 }));
    expect(movement.velocity.x).toBeCloseTo(-CONFIG.walkSpeed, 4);
    expect(movement.velocity.z).toBeCloseTo(0, 4);
    expect(movement.position.x).toBeLessThan(0);
  });

  it('turns the character to face the movement direction', () => {
    const movement = new PlayerMovement(CONFIG, new FlatGroundWorld());
    expect(movement.facingYaw).toBeCloseTo(Math.PI, 6);

    simulate(movement, 1, input({ moveX: 1 }));
    expect(movement.facingYaw).toBeCloseTo(Math.PI / 2, 3);

    simulate(movement, 1, input({ moveZ: 1 }));
    expect(Math.abs(movement.facingYaw)).toBeCloseTo(Math.PI, 3);
  });
});

describe('PlayerMovement — jumping, gravity and ground contact', () => {
  it('jumps only from the ground and applies gravity on the same frame', () => {
    const movement = new PlayerMovement(CONFIG, new FlatGroundWorld());
    expect(movement.grounded).toBe(true);

    movement.update(FRAME, input({ jump: true }));

    expect(movement.grounded).toBe(false);
    expect(movement.velocity.y).toBeCloseTo(CONFIG.jumpSpeed - CONFIG.gravity * FRAME, 6);
    expect(movement.position.y).toBeGreaterThan(0);
  });

  it('does not allow a second jump while airborne', () => {
    const movement = new PlayerMovement(CONFIG, new FlatGroundWorld());
    movement.update(FRAME, input({ jump: true }));
    const firstVelocity = movement.velocity.y;

    movement.update(FRAME, input({ jump: true }));
    expect(movement.velocity.y).toBeCloseTo(firstVelocity - CONFIG.gravity * FRAME, 6);
    expect(movement.velocity.y).toBeLessThan(firstVelocity);

    simulate(movement, 0.1, input());
    const beforeSecondPress = movement.velocity.y;
    movement.update(FRAME, input({ jump: true }));
    expect(movement.velocity.y).toBeCloseTo(beforeSecondPress - CONFIG.gravity * FRAME, 6);
  });

  it('rises to an apex, reports falling, then lands without going through the floor', () => {
    const movement = new PlayerMovement(CONFIG, new FlatGroundWorld());
    movement.update(FRAME, input({ jump: true }));

    let maxHeight = movement.position.y;
    let sawFalling = false;
    let frames = 0;
    while (!movement.grounded && frames < 600) {
      movement.update(FRAME, input());
      frames += 1;
      maxHeight = Math.max(maxHeight, movement.position.y);
      expect(movement.position.y).toBeGreaterThanOrEqual(0);
      if (!movement.grounded && movement.velocity.y < 0) {
        sawFalling = true;
      }
    }

    expect(sawFalling).toBe(true);
    expect(movement.grounded).toBe(true);
    expect(movement.position.y).toBe(0);
    expect(movement.velocity.y).toBe(0);
    // v^2 / (2g) = 6.6^2 / 40 ~= 1.089m
    expect(maxHeight).toBeGreaterThan(0.95);
    expect(maxHeight).toBeLessThanOrEqual(1.15);
    expect(frames).toBeLessThan(600);
  });

  it('falls under gravity from a height and lands on the ground', () => {
    const movement = new PlayerMovement(CONFIG, new FlatGroundWorld(), { y: 5 });
    expect(movement.grounded).toBe(false);

    movement.update(0.1, input());
    expect(movement.velocity.y).toBeCloseTo(-CONFIG.gravity * 0.1, 6);
    expect(movement.position.y).toBeCloseTo(5 - CONFIG.gravity * 0.1 * 0.1, 6);

    let frames = 0;
    while (!movement.grounded && frames < 300) {
      movement.update(FRAME, input());
      frames += 1;
    }
    expect(movement.grounded).toBe(true);
    expect(movement.position.y).toBe(0);
    expect(movement.velocity.y).toBe(0);
  });

  it('never lets a large time step tunnel through the ground', () => {
    const movement = new PlayerMovement(CONFIG, new FlatGroundWorld(), { y: 0.5 });
    movement.update(1, input());

    expect(movement.position.y).toBe(0);
    expect(movement.grounded).toBe(true);
    expect(movement.velocity.y).toBe(0);
  });

  it('does not sink into the ground while standing', () => {
    const movement = new PlayerMovement(CONFIG, new FlatGroundWorld());
    simulate(movement, 2, input());
    expect(movement.position.y).toBe(0);
    expect(movement.velocity.y).toBe(0);
    expect(movement.grounded).toBe(true);
  });
});

describe('PlayerMovement — world limits', () => {
  it('clamps the player inside the playable area and stops pushing outward', () => {
    const world = new FlatGroundWorld(0, 5);
    const movement = new PlayerMovement(CONFIG, world, { x: 0, z: 0 });

    simulate(movement, 3, input({ moveZ: 1, run: true }));

    const expectedLimit = 5 - CONFIG.radius;
    expect(movement.position.z).toBeCloseTo(-expectedLimit, 6);
    expect(movement.position.z).toBeGreaterThanOrEqual(-expectedLimit);
    expect(movement.velocity.z).toBe(0);
    expect(movement.grounded).toBe(true);
  });

  it('clamps positive X against the limit as well', () => {
    const world = new FlatGroundWorld(0, 5);
    const movement = new PlayerMovement(CONFIG, world, { x: 0, z: 0 });

    simulate(movement, 3, input({ moveX: 1 }));

    expect(movement.position.x).toBeCloseTo(5 - CONFIG.radius, 6);
    expect(movement.velocity.x).toBe(0);
  });

  it('does not clamp movement that stays inside the playable area', () => {
    const world = new FlatGroundWorld(0, 40);
    const movement = new PlayerMovement(CONFIG, world);
    simulate(movement, 1, input({ moveZ: 1 }));
    expect(movement.position.z).toBeGreaterThan(-10);
    expect(movement.velocity.z).toBeLessThan(0);
  });
});
