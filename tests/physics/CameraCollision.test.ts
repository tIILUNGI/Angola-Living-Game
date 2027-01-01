import { describe, expect, it } from 'vitest';
import { PerspectiveCamera } from 'three';
import {
  pointInsideAabb,
  resolveCameraOcclusion,
  segmentAabbEntryRatio,
  type Aabb3D,
} from '../../src/physics/CameraCollision';
import {
  DEFAULT_CAMERA_CONFIGURATION,
} from '../../src/world/CameraConfiguration';
import { CameraController } from '../../src/world/CameraController';

const BOX: Aabb3D = { minX: -1, maxX: 1, minY: 0, maxY: 4, minZ: -1, maxZ: 1 };
/** Wall placed 2 m in front of the player target (0, 1.5, 0) along +Z. */
const WALL: Aabb3D = { minX: -1, maxX: 1, minY: 0, maxY: 4, minZ: 2, maxZ: 4 };

describe('segmentAabbEntryRatio', () => {
  it('returns the entry fraction when the segment crosses a box', () => {
    const ratio = segmentAabbEntryRatio({ x: 0, y: 2, z: 5 }, { x: 0, y: 2, z: -5 }, BOX);
    expect(ratio).toBeCloseTo(0.4, 6);
  });

  it('returns null when the segment misses the box', () => {
    expect(segmentAabbEntryRatio({ x: 3, y: 2, z: 5 }, { x: 3, y: 2, z: -5 }, BOX)).toBeNull();
    expect(segmentAabbEntryRatio({ x: 0, y: 6, z: 5 }, { x: 0, y: 6, z: -5 }, BOX)).toBeNull();
  });

  it('returns null when the box lies behind the segment', () => {
    expect(segmentAabbEntryRatio({ x: 0, y: 2, z: 5 }, { x: 0, y: 2, z: 3 }, BOX)).toBeNull();
  });

  it('returns 0 when the segment starts inside the box', () => {
    expect(segmentAabbEntryRatio({ x: 0, y: 2, z: 0 }, { x: 0, y: 2, z: 5 }, BOX)).toBe(0);
  });

  it('respects the padding by hitting earlier', () => {
    const plain = segmentAabbEntryRatio({ x: 0, y: 2, z: 5 }, { x: 0, y: 2, z: -5 }, BOX)!;
    const padded = segmentAabbEntryRatio({ x: 0, y: 2, z: 5 }, { x: 0, y: 2, z: -5 }, BOX, 0.5)!;
    expect(padded).toBeLessThan(plain);
    expect(padded).toBeCloseTo(0.35, 6);
  });

  it('handles segments parallel to an axis that stay inside or outside the slab', () => {
    expect(
      segmentAabbEntryRatio({ x: -5, y: 2, z: 0 }, { x: 5, y: 2, z: 0 }, BOX),
    ).toBeCloseTo(0.4, 6);
    expect(
      segmentAabbEntryRatio({ x: -5, y: 2, z: 4 }, { x: 5, y: 2, z: 4 }, BOX),
    ).toBeNull();
  });
});

