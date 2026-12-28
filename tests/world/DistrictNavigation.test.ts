import { describe, expect, it } from 'vitest';
import { PLAYER_START, BUILDINGS } from '../../src/data/world/prenda';
import { WorldBuilder } from '../../src/world/WorldBuilder';
import { PlayerMovement } from '../../src/player/PlayerMovement';
import { DEFAULT_PLAYER_CONFIGURATION } from '../../src/player/PlayerConfiguration';
import { distance2D, footprintFor } from '../../src/world/WorldCoordinates';

const FWD = { moveX: 0, moveZ: 1, cameraYaw: 0, run: false, jump: false };
const RIGHT_RUN = { moveX: 1, moveZ: 0, cameraYaw: 0, run: true, jump: false };
const LEFT_RUN = { moveX: -1, moveZ: 0, cameraYaw: 0, run: true, jump: false };
const NONE = { moveX: 0, moveZ: 0, cameraYaw: 0, run: false, jump: false };

describe('Prenda — navigation and collision', () => {
  it('spawns on clear ground and can move along a road', () => {
    const world = new WorldBuilder().build();
    const movement = new PlayerMovement(DEFAULT_PLAYER_CONFIGURATION, world.collision, { x: PLAYER_START.x, y: 0, z: PLAYER_START.z, facingYaw: PLAYER_START.facingYaw });
    const start = { x: movement.position.x, z: movement.position.z };
    for (let i = 0; i < 60; i++) movement.update(1 / 60, FWD);
    const end = { x: movement.position.x, z: movement.position.z };
    expect(distance2D(start, end)).toBeGreaterThan(1);
    expect(Math.abs(end.x)).toBeLessThan(240);
    expect(Math.abs(end.z)).toBeLessThan(240);
    world.dispose();
  }, 30000);

  it('keeps player inside district bounds', () => {
    const world = new WorldBuilder().build();
    const movement = new PlayerMovement(DEFAULT_PLAYER_CONFIGURATION, world.collision, { x: 238, y: 0, z: 0, facingYaw: 0 });
    for (let i = 0; i < 120; i++) movement.update(1 / 60, RIGHT_RUN);
    expect(movement.position.x).toBeLessThanOrEqual(239.7);
    movement.update(1 / 60, NONE);
    world.dispose();
  }, 30000);

  it('collides with a building footprint', () => {
    const world = new WorldBuilder().build();
    const b = BUILDINGS[0];
    const fp = footprintFor(b.center, b.width, b.depth, b.facing);
    const startX = fp.maxX + 1.5;
    const startZ = b.center.z;
    const movement = new PlayerMovement(DEFAULT_PLAYER_CONFIGURATION, world.collision, { x: startX, y: 0, z: startZ, facingYaw: 0 });
    for (let i = 0; i < 120; i++) movement.update(1 / 60, LEFT_RUN);
    expect(movement.position.x).toBeGreaterThanOrEqual(fp.maxX + 0.2);
    world.dispose();
  }, 30000);
});

