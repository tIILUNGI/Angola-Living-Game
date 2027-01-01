import { describe, expect, it } from 'vitest';
import { StaticCollisionWorld } from '../../src/physics/StaticCollisionWorld';

function world(): StaticCollisionWorld {
  return new StaticCollisionWorld({ halfExtent: 10, groundY: 0 });
}

describe('StaticCollisionWorld — world limits', () => {
  it('clamps the player inside ±(halfExtent − radius) and reports the hit axis', () => {
    const w = world();
    const position = { x: 50, y: 0, z: -50 };
    const result = w.resolve(position, 0.35);
    expect(position.x).toBeCloseTo(9.65, 6);
    expect(position.z).toBeCloseTo(-9.65, 6);
    expect(result.hitHorizontalX).toBe(true);
    expect(result.hitHorizontalZ).toBe(true);
    expect(result.onGround).toBe(true);
  });

  it('leaves positions inside the limits untouched', () => {
    const w = world();
    const position = { x: 3, y: 0, z: -4 };
    const result = w.resolve(position, 0.35);
    expect(position).toEqual({ x: 3, y: 0, z: -4 });
    expect(result.hitHorizontalX).toBe(false);
    expect(result.hitHorizontalZ).toBe(false);
  });

  it('moves the limit with the collider radius', () => {
    const w = world();
    const position = { x: -100, y: 0, z: 0 };
    w.resolve(position, 1.2);
    expect(position.x).toBeCloseTo(-8.8, 6);
  });
});

describe('StaticCollisionWorld — box colliders', () => {
  it('pushes the player out of a building footprint on the approach side', () => {
    const w = world();
    w.addBox({ id: 'casa', minX: -3, maxX: 3, minZ: -2, maxZ: 2 });

    const fromNorth = { x: 0, y: 0, z: -2.1 };
    const north = w.resolve(fromNorth, 0.35);
    expect(fromNorth.z).toBeCloseTo(-2.35, 6);
    expect(north.hitHorizontalZ).toBe(true);

    const fromEast = { x: 3.2, y: 0, z: 1 };
    const east = w.resolve(fromEast, 0.35);
    expect(fromEast.x).toBeCloseTo(3.35, 6);
    expect(east.hitHorizontalX).toBe(true);
  });

  it('does not affect a player who is exactly at radius distance or further', () => {
    const w = world();
    w.addBox({ id: 'muro', minX: -1, maxX: 1, minZ: -1, maxZ: 1 });
    const position = { x: 1.35, y: 0, z: 0 };
    const result = w.resolve(position, 0.35);
    expect(position.x).toBeCloseTo(1.35, 6);
    expect(position.z).toBeCloseTo(0, 6);
    expect(result.hitHorizontalX).toBe(false);
  });

  it('slides along a wall face while pushing into it diagonally', () => {
    const w = world();
    w.addBox({ id: 'muro', minX: -6, maxX: 6, minZ: 2, maxZ: 2.4 });
    // Player approaches the south face from the north-west at an angle.
    const position = { x: -2, y: 0, z: 1.8 };
    const result = w.resolve(position, 0.35);
    expect(position.z).toBeCloseTo(1.65, 6);
    // The x coordinate is preserved so the player can keep walking along the wall.
    expect(position.x).toBeCloseTo(-2, 6);
    expect(result.hitHorizontalZ).toBe(true);
    expect(result.hitHorizontalX).toBe(false);
  });

  it('ejects a player whose centre ended up inside a box through the nearest face', () => {
    const w = world();
    w.addBox({ id: 'bloco', minX: -2, maxX: 2, minZ: -2, maxZ: 2 });

    const nearLeft = { x: -1.7, y: 0, z: 0 };
    w.resolve(nearLeft, 0.35);
    expect(nearLeft.x).toBeCloseTo(-2.35, 6);

    const nearSouth = { x: 0, y: 0, z: 1.8 };
    w.resolve(nearSouth, 0.35);
    expect(nearSouth.z).toBeCloseTo(2.35, 6);
  });

  it('pushes out of rounded corners along the radial direction', () => {
    const w = world();
    w.addBox({ id: 'bloco', minX: 0, maxX: 4, minZ: 0, maxZ: 4 });
    const position = { x: -0.2, y: 0, z: -0.2 };
    const result = w.resolve(position, 0.35);
    const distance = Math.hypot(position.x - 0, position.z - 0);
    expect(distance).toBeGreaterThanOrEqual(0.35 - 1e-6);
    expect(position.x).toBeLessThan(0);
    expect(position.z).toBeLessThan(0);
    expect(result.hitHorizontalX).toBe(true);
    expect(result.hitHorizontalZ).toBe(true);
  });

  it('rejects degenerate boxes', () => {
    const w = world();
    expect(() => w.addBox({ id: 'zero', minX: 0, maxX: 0, minZ: 0, maxZ: 1 })).toThrow();
    expect(() => w.addBox({ id: 'inverted', minX: 2, maxX: 1, minZ: 0, maxZ: 1 })).toThrow();
  });

  it('re-clamps to the world limit after a collider push', () => {
    const w = world();
    // A box touching the boundary must not be able to push the player outside it.
    w.addBox({ id: 'limite', minX: 8.5, maxX: 12, minZ: -3, maxZ: 3 });
    const position = { x: 9.5, y: 0, z: 0 };
    w.resolve(position, 0.35);
    expect(position.x).toBeLessThanOrEqual(9.65 + 1e-9);
    expect(position.x).toBeGreaterThanOrEqual(-9.65 - 1e-9);
  });
});