describe('resolveCameraOcclusion', () => {
  it('returns the desired position when nothing blocks the view', () => {
    const desired = { x: 0, y: 3, z: 5 };
    const result = resolveCameraOcclusion({ x: 0, y: 1.5, z: 0 }, desired, []);
    expect(result.hit).toBe(false);
    expect(result.distanceRatio).toBe(1);
    expect(result.position).toBe(desired);
  });

  it('pulls the camera in front of the nearest occluder with a safety margin', () => {
    const target = { x: 0, y: 1.5, z: 0 };
    const desired = { x: 0, y: 1.5, z: 5 };
    const result = resolveCameraOcclusion(target, desired, [WALL], { padding: 0.2, margin: 0.1 });
    expect(result.hit).toBe(true);
    // Padded wall face is z = 1.8 → entry at 0.36 of the 5 m segment.
    // The 0.1 m safety margin pulls the camera to z = 1.7.
    expect(result.position.x).toBeCloseTo(0, 6);
    expect(result.position.y).toBeCloseTo(1.5, 6);
    expect(result.position.z).toBeCloseTo(1.7, 6);
    expect(result.position.z).toBeLessThan(2);
    expect(result.distanceRatio).toBeCloseTo(1.7 / 5, 6);
  });

  it('uses the closest of several occluders', () => {
    const target = { x: 0, y: 1.5, z: 0 };
    const desired = { x: 0, y: 1.5, z: 8 };
    const far: Aabb3D = { minX: -1, maxX: 1, minY: 0, maxY: 4, minZ: 5, maxZ: 6 };
    const result = resolveCameraOcclusion(target, desired, [far, WALL], { padding: 0, margin: 0 });
    expect(result.hit).toBe(true);
    expect(result.position.z).toBeCloseTo(2, 5);
    // Order must not matter.
    const reversed = resolveCameraOcclusion(target, desired, [WALL, far], { padding: 0, margin: 0 });
    expect(reversed.position.z).toBeCloseTo(2, 5);
  });

  it('keeps the camera on the target→desired ray', () => {
    const target = { x: 0, y: 1.5, z: 1 };
    const desired = { x: 1.5, y: 3.5, z: 5 };
    const result = resolveCameraOcclusion(target, desired, [WALL], { padding: 0.28, margin: 0.12 });
    expect(result.hit).toBe(true);
    const ratio = result.distanceRatio;
    expect(ratio).toBeGreaterThan(0);
    expect(ratio).toBeLessThan(1);
    expect(result.position.x).toBeCloseTo(target.x + (desired.x - target.x) * ratio, 6);
    expect(result.position.y).toBeCloseTo(target.y + (desired.y - target.y) * ratio, 6);
    expect(result.position.z).toBeCloseTo(target.z + (desired.z - target.z) * ratio, 6);
  });

  it('keeps the desired position when the occluder is beside the view ray', () => {
    const target = { x: 0, y: 1.5, z: 0 };
    const desired = { x: 0, y: 1.5, z: 5 };
    const side: Aabb3D = { minX: 4, maxX: 6, minY: 0, maxY: 4, minZ: 2, maxZ: 3 };
    const result = resolveCameraOcclusion(target, desired, [side], { padding: 0.28, margin: 0.12 });
    expect(result.hit).toBe(false);
    expect(result.position).toBe(desired);
    // The same ray against a wall directly ahead is blocked, proving the side box is the only variable.
    const blocked = resolveCameraOcclusion(target, desired, [side, WALL], { padding: 0.28, margin: 0.12 });
    expect(blocked.hit).toBe(true);
  });

  it('ignores an occluder that contains the follow target (elevated floor/terrace case)', () => {
    // Building volume covers the whole footprint including the air above the roof.
    // The player stands on the roof (target above the real floor but inside the box).
    const building: Aabb3D = { minX: -10, maxX: 10, minY: 0, maxY: 20, minZ: -10, maxZ: 10 };
    const target = { x: 0, y: 17.6, z: 0 };
    const desired = { x: 0, y: 18.8, z: 5.6 };
    expect(pointInsideAabb(target, building, 0.28)).toBe(true);
    const result = resolveCameraOcclusion(target, desired, [building], { padding: 0.28, margin: 0.12 });
    expect(result.hit).toBe(false);
    expect(result.position).toEqual(desired);
    expect(result.distanceRatio).toBe(1);
  });

  it('still blocks a different building even when the player is inside their own building volume', () => {
    const selfBuilding: Aabb3D = { minX: -10, maxX: 10, minY: 0, maxY: 20, minZ: -10, maxZ: 10 };
    const neighbourWall: Aabb3D = { minX: -2, maxX: 2, minY: 0, maxY: 20, minZ: 2, maxZ: 3.5 };
    const target = { x: 0, y: 17.6, z: 0 };
    const desired = { x: 0, y: 17.6, z: 6 };
    const result = resolveCameraOcclusion(target, desired, [selfBuilding, neighbourWall], { padding: 0.28, margin: 0.12 });
    expect(result.hit).toBe(true);
    expect(result.position.z).toBeLessThan(desired.z);
    expect(result.position.z).toBeLessThan(2);
  });
});

interface FakeTarget {
  addEventListener(type: string, listener: (event: unknown) => void): void;
  removeEventListener(type: string, listener: (event: unknown) => void): void;
  listenerCount(type: string): number;
  [key: string]: unknown;
}

