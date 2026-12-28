import { describe, expect, it } from 'vitest';
import { PerspectiveCamera, Vector3 } from 'three';
import {
  DEFAULT_CAMERA_CONFIGURATION,
  type ThirdPersonCameraConfiguration,
} from '../../src/world/CameraConfiguration';
import {
  applyLookDelta,
  CameraController,
  clampPitch,
  computeOrbitOffset,
  SEATED_CAMERA_CONFIGURATION,
} from '../../src/world/CameraController';
import type { Aabb3D } from '../../src/physics/CameraCollision';

const CONFIG: ThirdPersonCameraConfiguration = { ...DEFAULT_CAMERA_CONFIGURATION };

describe('third-person camera math', () => {
  it('clamps pitch to the configured vertical limits', () => {
    expect(clampPitch(-10, CONFIG.minPitch, CONFIG.maxPitch)).toBe(CONFIG.minPitch);
    expect(clampPitch(10, CONFIG.minPitch, CONFIG.maxPitch)).toBe(CONFIG.maxPitch);
    expect(clampPitch(0.2, CONFIG.minPitch, CONFIG.maxPitch)).toBe(0.2);
  });

  it('places the camera behind the player at yaw 0', () => {
    const offset = computeOrbitOffset(0, 0, CONFIG);
    expect(offset.x).toBeCloseTo(0, 6);
    expect(offset.z).toBeCloseTo(CONFIG.distance, 6);
    expect(offset.y).toBeCloseTo(CONFIG.height, 6);
  });

  it('raises the camera and shortens horizontal distance as pitch increases', () => {
    const level = computeOrbitOffset(0, 0, CONFIG);
    const high = computeOrbitOffset(0, CONFIG.maxPitch, CONFIG);

    expect(high.y).toBeGreaterThan(level.y);
    expect(high.z).toBeLessThan(level.z);
    expect(high.z).toBeGreaterThan(0);
    expect(Math.hypot(high.x, high.z)).toBeCloseTo(
      CONFIG.distance * Math.cos(CONFIG.maxPitch),
      6,
    );
  });

  it('orbits around the player when yaw changes', () => {
    const right = computeOrbitOffset(Math.PI / 2, 0, CONFIG);
    expect(right.x).toBeCloseTo(CONFIG.distance, 6);
    expect(right.z).toBeCloseTo(0, 6);

    const back = computeOrbitOffset(Math.PI, 0, CONFIG);
    expect(back.x).toBeCloseTo(0, 6);
    expect(back.z).toBeCloseTo(-CONFIG.distance, 6);
  });

  it('turns the view with mouse movement and limits vertical rotation', () => {
    const start = applyLookDelta(0, 0, 100, 0, CONFIG);
    expect(start.yaw).toBeCloseTo(-100 * CONFIG.sensitivity, 6);
    expect(start.pitch).toBeCloseTo(0, 6);

    const up = applyLookDelta(0, 0, 0, -1000, CONFIG);
    expect(up.pitch).toBe(CONFIG.minPitch);

    const down = applyLookDelta(0, 0, 0, 1000, CONFIG);
    expect(down.pitch).toBe(CONFIG.maxPitch);
  });

  it('keeps yaw wrapped within [-PI, PI] after large mouse movements', () => {
    const result = applyLookDelta(0, 0, 100000, 0, CONFIG);
    expect(result.yaw).toBeGreaterThanOrEqual(-Math.PI);
    expect(result.yaw).toBeLessThanOrEqual(Math.PI);
  });
});

// --- Seated panoramic camera ---------------------------------------------------

type Listener = (event: Record<string, unknown>) => void;

interface StubTarget {
  addEventListener(type: string, fn: Listener): void;
  removeEventListener(type: string, fn: Listener): void;
  dispatch(type: string, event: Record<string, unknown>): void;
}