describe('StaticCollisionWorld — circle colliders', () => {
  it('pushes the player radially out of a tree trunk', () => {
    const w = world();
    w.addCircle({ id: 'tronco', x: 2, z: 1, radius: 0.32 });
    const position = { x: 2.1, y: 0, z: 1 };
    const result = w.resolve(position, 0.35);
    expect(position.x).toBeCloseTo(2 + 0.32 + 0.35, 6);
    expect(position.z).toBeCloseTo(1, 6);
    expect(result.hitHorizontalX).toBe(true);
    expect(result.hitHorizontalZ).toBe(false);
  });

  it('handles a player exactly on the trunk centre', () => {
    const w = world();
    w.addCircle({ id: 'poste', x: 0, z: 0, radius: 0.2 });
    const position = { x: 0, y: 0, z: 0 };
    w.resolve(position, 0.35);
    expect(Math.hypot(position.x, position.z)).toBeCloseTo(0.55, 6);
  });

  it('prevents the player from squeezing through a gap narrower than its diameter', () => {
    const w = world();
    // Two parked containers 0.4 m apart: too narrow for the 0.7 m player diameter.
    w.addBox({ id: 'a', minX: -4, maxX: -0.2, minZ: -1, maxZ: 1 });
    w.addBox({ id: 'b', minX: 0.2, maxX: 4, minZ: -1, maxZ: 1 });
    const position = { x: 0, y: 0, z: 2.2 };
    for (let i = 0; i < 120; i += 1) {
      position.z -= 0.05;
      w.resolve(position, 0.35);
    }
    // The player is stopped in front of the slot and never reaches the far side.
    expect(position.z).toBeGreaterThan(1.2);
    // And its centre is never inside the solid interior of either container.
    const insideSolidA = position.x > -4 && position.x < -0.2 && position.z > -1 && position.z < 1;
    const insideSolidB = position.x > 0.2 && position.x < 4 && position.z > -1 && position.z < 1;
    expect(insideSolidA).toBe(false);
    expect(insideSolidB).toBe(false);
  });

  it('rejects circles with non-positive radius', () => {
    const w = world();
    expect(() => w.addCircle({ id: 'nada', x: 0, z: 0, radius: 0 })).toThrow();
  });
});

describe('StaticCollisionWorld — raised ground regions', () => {
  it('reports the highest walkable surface at a point', () => {
    const w = world();
    w.addGroundRegion({ id: 'passeio', rect: { minX: -5, maxX: 5, minZ: 0, maxZ: 2 }, height: 0.14 });
    w.addGroundRegion({ id: 'praca', rect: { minX: -1, maxX: 1, minZ: 0.5, maxZ: 1.5 }, height: 0.14 });
    w.addGroundRegion({ id: 'palco', rect: { minX: -0.5, maxX: 0.5, minZ: 0.75, maxZ: 1.25 }, height: 0.4 });

    expect(w.groundHeightAt(0, 1)).toBeCloseTo(0.4, 6);
    expect(w.groundHeightAt(4, 1)).toBeCloseTo(0.14, 6);
    expect(w.groundHeightAt(0, -1)).toBe(0);
    expect(w.groundHeightAt(0, -0.001)).toBe(0);
    expect(w.groundHeightAt(0, 2.001)).toBe(0);
  });

  it('snaps a grounded player to the sidewalk when entering from the road', () => {
    const w = world();
    w.addGroundRegion({ id: 'passeio', rect: { minX: -5, maxX: 5, minZ: 0, maxZ: 2 }, height: 0.14 });
    const position = { x: 0, y: 0, z: 0.3 };
    const result = w.resolve(position, 0.35);
    expect(result.onGround).toBe(true);
    expect(result.groundHeight).toBeCloseTo(0.14, 6);
    expect(position.y).toBeCloseTo(0.14, 6);
  });

  it('keeps an airborne player height unchanged and reports the ground below', () => {
    const w = world();
    w.addGroundRegion({ id: 'passeio', rect: { minX: -5, maxX: 5, minZ: 0, maxZ: 2 }, height: 0.14 });
    const position = { x: 0, y: 1.2, z: 0.5 };
    const result = w.resolve(position, 0.35);
    expect(result.onGround).toBe(false);
    expect(result.groundHeight).toBeCloseTo(0.14, 6);
    expect(position.y).toBeCloseTo(1.2, 6);
  });

  it('retains collider and camera-box registration for inspection', () => {
    const w = world();
    w.addBoxFromRect('a', { minX: 0, maxX: 1, minZ: 0, maxZ: 1 });
    w.addCircle({ id: 'b', x: 3, z: 3, radius: 0.3 });
    w.addCameraBox({ minX: 0, maxX: 1, minY: 0, maxY: 3, minZ: 0, maxZ: 1 });
    w.addGroundRegion({ id: 'c', rect: { minX: 0, maxX: 1, minZ: 0, maxZ: 1 }, height: 0.14 });
    expect(w.colliderCount).toBe(2);
    expect(w.boxCount).toBe(1);
    expect(w.circleCount).toBe(1);
    expect(w.groundRegionCount).toBe(1);
    expect(w.cameraColliders).toHaveLength(1);
    expect(w.getBoxes()[0].id).toBe('a');
    expect(w.getCircles()[0].id).toBe('b');
  });
});
