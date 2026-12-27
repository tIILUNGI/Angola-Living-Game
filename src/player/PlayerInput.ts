const HANDLED_CODES = new Set([
  'KeyW',
  'KeyS',
  'KeyA',
  'KeyD',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'ShiftLeft',
  'ShiftRight',
  'Space',
  'KeyE',
  'KeyV',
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
  private interactQueued = false;
  private viewToggleQueued = false;
  private enabled = true;

  public press(code: string): void {
    if (!HANDLED_CODES.has(code) || !this.enabled) {
      return;
    }
    if (code === 'Space' && !this.pressed.has('Space')) {
      this.jumpQueued = true;
    }
    if (code === 'KeyE' && !this.pressed.has('KeyE')) {
      this.interactQueued = true;
    }
    if (code === 'KeyV' && !this.pressed.has('KeyV')) {
      this.viewToggleQueued = true;
    }
    this.pressed.add(code);
  }

  public release(code: string): void {
    this.pressed.delete(code);
  }

  public clear(): void {
    this.pressed.clear();
    this.jumpQueued = false;
    this.interactQueued = false;
    this.viewToggleQueued = false;
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.clear();
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public isPressed(code: string): boolean {
    return this.pressed.has(code);
  }

  public getAxes(): MoveAxes {
    if (!this.enabled) {
      return { x: 0, z: 0 };
    }
    const right = this.pressed.has('KeyD') || this.pressed.has('ArrowRight');
    const left = this.pressed.has('KeyA') || this.pressed.has('ArrowLeft');
    const forward = this.pressed.has('KeyW') || this.pressed.has('ArrowUp');
    const back = this.pressed.has('KeyS') || this.pressed.has('ArrowDown');
    const x = (right ? 1 : 0) - (left ? 1 : 0);
    const z = (forward ? 1 : 0) - (back ? 1 : 0);
    return { x, z };
  }

  public isRunning(): boolean {
    if (!this.enabled) {
      return false;
    }
    return this.pressed.has('ShiftLeft') || this.pressed.has('ShiftRight');
  }

  /** Returns true once per jump press (edge triggered). */
  public consumeJump(): boolean {
    const queued = this.jumpQueued;
    this.jumpQueued = false;
    return this.enabled ? queued : false;
  }

  /** Returns true once per E press (edge triggered). Ignored while disabled. */
  public consumeInteract(): boolean {
    const queued = this.interactQueued;
    this.interactQueued = false;
    return this.enabled ? queued : false;
  }

  /** Returns true once per V press (edge triggered). Ignored while disabled. */
  public consumeViewToggle(): boolean {
    const queued = this.viewToggleQueued;
    this.viewToggleQueued = false;
    return this.enabled ? queued : false;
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

  public consumeInteract(): boolean {
    return this.state.consumeInteract();
  }

  public consumeViewToggle(): boolean {
    return this.state.consumeViewToggle();
  }

  public setEnabled(enabled: boolean): void {
    this.state.setEnabled(enabled);
  }

  public isEnabled(): boolean {
    return this.state.isEnabled();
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
    if (typeof event.preventDefault === 'function') {
      // Prevent page scrolling for arrows/space while the game owns these keys.
      if (event.code === 'Space' || event.code.startsWith('Arrow')) {
        event.preventDefault();
      }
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
