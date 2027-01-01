import { Vector3 } from 'three';
import type { PerspectiveCamera } from 'three';
import type { ThirdPersonCameraConfiguration } from './CameraConfiguration';
import type { Vector3Like } from '../physics/PhysicsWorld';
import { resolveCameraOcclusion, type Aabb3D } from '../physics/CameraCollision';

export type CameraMode = 'third' | 'first';

export interface OrbitOffset {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** Clamps camera pitch to the configured vertical limits. */
export function clampPitch(pitch: number, minPitch: number, maxPitch: number): number {
  return Math.min(maxPitch, Math.max(minPitch, pitch));
}

/**
 * Camera offset relative to the follow target. With yaw = 0 the camera sits
 * behind the target on +Z and looks toward -Z (the player's forward).
 */
export function computeOrbitOffset(
  yaw: number,
  pitch: number,
  config: ThirdPersonCameraConfiguration,
): OrbitOffset {
  const horizontal = config.distance * Math.cos(pitch);
  return {
    x: Math.sin(yaw) * horizontal,
    y: config.height + config.distance * Math.sin(pitch),
    z: Math.cos(yaw) * horizontal,
  };
}

/** Applies a mouse delta (pixels) to yaw/pitch, respecting pitch limits. */
export function applyLookDelta(
  yaw: number,
  pitch: number,
  deltaX: number,
  deltaY: number,
  config: ThirdPersonCameraConfiguration,
): { yaw: number; pitch: number } {
  const rawYaw = yaw - deltaX * config.sensitivity;
  return {
    yaw: Math.atan2(Math.sin(rawYaw), Math.cos(rawYaw)),
    pitch: clampPitch(pitch + deltaY * config.sensitivity, config.minPitch, config.maxPitch),
  };
}

/** Anchor for the seated panoramic view (feet position on the seat + facing). */
export interface SeatedCameraAnchor {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly facingYaw: number;
}

export interface SeatedCameraConfiguration extends ThirdPersonCameraConfiguration {
  /** Field of view used while seated (degrees). */
  readonly fov: number;
  /** Minimum horizontal radius around the pivot (never enters the seated character). */
  readonly minHorizontalDistance: number;
  /** Exponential smoothing rate for the panoramic look target (1/s). */
  readonly lookSmoothing: number;
  /** Exponential smoothing rate for entering/leaving the seated state (1/s). */
  readonly blendSmoothing: number;
}

/**
 * Seated panoramic camera: a closer, comfortable orbit around the seated
 * person at seated-head height, with gentle pitch limits and damped rotation.
 * It is an independent camera state: the player controller is frozen while it
 * is active and the camera glides in/out instead of snapping.
 */
export const SEATED_CAMERA_CONFIGURATION: SeatedCameraConfiguration = {
  distance: 3.3,
  height: 0.25,
  targetHeight: 0.98,
  minPitch: -0.1,
  maxPitch: 0.85,
  initialPitch: 0.2,
  sensitivity: 0.0022,
  followSmoothing: 6,
  fov: 56,
  minHorizontalDistance: 1.2,
  lookSmoothing: 11,
  blendSmoothing: 7,
};

export interface CameraControllerOptions {
  windowTarget?: Window;
  documentTarget?: Document;
  /** Optional occluder provider (buildings, kiosks, containers). */
  getOccluders?: () => readonly Aabb3D[];
}

export interface CameraUpdateOptions {
  readonly playerFacingYaw?: number;
  readonly isMoving?: boolean;
  /** True only while the player is actively walking/pushing forward. */
  readonly isMovingForward?: boolean;
  /** Indoor mode: shorter orbit, no go-through-wall angles, no auto-recenter. */
  readonly indoor?: boolean;
  readonly firstPersonEyeHeight?: number;
}

/**
 * Third/first-person camera. Mouse look uses Pointer Lock when available and
 * falls back to click-drag. The follow target is exponentially smoothed.
 */
export class CameraController {
  public yaw = 0;
  public pitch: number;