function makeStubTarget() {
  const listeners = new Map<string, Set<Listener>>();
  const target: StubTarget = {
    addEventListener(type, fn) {
      let set = listeners.get(type);
      if (!set) { set = new Set(); listeners.set(type, set); }
      set.add(fn);
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn);
    },
    dispatch(type, event) {
      for (const fn of listeners.get(type) ?? []) fn(event);
    },
  };
  return { target: Object.assign(target, { listeners }), listeners };
}

/** Shortest signed angular difference in [-PI, PI]. */
function angleDiff(a: number, b: number): number {
  return Math.atan2(Math.sin(a - b), Math.cos(a - b));
}

const SEAT = { x: 4, y: 0, z: -2, facingYaw: Math.PI / 2 };
const PIVOT = new Vector3(SEAT.x, SEAT.y + SEATED_CAMERA_CONFIGURATION.targetHeight, SEAT.z);

function createHarness(occluders: Aabb3D[] = []) {
  const camera = new PerspectiveCamera(60, 16 / 9, 0.1, 800);
  const canvasStub = Object.assign(makeStubTarget().target, { requestPointerLock: () => undefined });
  const docStub = Object.assign(makeStubTarget().target, {
    pointerLockElement: null as unknown,
    exitPointerLock: () => undefined,
  });
  const winStub = makeStubTarget().target;
  const controller = new CameraController(
    camera,
    canvasStub as unknown as HTMLCanvasElement,
    CONFIG,
    {
      windowTarget: winStub as unknown as Window,
      documentTarget: docStub as unknown as Document,
      getOccluders: occluders.length > 0 ? () => occluders : undefined,
    },
  );
  const run = (seconds: number, dt = 1 / 60): void => {
    const frames = Math.max(1, Math.round(seconds / dt));
    for (let i = 0; i < frames; i += 1) controller.update(dt, SEAT, {});
  };
  const look = (dx: number, dy: number): void => {
    docStub.pointerLockElement = canvasStub;
    winStub.dispatch('mousemove', { movementX: dx, movementY: dy });
  };
  const pivotDistance = (): number => Math.hypot(camera.position.x - PIVOT.x, camera.position.z - PIVOT.z);
  const aimedAtPivot = (): number => {
    const dir = camera.getWorldDirection(new Vector3());
    // Seated look target sits slightly below the head pivot (see CameraController).
    const look = new Vector3(PIVOT.x, PIVOT.y - 0.06, PIVOT.z);
    const toLook = look.sub(camera.position).normalize();
    return dir.dot(toLook);
  };
  return { camera, controller, run, look, pivotDistance, aimedAtPivot, docStub, canvasStub, winStub };
}