function fakeTarget(): FakeTarget {
  const listeners = new Map<string, Set<(event: unknown) => void>>();
  return {
    addEventListener(type, listener) {
      const set = listeners.get(type) ?? new Set();
      set.add(listener);
      listeners.set(type, set);
    },
    removeEventListener(type, listener) {
      listeners.get(type)?.delete(listener);
    },
    listenerCount(type: string) {
      return listeners.get(type)?.size ?? 0;
    },
  };
}

describe('CameraController occlusion integration', () => {
  it('pulls the camera ahead of a building wall behind the player', () => {
    const camera = new PerspectiveCamera(60, 1.6, 0.1, 100);
    const canvas = fakeTarget();
    const win = fakeTarget();
    const doc = fakeTarget();
    doc.pointerLockElement = null;

    // Building south of the player: with yaw = 0 the camera sits on +Z, inside the wall.
    const wall: Aabb3D = { minX: -4, maxX: 4, minY: 0, maxY: 8, minZ: 2.5, maxZ: 9 };
    const config = { ...DEFAULT_CAMERA_CONFIGURATION };
    const controller = new CameraController(
      camera,
      canvas as unknown as HTMLCanvasElement,
      config,
      {
        windowTarget: win as unknown as Window,
        documentTarget: doc as unknown as Document,
        getOccluders: () => [wall],
      },
    );

    controller.yaw = 0;
    controller.pitch = 0.3;
    controller.update(1 / 60, { x: 0, y: 0, z: 0 });

    expect(controller.isOccluded).toBe(true);
    // Camera stays in front of the padded wall face (z = 2.5 − 0.28) with the 0.12 margin.
    expect(camera.position.z).toBeLessThan(2.5);
    expect(camera.position.z).toBeGreaterThan(1.5);
    expect(camera.position.y).toBeGreaterThanOrEqual(0.3);
    controller.dispose();
  });

  it('keeps the full orbit distance when the view ray is clear, and releases listeners on dispose', () => {
    const camera = new PerspectiveCamera(60, 1.6, 0.1, 100);
    const canvas = fakeTarget();
    const win = fakeTarget();
    const doc = fakeTarget();
    doc.pointerLockElement = null;
    const config = { ...DEFAULT_CAMERA_CONFIGURATION };
    let occluders: Aabb3D[] = [];
    const controller = new CameraController(
      camera,
      canvas as unknown as HTMLCanvasElement,
      config,
      {
        windowTarget: win as unknown as Window,
        documentTarget: doc as unknown as Document,
        getOccluders: () => occluders,
      },
    );
    controller.yaw = 0;
    controller.pitch = 0.3;
    controller.update(1 / 60, { x: 0, y: 0, z: 0 });
    expect(controller.isOccluded).toBe(false);
    const freeZ = camera.position.z;

    occluders = [{ minX: -4, maxX: 4, minY: 0, maxY: 8, minZ: 2.5, maxZ: 9 }];
    controller.update(1 / 60, { x: 0, y: 0, z: 0 });
    expect(controller.isOccluded).toBe(true);
    expect(camera.position.z).toBeLessThan(freeZ - 1);

    // Moving away from the wall restores the orbit distance.
    occluders = [];
    controller.update(1 / 60, { x: 0, y: 0, z: 0 });
    expect(controller.isOccluded).toBe(false);
    expect(camera.position.z).toBeCloseTo(freeZ, 5);

    controller.dispose();
    expect(win.listenerCount('mousemove')).toBe(0);
    expect(win.listenerCount('mouseup')).toBe(0);
    expect(doc.listenerCount('pointerlockchange')).toBe(0);
  });

  it('never lets the camera drop below the floor clamp', () => {
    const camera = new PerspectiveCamera(60, 1.6, 0.1, 100);
    const canvas = fakeTarget();
    const win = fakeTarget();
    const doc = fakeTarget();
    doc.pointerLockElement = null;
    const controller = new CameraController(
      camera,
      canvas as unknown as HTMLCanvasElement,
      { ...DEFAULT_CAMERA_CONFIGURATION },
      {
        windowTarget: win as unknown as Window,
        documentTarget: doc as unknown as Document,
      },
    );
    controller.pitch = -10;
    controller.update(1 / 60, { x: 0, y: 0, z: 0 });
    expect(camera.position.y).toBeGreaterThanOrEqual(0.3);
    controller.dispose();
  });
});
