import type { PhysicsWorld } from '../physics/PhysicsWorld';
import { Player } from './Player';
import { PlayerAnimation, type PlayerAnimationState } from './PlayerAnimation';
import type { PlayerInput } from './PlayerInput';
import { PlayerMovement } from './PlayerMovement';
import type { PlayerConfiguration } from './PlayerConfiguration';

export interface PlayerDebugState {
  readonly position: { x: number; y: number; z: number };
  readonly velocity: { x: number; y: number; z: number };
  readonly grounded: boolean;
  readonly horizontalSpeed: number;
  readonly facingYaw: number;
  readonly animationState: PlayerAnimationState;
}

/**
 * Gameplay orchestrator for the player: reads input, advances movement,
 * updates the visual transform and drives the procedural animation.
 */
export class PlayerController {
  public readonly movement: PlayerMovement;
  public readonly view: Player;
  public readonly animation: PlayerAnimation;
  private readonly input: PlayerInput;
  private disposed = false;

  public constructor(
    config: PlayerConfiguration,
    world: PhysicsWorld,
    input: PlayerInput,
    view: Player = new Player(),
  ) {
    this.input = input;
    this.view = view;
    this.movement = new PlayerMovement(config, world);
    this.animation = new PlayerAnimation(view, {
      idleSpeedThreshold: config.idleSpeedThreshold,
      runSpeedThreshold: config.runSpeedThreshold,
    });
  }

  public update(deltaSeconds: number, cameraYaw: number): void {
    if (deltaSeconds <= 0) {
      return;
    }

    const axes = this.input.getAxes();
    this.movement.update(deltaSeconds, {
      moveX: axes.x,
      moveZ: axes.z,
      cameraYaw,
      run: this.input.isRunning(),
      jump: this.input.consumeJump(),
    });

    const pos = this.movement.position;
    this.view.setTransform(
      pos.x,
      pos.y,
      pos.z,
      this.movement.facingYaw,
      this.movement.groundY,
    );

    this.animation.update(deltaSeconds, {
      grounded: this.movement.grounded,
      verticalVelocity: this.movement.velocity.y,
      horizontalSpeed: this.movement.horizontalSpeed,
    });
  }

  public getDebugState(): PlayerDebugState {
    const pos = this.movement.position;
    const vel = this.movement.velocity;
    return {
      position: { x: pos.x, y: pos.y, z: pos.z },
      velocity: { x: vel.x, y: vel.y, z: vel.z },
      grounded: this.movement.grounded,
      horizontalSpeed: this.movement.horizontalSpeed,
      facingYaw: this.movement.facingYaw,
      animationState: this.animation.currentState,
    };
  }

  public dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    this.input.dispose();
    this.view.dispose();
  }
}