describe('seated panoramic camera', () => {
  it('uses comfortable framing: seated height, narrower FOV and bounded pitch', () => {
    const cfg = SEATED_CAMERA_CONFIGURATION;
    expect(cfg.fov).toBeLessThan(60);
    expect(cfg.fov).toBeGreaterThanOrEqual(50);
    expect(cfg.targetHeight).toBeGreaterThan(0.8);
    expect(cfg.targetHeight).toBeLessThan(1.2);
    expect(cfg.minPitch).toBeLessThanOrEqual(0);
    expect(cfg.maxPitch).toBeGreaterThan(0.4);
    expect(cfg.maxPitch).toBeLessThan(1.2);
    expect(cfg.minHorizontalDistance).toBeGreaterThanOrEqual(1.0);
    expect(cfg.distance).toBeLessThan(DEFAULT_CAMERA_CONFIGURATION.distance);
  });

  it('blends smoothly into the seated view and frames the seated person from behind', () => {
    const h = createHarness();
    h.controller.yaw = 0.6;
    h.controller.pitch = 0.3;
    h.run(0.5);
    expect(h.controller.isSeatedView()).toBe(false);
    expect(h.controller.getSeatedBlend()).toBe(0);
    const startPos = h.camera.position.clone();
    const startFov = h.camera.fov;
    expect(startFov).toBe(60);

    h.controller.enterSeatedView(SEAT);
    expect(h.controller.isSeatedView()).toBe(true);
    h.controller.update(1 / 60, SEAT, {});
    const firstBlend = h.controller.getSeatedBlend();
    expect(firstBlend).toBeGreaterThan(0);
    expect(firstBlend).toBeLessThan(0.3);
    // One frame in, the camera is still close to the normal view (no snap).
    expect(h.camera.position.distanceTo(startPos)).toBeLessThan(1.5);
    expect(h.camera.fov).toBeLessThan(startFov);
    expect(h.camera.fov).toBeGreaterThan(SEATED_CAMERA_CONFIGURATION.fov);

    // Blend weight and FOV converge monotonically.
    let previousBlend = firstBlend;
    let previousFov = h.camera.fov;
    for (let i = 0; i < 30; i += 1) {
      h.controller.update(1 / 60, SEAT, {});
      const blend = h.controller.getSeatedBlend();
      expect(blend).toBeGreaterThanOrEqual(previousBlend);
      expect(h.camera.fov).toBeLessThanOrEqual(previousFov + 1e-6);
      previousBlend = blend;
      previousFov = h.camera.fov;
    }
    h.run(2);
    expect(h.controller.getSeatedBlend()).toBeGreaterThan(0.999);
    expect(h.camera.fov).toBeCloseTo(SEATED_CAMERA_CONFIGURATION.fov, 1);

    // Fully seated: behind the seat, at seated-head height, looking at the pivot.
    const cfg = SEATED_CAMERA_CONFIGURATION;
    const expected = computeOrbitOffset(SEAT.facingYaw + Math.PI, cfg.initialPitch, cfg);
    expect(h.camera.position.x).toBeCloseTo(PIVOT.x + expected.x, 1);
    expect(h.camera.position.z).toBeCloseTo(PIVOT.z + expected.z, 1);
    expect(h.camera.position.y).toBeCloseTo(PIVOT.y + expected.y, 1);
    expect(h.camera.position.y).toBeGreaterThan(PIVOT.y);
    expect(h.pivotDistance()).toBeCloseTo(cfg.distance * Math.cos(cfg.initialPitch), 1);
    expect(h.aimedAtPivot()).toBeGreaterThan(0.999);
    h.controller.dispose();
  });

  it('pans around the seated person without changing the normal camera or moving the character', () => {
    const h = createHarness();
    h.controller.yaw = 0.6;
    h.controller.pitch = 0.3;
    h.run(0.5);
    h.controller.enterSeatedView(SEAT);
    h.run(2);
    const seatedYaw = h.controller.yaw;
    const seatedPitch = h.controller.pitch;
    const radius = h.pivotDistance();
    const height = h.camera.position.y;
    const beforeAzimuth = Math.atan2(h.camera.position.z - PIVOT.z, h.camera.position.x - PIVOT.x);

    h.look(240, 0);
    // Normal orbit state is untouched while seated.
    expect(h.controller.yaw).toBe(seatedYaw);
    expect(h.controller.pitch).toBe(seatedPitch);
    // Damped: the first frame only rotates a fraction of the target delta.
    h.controller.update(1 / 60, SEAT, {});
    const midAzimuth = Math.atan2(h.camera.position.z - PIVOT.z, h.camera.position.x - PIVOT.x);
    expect(Math.abs(angleDiff(midAzimuth, beforeAzimuth))).toBeLessThan(0.2);
    h.run(1.5);
    const afterAzimuth = Math.atan2(h.camera.position.z - PIVOT.z, h.camera.position.x - PIVOT.x);
    expect(Math.abs(angleDiff(afterAzimuth, beforeAzimuth))).toBeGreaterThan(0.2);
    expect(Math.abs(angleDiff(afterAzimuth, beforeAzimuth))).toBeLessThan(Math.PI);
    // Orbit only: same radius/height around the anchor, always aimed at it.
    expect(h.pivotDistance()).toBeCloseTo(radius, 2);
    expect(h.camera.position.y).toBeCloseTo(height, 2);
    expect(h.aimedAtPivot()).toBeGreaterThan(0.999);
    expect(h.controller.yaw).toBe(seatedYaw);
    expect(h.controller.pitch).toBe(seatedPitch);
    h.controller.dispose();
  });

  it('clamps seated pitch to comfort limits and never dips below the seated head floor', () => {
    const h = createHarness();
    h.run(0.5);
    h.controller.enterSeatedView(SEAT);
    h.run(1.5);

    h.look(0, 100000);
    h.run(3);
    const cfg = SEATED_CAMERA_CONFIGURATION;
    const maxPitch = cfg.maxPitch;
    // Pitch is the orbit pitch on top of the configured base height.
    const orbitPitch = (): number => Math.atan2(
      h.camera.position.y - PIVOT.y - cfg.height,
      h.pivotDistance(),
    );
    expect(orbitPitch()).toBeLessThanOrEqual(maxPitch + 0.01);
    expect(orbitPitch()).toBeGreaterThan(maxPitch - 0.05);
    expect(h.camera.position.y).toBeLessThanOrEqual(PIVOT.y + cfg.height + cfg.distance * Math.sin(maxPitch) + 0.02);
    expect(h.aimedAtPivot()).toBeGreaterThan(0.999);

    h.look(0, -200000);
    h.run(3);
    const minPitch = cfg.minPitch;
    expect(orbitPitch()).toBeGreaterThanOrEqual(minPitch - 0.01);
    expect(orbitPitch()).toBeLessThan(minPitch + 0.05);
    expect(h.camera.position.y).toBeGreaterThanOrEqual(SEAT.y + 0.55);
    expect(h.aimedAtPivot()).toBeGreaterThan(0.999);
    h.controller.dispose();
  });

  it('pulls the camera in for occluders but never through the seated character', () => {
    // Wall between the seat and the default camera position (camera sits at -X).
    // It pulls the camera in from ~3.2 m to roughly 1.6 m, but stays outside
    // the minimum radius around the seated character.
    const wall: Aabb3D = { minX: 1.2, maxX: 2.4, minY: 0, maxY: 4, minZ: -3.5, maxZ: -0.5 };
    const h = createHarness([wall]);
    h.run(0.5);
    h.controller.enterSeatedView(SEAT);
    h.run(2.5);
    expect(h.controller.getSeatedBlend()).toBeGreaterThan(0.999);
    expect(h.pivotDistance()).toBeLessThan(1.6);
    expect(h.pivotDistance()).toBeGreaterThan(SEATED_CAMERA_CONFIGURATION.minHorizontalDistance + 0.02);
    expect(h.aimedAtPivot()).toBeGreaterThan(0.999);
    expect(h.controller.isOccluded).toBe(true);

    // Occluder right behind the seated person: the pull-in is clamped to the
    // minimum radius so the view never enters the character/bench.
    const close: Aabb3D = { minX: 3.3, maxX: 3.6, minY: 0, maxY: 4, minZ: -3.5, maxZ: -0.5 };
    const h2 = createHarness([close]);
    h2.run(0.5);
    h2.controller.enterSeatedView(SEAT);
    h2.run(2.5);
    expect(h2.pivotDistance()).toBeGreaterThanOrEqual(SEATED_CAMERA_CONFIGURATION.minHorizontalDistance - 1e-3);
    expect(h2.camera.position.y).toBeGreaterThanOrEqual(SEAT.y + 0.55);
    expect(h2.aimedAtPivot()).toBeGreaterThan(0.999);
    h.controller.dispose();
    h2.controller.dispose();
  });

  it('glides back to the normal third-person camera when standing up and restores FOV', () => {
    const h = createHarness();
    h.controller.yaw = 0.3;
    h.controller.pitch = 0.25;
    h.run(0.5);
    const normalPos = h.camera.position.clone();

    h.controller.enterSeatedView(SEAT);
    h.run(2);
    expect(h.controller.getSeatedBlend()).toBeGreaterThan(0.999);
    expect(h.camera.fov).toBeCloseTo(SEATED_CAMERA_CONFIGURATION.fov, 1);

    h.controller.leaveSeatedView();
    expect(h.controller.isSeatedView()).toBe(false);
    h.controller.update(1 / 60, SEAT, {});
    const blendAfterLeave = h.controller.getSeatedBlend();
    expect(blendAfterLeave).toBeGreaterThan(0.75); // eases out, no snap
    expect(blendAfterLeave).toBeLessThan(1);

    let previous = blendAfterLeave;
    for (let i = 0; i < 20; i += 1) {
      h.controller.update(1 / 60, SEAT, {});
      const blend = h.controller.getSeatedBlend();
      expect(blend).toBeLessThanOrEqual(previous + 1e-9);
      previous = blend;
    }
    h.run(2.5);
    expect(h.controller.getSeatedBlend()).toBe(0);
    expect(h.camera.fov).toBeCloseTo(60, 3);
    expect(h.camera.position.distanceTo(normalPos)).toBeLessThan(0.05);
    expect(h.controller.yaw).toBe(0.3);
    expect(h.controller.pitch).toBe(0.25);
    h.controller.dispose();
  });

  it('returns smoothly to first-person view after standing up if first person was active', () => {
    const h = createHarness();
    h.controller.setMode('first');
    h.run(0.5);
    expect(h.camera.position.y).toBeCloseTo(1.55, 5);
    h.controller.enterSeatedView(SEAT);
    h.run(2);
    expect(h.controller.getSeatedBlend()).toBeGreaterThan(0.999);
    expect(h.pivotDistance()).toBeGreaterThan(SEATED_CAMERA_CONFIGURATION.minHorizontalDistance);

    h.controller.leaveSeatedView();
    h.run(2.5);
    expect(h.controller.getSeatedBlend()).toBe(0);
    expect(h.camera.fov).toBeCloseTo(60, 3);
    expect(h.camera.position.x).toBeCloseTo(SEAT.x, 4);
    expect(h.camera.position.z).toBeCloseTo(SEAT.z, 4);
    expect(h.camera.position.y).toBeCloseTo(1.55, 4);
    h.controller.dispose();
  });

  it('removes listeners on dispose', () => {
    const h = createHarness();
    h.controller.dispose();
    expect(h.winStub.listeners.get('mousemove')?.size ?? 0).toBe(0);
    expect(h.canvasStub.listeners.get('mousedown')?.size ?? 0).toBe(0);
  });

  it('does not collapse third-person camera when the target is on an elevated terrace inside a building volume', () => {
    // Real bug case: Lote 11 total building box covers 0..18.6m; player stands on roof at y=16.12 (target 17.62).
    const buildingVolume: Aabb3D = { minX: 137, maxX: 155, minY: 0, maxY: 18.6, minZ: -61, maxZ: -27 };
    const h = createHarness([buildingVolume]);
    // Place camera behind a player standing on the terrace.
    const rooftopPlayer = { x: 152.5, y: 16.12, z: -36, facingYaw: -Math.PI / 2 };
    h.controller.yaw = Math.PI / 2; // behind player facing -X
    h.controller.pitch = 0.3;
    h.controller.update(1 / 60, rooftopPlayer, { playerFacingYaw: rooftopPlayer.facingYaw, isMoving: false });
    h.controller.update(1 / 60, rooftopPlayer, { playerFacingYaw: rooftopPlayer.facingYaw, isMoving: false });

    expect(h.controller.isOccluded).toBe(false);
    const dist = Math.hypot(
      h.camera.position.x - rooftopPlayer.x,
      h.camera.position.y - (rooftopPlayer.y + DEFAULT_CAMERA_CONFIGURATION.targetHeight),
      h.camera.position.z - rooftopPlayer.z,
    );
    expect(dist).toBeGreaterThan(3.5);
    expect(h.camera.position.y).toBeGreaterThan(rooftopPlayer.y + 1);
  });
});
