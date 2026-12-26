import { Vector3 } from 'three';
import type { PerspectiveCamera } from 'three';
import type { ThirdPersonCameraConfiguration } from './CameraConfiguration';
import type { Vector3Like } from '../physics/PhysicsWorld';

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

export interface CameraControllerOptions {
  windowTarget?: Window;
  documentTarget?: Document;
}

/**
 * Third-person orbit camera. Mouse look uses Pointer Lock when available and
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
  private readonly target = new Vector3();
  private initialized = false;
  private dragging = false;
  private lastClientX = 0;
  private lastClientY = 0;
  private disposed = false;

  public constructor(
    camera: PerspectiveCamera,
    canvas: HTMLCanvasElement,
    config: ThirdPersonCameraConfiguration,
    options: CameraControllerOptions = {},
  ) {
    this.camera = camera;
    this.canvas = canvas;
    this.config = config;
    this.pitch = config.initialPitch;
    this.win = options.windowTarget ?? window;
    this.doc = options.documentTarget ?? document;

    this.canvas.addEventListener('mousedown', this.onMouseDown);
    this.win.addEventListener('mousemove', this.onMouseMove);
    this.win.addEventListener('mouseup', this.onMouseUp);
    this.win.addEventListener('blur', this.onBlur);
    this.doc.addEventListener('pointerlockchange', this.onPointerLockChange);
  }

  public get isPointerLocked(): boolean {
    return this.doc.pointerLockElement === this.canvas;
  }

  /**
   * Advances the camera. `targetPosition` is the player's feet position.
   */
  public update(deltaSeconds: number, targetPosition: Vector3Like): void {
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

    const offset = computeOrbitOffset(this.yaw, this.pitch, this.config);
    const cameraY = Math.max(0.3, this.target.y + offset.y);
    this.camera.position.set(this.target.x + offset.x, cameraY, this.target.z + offset.z);
    this.camera.lookAt(this.target.x, this.target.y, this.target.z);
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

  private applyLook(deltaX: number, deltaY: number): void {
    if (!Number.isFinite(deltaX) || !Number.isFinite(deltaY)) {
      return;
    }
    const next = applyLookDelta(this.yaw, this.pitch, deltaX, deltaY, this.config);
    this.yaw = next.yaw;
    this.pitch = next.pitch;
  }

  private readonly onMouseDown = (event: MouseEvent): void => {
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
