const HANDLED_CODES = new Set([
  'KeyW',
  'KeyS',
  'KeyA',
  'KeyD',
  'ShiftLeft',
  'ShiftRight',
  'Space',
]);

export interface MoveAxes {
  readonly x: number;
  readonly z: number;
}

/**
 * Pure keyboard state tracker (no DOM dependency) so it can be unit tested.
 * `x`: +1 right (D), -1 left (A). `z`: +1 forward (W), -1 backward (S).
 */
export class InputState {
  private readonly pressed = new Set<string>();
  private jumpQueued = false;

  public press(code: string): void {
    if (!HANDLED_CODES.has(code)) {
      return;
    }
    if (code === 'Space' && !this.pressed.has('Space')) {
      this.jumpQueued = true;
    }
    this.pressed.add(code);
  }

  public release(code: string): void {
    this.pressed.delete(code);
  }

  public clear(): void {
    this.pressed.clear();
    this.jumpQueued = false;
  }

  public isPressed(code: string): boolean {
    return this.pressed.has(code);
  }

  public getAxes(): MoveAxes {
    const x = (this.pressed.has('KeyD') ? 1 : 0) - (this.pressed.has('KeyA') ? 1 : 0);
    const z = (this.pressed.has('KeyW') ? 1 : 0) - (this.pressed.has('KeyS') ? 1 : 0);
    return { x, z };
  }

  public isRunning(): boolean {
    return this.pressed.has('ShiftLeft') || this.pressed.has('ShiftRight');
  }

  /** Returns true once per jump press (edge triggered). */
  public consumeJump(): boolean {
    const queued = this.jumpQueued;
    this.jumpQueued = false;
    return queued;
  }
}

export interface PlayerInputOptions {
  target?: Window;
  document?: Document | null;
}

/**
 * Keyboard input source. Listens for keydown/keyup plus blur and
 * visibilitychange so held keys never get stuck when focus is lost.
 */
export class PlayerInput {
  private readonly state = new InputState();
  private readonly target: Window;
  private readonly doc: Document | null;
  private disposed = false;

  public constructor(options: PlayerInputOptions = {}) {
    this.target = options.target ?? window;
    this.doc = options.document ?? (typeof document !== 'undefined' ? document : null);

    this.target.addEventListener('keydown', this.onKeyDown);
    this.target.addEventListener('keyup', this.onKeyUp);
    this.target.addEventListener('blur', this.onBlur);
    this.doc?.addEventListener('visibilitychange', this.onVisibilityChange);
  }

  public getAxes(): MoveAxes {
    return this.state.getAxes();
  }

  public isRunning(): boolean {
    return this.state.isRunning();
  }

  public consumeJump(): boolean {
    return this.state.consumeJump();
  }

  public getState(): InputState {
    return this.state;
  }

  public dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    this.target.removeEventListener('keydown', this.onKeyDown);
    this.target.removeEventListener('keyup', this.onKeyUp);
    this.target.removeEventListener('blur', this.onBlur);
    this.doc?.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.state.clear();
  }

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (!HANDLED_CODES.has(event.code)) {
      return;
    }
    if (event.code === 'Space' && typeof event.preventDefault === 'function') {
      event.preventDefault();
    }
    if (event.repeat) {
      return;
    }
    this.state.press(event.code);
  };

  private readonly onKeyUp = (event: KeyboardEvent): void => {
    if (!HANDLED_CODES.has(event.code)) {
      return;
    }
    this.state.release(event.code);
  };

  private readonly onBlur = (): void => {
    this.state.clear();
  };

  private readonly onVisibilityChange = (): void => {
    if (this.doc?.visibilityState === 'hidden') {
      this.state.clear();
    }
  };
}
