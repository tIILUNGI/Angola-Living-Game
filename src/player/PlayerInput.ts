export type InputAction = 'forward' | 'backward' | 'left' | 'right' | 'run' | 'jump' | 'interact' | 'toggleView' | 'map' | 'settings';

export type KeyBindings = Record<InputAction, string>;

export const DEFAULT_KEY_BINDINGS: KeyBindings = {
  forward: 'KeyW',
  backward: 'KeyS',
  left: 'KeyA',
  right: 'KeyD',
  run: 'ShiftLeft',
  jump: 'Space',
  interact: 'KeyE',
  toggleView: 'KeyV',
  map: 'KeyM',
  settings: 'Escape',
};

const HANDLED_CODES = new Set([
  'KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight','Space','KeyE','KeyV','KeyM','Escape'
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
  private virtualX = 0;
  private virtualZ = 0;
  private virtualRun = false;
  private bindings: KeyBindings = { ...DEFAULT_KEY_BINDINGS };

  public setBindings(bindings: KeyBindings): void { this.bindings = { ...bindings }; }
  public getBindings(): KeyBindings { return { ...this.bindings }; }

  public press(code: string): void {
    if (!HANDLED_CODES.has(code) || !this.enabled) {
      return;
    }
    if (code === this.bindings.jump && !this.pressed.has(code)) {
      this.jumpQueued = true;
    }
    if (code === this.bindings.interact && !this.pressed.has(code)) {
      this.interactQueued = true;
    }
    if (code === this.bindings.toggleView && !this.pressed.has(code)) {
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
    this.virtualX = 0;
    this.virtualZ = 0;
    this.virtualRun = false;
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



  public getAxes(): MoveAxes {
    if (!this.enabled) {
      return { x: 0, z: 0 };
    }
    const right = this.pressed.has(this.bindings.right) || this.pressed.has('ArrowRight');
    const left = this.pressed.has(this.bindings.left) || this.pressed.has('ArrowLeft');
    const forward = this.pressed.has(this.bindings.forward) || this.pressed.has('ArrowUp');
    const back = this.pressed.has(this.bindings.backward) || this.pressed.has('ArrowDown');
    let x = (right ? 1 : 0) - (left ? 1 : 0);
    let z = (forward ? 1 : 0) - (back ? 1 : 0);
    if (Math.abs(this.virtualX) > 0.01 || Math.abs(this.virtualZ) > 0.01) {
      x = Math.max(-1, Math.min(1, x + this.virtualX));
      z = Math.max(-1, Math.min(1, z + this.virtualZ));
    }
    return { x, z };
  }

  public isRunning(): boolean {
    if (!this.enabled) {
      return false;
    }
    return this.virtualRun || this.pressed.has(this.bindings.run) || this.pressed.has('ShiftRight');
  }

  public isPressed(code: string): boolean {
    return this.enabled && this.pressed.has(code);
  }

  public isActionPressed(action: keyof KeyBindings): boolean {
    return this.enabled && this.pressed.has(this.bindings[action]);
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

  public setVirtualAxes(x: number, z: number): void { if(!this.enabled){ this.virtualX=0; this.virtualZ=0; return;} this.virtualX = x; this.virtualZ = z; }
  public setVirtualRun(v: boolean): void { this.virtualRun = this.enabled ? v : false; }
  public queueJump(): void { if (this.enabled) this.jumpQueued = true; }
  public queueInteract(): void { if (this.enabled) this.interactQueued = true; }
  public queueViewToggle(): void { if (this.enabled) this.viewToggleQueued = true; }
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

  public setBindings(bindings: KeyBindings): void { this.state.setBindings(bindings); }
  public getBindings(): KeyBindings { return this.state.getBindings(); }
  public setVirtualAxes(x: number, z: number): void { this.state.setVirtualAxes(x, z); }
  public setVirtualRun(v: boolean): void { this.state.setVirtualRun(v); }
  public queueJump(): void { this.state.queueJump(); }
  public queueInteract(): void { this.state.queueInteract(); }
  public queueViewToggle(): void { this.state.queueViewToggle(); }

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
    const b = this.state.getBindings();
    const handled = HANDLED_CODES.has(event.code) || Object.values(b).includes(event.code);
    if (!handled) {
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
    const b = this.state.getBindings();
    const handled = HANDLED_CODES.has(event.code) || Object.values(b).includes(event.code);
    if (!handled) {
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