  private readonly camera: PerspectiveCamera;
  private readonly canvas: HTMLCanvasElement;
  private readonly config: ThirdPersonCameraConfiguration;
  private readonly win: Window;
  private readonly doc: Document;
  private readonly getOccluders: (() => readonly Aabb3D[]) | null;
  private readonly target = new Vector3();
  private occluded = false;
  private initialized = false;
  private dragging = false;
  private lastClientX = 0;
  private lastClientY = 0;
  private disposed = false;
  private enabled = true;
  private mode: CameraMode = 'third';
  private autoRecenter = true;
  private lastManualLookAt = -Infinity;
  private readonly recenterDelayMs = 900;
  private readonly recenterSpeed = 2.2;
  private readonly baseFov: number;
  private seated: {
    anchor: { x: number; y: number; z: number };
    active: boolean;
    weight: number;
    yaw: number;
    pitch: number;
    targetYaw: number;
    targetPitch: number;
  } | null = null;
  private readonly normalPos = new Vector3();
  private readonly normalLook = new Vector3();
  private readonly seatedPos = new Vector3();
  private readonly seatedLook = new Vector3();
  private readonly tmpLook = new Vector3();

  public constructor(
    camera: PerspectiveCamera,
    canvas: HTMLCanvasElement,
    config: ThirdPersonCameraConfiguration,
    options: CameraControllerOptions = {},
  ) {
    this.camera = camera;
    this.canvas = canvas;
    this.config = config;
    this.baseFov = camera.fov;
    this.pitch = config.initialPitch;
    this.win = options.windowTarget ?? window;
    this.doc = options.documentTarget ?? document;
    this.getOccluders = options.getOccluders ?? null;

    this.canvas.addEventListener('mousedown', this.onMouseDown);
    this.win.addEventListener('mousemove', this.onMouseMove);
    this.win.addEventListener('mouseup', this.onMouseUp);
    this.win.addEventListener('blur', this.onBlur);
    this.doc.addEventListener('pointerlockchange', this.onPointerLockChange);
  }

  public get isPointerLocked(): boolean {
    return this.doc.pointerLockElement === this.canvas;
  }

  /** True when the last update pulled the camera in front of an occluder. */
  public get isOccluded(): boolean {
    return this.occluded;
  }

  public setSensitivity(multiplier: number): void {
    const base = 0.0022;
    (this.config as any).sensitivity = base * Math.max(0.2, Math.min(3, multiplier));
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.dragging = false;
      if (this.isPointerLocked) {
        try { this.doc.exitPointerLock(); } catch { /* ignore */ }
      }
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public getMode(): CameraMode { return this.mode; }

  public setMode(mode: CameraMode): void {
    if (this.mode === mode) return;
    this.mode = mode;
    if (mode === 'first') {
      // Keep current yaw/pitch; first-person uses same orientation.
      this.occluded = false;
    }
  }

  public toggleMode(): CameraMode {
    this.setMode(this.mode === 'third' ? 'first' : 'third');
    return this.mode;
  }

  public setAutoRecenter(enabled: boolean): void { this.autoRecenter = enabled; }
  public isAutoRecenterEnabled(): boolean { return this.autoRecenter; }

  /**
   * Drops the smoothed follow target so the next update snaps to the player.
   * Called after teleports, interior transitions and map-driven moves.
   */
  public snapTarget(): void {
    this.initialized = false;
  }

  /**
   * Enters the seated panoramic state. Safe to call once per sitting; the
   * transition blends smoothly from the current view over a few frames.
   */
  public enterSeatedView(anchor: SeatedCameraAnchor): void {
    const cfg = SEATED_CAMERA_CONFIGURATION;
    const behind = wrapAngle(anchor.facingYaw + Math.PI);
    if (this.seated) {
      this.seated.anchor = { x: anchor.x, y: anchor.y, z: anchor.z };
      this.seated.active = true;
      this.seated.targetYaw = behind;
      return;
    }
    this.seated = {
      anchor: { x: anchor.x, y: anchor.y, z: anchor.z },
      active: true,
      weight: 0,
      // Start from the current orbit angle so the rotation eases into the
      // natural behind-the-seat framing instead of snapping.
      yaw: this.yaw,
      pitch: clampPitch(this.pitch, cfg.minPitch, cfg.maxPitch),
      targetYaw: behind,
      targetPitch: cfg.initialPitch,
    };
  }

  /** Leaves the seated state; the camera glides back to the normal follow camera. */
  public leaveSeatedView(): void {
    if (this.seated) {
      this.seated.active = false;
    }
  }

  public isSeatedView(): boolean {
    return this.seated?.active === true;
  }

  /** 0 = normal camera, 1 = fully seated panoramic camera. */
  public getSeatedBlend(): number {
    return this.seated?.weight ?? 0;
  }

  /**
   * Advances the camera. `targetPosition` is the player's feet position.
   */
  public update(deltaSeconds: number, targetPosition: Vector3Like, opts: CameraUpdateOptions = {}): void {
    const dt = Math.max(0, deltaSeconds);
    const desiredX = targetPosition.x;
    const desiredY = targetPosition.y + this.config.targetHeight;
    const desiredZ = targetPosition.z;

    if (!this.initialized) {
      this.target.set(desiredX, desiredY, desiredZ);
      this.initialized = true;
    } else {
      const alpha = 1 - Math.exp(-this.config.followSmoothing * dt);
      this.target.x += (desiredX - this.target.x) * alpha;
      this.target.y += (desiredY - this.target.y) * alpha;
      this.target.z += (desiredZ - this.target.z) * alpha;
    }

    if (this.mode === 'first') {
      const eye = opts.firstPersonEyeHeight ?? 1.55;
      const camY = Math.max(0.3, targetPosition.y + eye);
      this.camera.position.set(targetPosition.x, camY, targetPosition.z);
      // Look direction from yaw/pitch (same convention: yaw 0 looks toward -Z).
      const lookX = targetPosition.x - Math.sin(this.yaw) * Math.cos(this.pitch);
      const lookY = camY - Math.sin(this.pitch);
      const lookZ = targetPosition.z - Math.cos(this.yaw) * Math.cos(this.pitch);
      this.camera.lookAt(lookX, lookY, lookZ);
      this.occluded = false;
      this.normalPos.copy(this.camera.position);
      this.normalLook.set(lookX, lookY, lookZ);
      this.applySeatedBlend(dt);
      return;
    }

    // Auto-recenter in third person: only while moving forward and the user
    // hasn't looked manually recently. Any manual look cancels it.
    const indoor = opts.indoor === true;
    if (
      !indoor &&
      this.autoRecenter &&
      opts.isMovingForward === true &&
      typeof opts.playerFacingYaw === 'number'
    ) {
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (now - this.lastManualLookAt > this.recenterDelayMs) {
        const desiredYaw = wrapAngle(opts.playerFacingYaw - Math.PI);
        this.yaw = lerpAngle(this.yaw, desiredYaw, 1 - Math.exp(-this.recenterSpeed * dt));
      }
    }

    // Indoors the orbit is shortened and kept above the floor so it never
    // clips through walls/ceiling; occluder boxes still pull it in further.
    const orbitConfig = indoor
      ? { ...this.config, distance: Math.min(this.config.distance, 2.2), height: Math.min(this.config.height, 0.35) }
      : this.config;
    const orbitPitch = indoor ? clampPitch(this.pitch, 0.04, 0.9) : this.pitch;
    const offset = computeOrbitOffset(this.yaw, orbitPitch, orbitConfig);
    const desired = {
      x: this.target.x + offset.x,
      y: Math.max(indoor ? 0.45 : 0.3, this.target.y + offset.y),
      z: this.target.z + offset.z,
    };

    let resolved = desired;
    this.occluded = false;
    if (this.getOccluders) {
      const occluders = this.getOccluders();
      if (occluders.length > 0) {
        const result = resolveCameraOcclusion(
          { x: this.target.x, y: this.target.y, z: this.target.z },
          desired,
          occluders,
          { padding: 0.28, margin: 0.12 },
        );
        if (result.hit) {
          resolved = {
            x: result.position.x,
            y: Math.max(0.3, result.position.y),
            z: result.position.z,
          };
          this.occluded = true;
        }
      }
    }

    this.camera.position.set(resolved.x, resolved.y, resolved.z);
    this.camera.lookAt(this.target.x, this.target.y, this.target.z);
    this.normalPos.copy(this.camera.position);
    this.normalLook.copy(this.target);
    this.applySeatedBlend(dt);
  }

  /**
   * Computes the seated panoramic camera and blends it with the normal camera
   * according to the eased transition weight. Runs no-op when never seated.
   */
  private applySeatedBlend(dt: number): void {
    const s = this.seated;
    if (!s) {
      if (Math.abs(this.camera.fov - this.baseFov) > 0.01) {
        this.camera.fov = this.baseFov;
        this.camera.updateProjectionMatrix();
      }
      return;
    }
    const cfg = SEATED_CAMERA_CONFIGURATION;
    const lookAlpha = 1 - Math.exp(-cfg.lookSmoothing * dt);
    const blendAlpha = 1 - Math.exp(-cfg.blendSmoothing * dt);
    s.yaw = lerpAngle(s.yaw, s.targetYaw, lookAlpha);
    s.pitch += (s.targetPitch - s.pitch) * lookAlpha;
    const goal = s.active ? 1 : 0;
    s.weight += (goal - s.weight) * blendAlpha;

    const pivotX = s.anchor.x;
    const pivotY = s.anchor.y + cfg.targetHeight;
    const pivotZ = s.anchor.z;
    const offset = computeOrbitOffset(
      s.yaw,
      clampPitch(s.pitch, cfg.minPitch, cfg.maxPitch),
      cfg,
    );
    let desiredX = pivotX + offset.x;
    let desiredY = Math.max(s.anchor.y + 0.55, pivotY + offset.y);
    let desiredZ = pivotZ + offset.z;
    let hit = false;
    if (this.getOccluders) {
      const occluders = this.getOccluders();
      if (occluders.length > 0) {
        const result = resolveCameraOcclusion(
          { x: pivotX, y: pivotY, z: pivotZ },
          { x: desiredX, y: desiredY, z: desiredZ },
          occluders,
          { padding: 0.22, margin: 0.1 },
        );
        if (result.hit) {
          hit = true;
          desiredX = result.position.x;
          desiredY = Math.max(s.anchor.y + 0.55, result.position.y);
          desiredZ = result.position.z;
        }
      }
    }
    // Occluders (bench, walls, parked props) may pull the camera in, but it
    // must never pass into the seated character: keep a minimum radius.
    let hx = desiredX - pivotX;
    let hz = desiredZ - pivotZ;
    const hDist = Math.hypot(hx, hz);
    if (hDist < cfg.minHorizontalDistance) {
      if (hDist > 1e-4) {
        hx /= hDist;
        hz /= hDist;
      } else {
        hx = Math.sin(s.yaw);
        hz = Math.cos(s.yaw);
      }
      desiredX = pivotX + hx * cfg.minHorizontalDistance;
      desiredZ = pivotZ + hz * cfg.minHorizontalDistance;
    }
    this.seatedPos.set(desiredX, desiredY, desiredZ);
    this.seatedLook.set(pivotX, pivotY - 0.06, pivotZ);

    if (s.weight >= 0.999) {
      this.camera.position.copy(this.seatedPos);
      this.camera.lookAt(this.seatedLook);
      this.occluded = hit;
    } else {
      const w = s.weight * s.weight * (3 - 2 * s.weight);
      this.camera.position.lerpVectors(this.normalPos, this.seatedPos, w);
      this.tmpLook.lerpVectors(this.normalLook, this.seatedLook, w);
      this.camera.lookAt(this.tmpLook);
      if (s.active) this.occluded = false;
      else this.occluded = this.occluded || hit;
    }
    const fov = this.baseFov + (cfg.fov - this.baseFov) * s.weight;
    if (Math.abs(this.camera.fov - fov) > 0.01) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
    if (!s.active && s.weight < 0.002) {
      s.weight = 0;
      this.seated = null;
      if (Math.abs(this.camera.fov - this.baseFov) > 0.001) {
        this.camera.fov = this.baseFov;
        this.camera.updateProjectionMatrix();
      }
    }
  }

  public dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    this.canvas.removeEventListener('mousedown', this.onMouseDown);
    this.win.removeEventListener('mousemove', this.onMouseMove);
    this.win.removeEventListener('mouseup', this.onMouseUp);
    this.win.removeEventListener('blur', this.onBlur);
    this.doc.removeEventListener('pointerlockchange', this.onPointerLockChange);
    if (this.isPointerLocked) {
      try {
        this.doc.exitPointerLock();
      } catch {
        // Ignore: pointer lock may already be released by the browser.
      }
    }
  }

  public applyLookInput(deltaX: number, deltaY: number): void { this.applyLook(deltaX, deltaY); }
  private applyLook(deltaX: number, deltaY: number): void {
    if (!this.enabled) return;
    if (!Number.isFinite(deltaX) || !Number.isFinite(deltaY)) {
      return;
    }
    if (deltaX === 0 && deltaY === 0) return;
    if (this.seated?.active) {
      // Seated panoramic look: damped, comfort-clamped and independent from
      // the normal orbit camera angle.
      const seated = SEATED_CAMERA_CONFIGURATION;
      const nextSeated = applyLookDelta(
        this.seated.targetYaw,
        this.seated.targetPitch,
        deltaX,
        deltaY,
        { ...this.config, sensitivity: seated.sensitivity, minPitch: seated.minPitch, maxPitch: seated.maxPitch },
      );
      this.seated.targetYaw = nextSeated.yaw;
      this.seated.targetPitch = nextSeated.pitch;
      this.lastManualLookAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
      return;
    }
    const next = applyLookDelta(this.yaw, this.pitch, deltaX, deltaY, this.config);
    this.yaw = next.yaw;
    this.pitch = next.pitch;
    this.lastManualLookAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
  }

  private readonly onMouseDown = (event: MouseEvent): void => {
    if (!this.enabled) return;
    if (event.button !== 0) {
      return;
    }
    this.dragging = true;
    this.lastClientX = event.clientX;
    this.lastClientY = event.clientY;

    if (!this.isPointerLocked && typeof this.canvas.requestPointerLock === 'function') {
      try {
        const result: unknown = this.canvas.requestPointerLock();
        if (result instanceof Promise) {
          result.catch(() => {
            // Pointer lock refused (e.g. no user activation): drag fallback stays active.
          });
        }
      } catch {
        // Pointer lock unavailable: drag fallback stays active.
      }
    }
  };

  private readonly onMouseMove = (event: MouseEvent): void => {
    if (!this.enabled) return;
    if (this.isPointerLocked) {
      this.applyLook(event.movementX, event.movementY);
      return;
    }
    if (!this.dragging) {
      return;
    }
    const dx = event.clientX - this.lastClientX;
    const dy = event.clientY - this.lastClientY;
    this.lastClientX = event.clientX;
    this.lastClientY = event.clientY;
    this.applyLook(dx, dy);
  };

  private readonly onMouseUp = (): void => {
    this.dragging = false;
  };

  private readonly onBlur = (): void => {
    this.dragging = false;
  };

  private readonly onPointerLockChange = (): void => {
    if (!this.isPointerLocked) {
      this.dragging = false;
    }
  };
}

function wrapAngle(angle: number): number {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

function lerpAngle(current: number, target: number, t: number): number {
  const delta = wrapAngle(target - current);
  return wrapAngle(current + delta * Math.max(0, Math.min(1, t)));
}
