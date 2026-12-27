import { describe, expect, it } from 'vitest';
import { InputState, PlayerInput } from '../../src/player/PlayerInput';

class FakeWindow {
  private readonly listeners = new Map<string, Set<(event: Event) => void>>();

  public addEventListener(type: string, listener: (event: Event) => void): void {
    let set = this.listeners.get(type);
    if (!set) {
      set = new Set();
      this.listeners.set(type, set);
    }
    set.add(listener);
  }

  public removeEventListener(type: string, listener: (event: Event) => void): void {
    this.listeners.get(type)?.delete(listener);
  }

  public listenerCount(type: string): number {
    return this.listeners.get(type)?.size ?? 0;
  }

  public emit(type: string, event: Record<string, unknown> = {}): void {
    for (const listener of [...(this.listeners.get(type) ?? [])]) {
      listener(event as unknown as Event);
    }
  }
}

function key(code: string, repeat = false): Record<string, unknown> {
  return { code, repeat, preventDefault() {} };
}

function createInput(): { target: FakeWindow; input: PlayerInput } {
  const target = new FakeWindow();
  const input = new PlayerInput({
    target: target as unknown as Window,
    document: null,
  });
  return { target, input };
}

describe('InputState', () => {
  it('combines multiple simultaneous direction keys', () => {
    const state = new InputState();
    state.press('KeyW');
    state.press('KeyD');
    expect(state.getAxes()).toEqual({ x: 1, z: 1 });

    state.press('KeyS');
    expect(state.getAxes()).toEqual({ x: 1, z: 0 });

    state.release('KeyW');
    state.press('KeyA');
    expect(state.getAxes()).toEqual({ x: 0, z: -1 });
  });

  it('tracks both Shift keys as running and stops on release', () => {
    const state = new InputState();
    expect(state.isRunning()).toBe(false);
    state.press('ShiftLeft');
    expect(state.isRunning()).toBe(true);
    state.press('ShiftRight');
    state.release('ShiftLeft');
    expect(state.isRunning()).toBe(true);
    state.release('ShiftRight');
    expect(state.isRunning()).toBe(false);
  });

  it('queues jump once per press and consumes it', () => {
    const state = new InputState();
    expect(state.consumeJump()).toBe(false);
    state.press('Space');
    expect(state.consumeJump()).toBe(true);
    expect(state.consumeJump()).toBe(false);
    state.release('Space');
    state.press('Space');
    expect(state.consumeJump()).toBe(true);
  });

  it('ignores unrelated keys', () => {
    const state = new InputState();
    state.press('KeyQ');
    expect(state.getAxes()).toEqual({ x: 0, z: 0 });
    expect(state.isPressed('KeyQ')).toBe(false);
    expect(state.consumeJump()).toBe(false);
  });
});

describe('PlayerInput (DOM bindings)', () => {
  it('reads pressed keys through keyboard events', () => {
    const { target, input } = createInput();
    target.emit('keydown', key('KeyW'));
    target.emit('keydown', key('KeyD'));
    target.emit('keydown', key('ShiftLeft'));
    expect(input.getAxes()).toEqual({ x: 1, z: 1 });
    expect(input.isRunning()).toBe(true);

    target.emit('keyup', key('KeyW'));
    expect(input.getAxes()).toEqual({ x: 1, z: 0 });
    input.dispose();
  });

  it('does not re-queue jump on keyboard auto-repeat', () => {
    const { target, input } = createInput();
    target.emit('keydown', key('Space'));
    expect(input.consumeJump()).toBe(true);

    target.emit('keydown', key('Space', true));
    expect(input.consumeJump()).toBe(false);

    target.emit('keyup', key('Space'));
    target.emit('keydown', key('Space'));
    expect(input.consumeJump()).toBe(true);
    input.dispose();
  });

  it('clears all held keys when the window loses focus', () => {
    const { target, input } = createInput();
    target.emit('keydown', key('KeyW'));
    target.emit('keydown', key('KeyA'));
    target.emit('keydown', key('ShiftLeft'));
    target.emit('keydown', key('Space'));
    expect(input.getAxes()).toEqual({ x: -1, z: 1 });
    expect(input.isRunning()).toBe(true);

    target.emit('blur');

    expect(input.getAxes()).toEqual({ x: 0, z: 0 });
    expect(input.isRunning()).toBe(false);
    expect(input.consumeJump()).toBe(false);

    // Keys can be used again after focus returns.
    target.emit('keydown', key('KeyW'));
    expect(input.getAxes()).toEqual({ x: 0, z: 1 });
    input.dispose();
  });

  it('clears held keys when the document becomes hidden', () => {
    const target = new FakeWindow();
    const doc = new FakeWindow();
    const docTarget = Object.assign(doc, { visibilityState: 'hidden' as DocumentVisibilityState });
    const input = new PlayerInput({
      target: target as unknown as Window,
      document: docTarget as unknown as Document,
    });

    target.emit('keydown', key('KeyW'));
    target.emit('keydown', key('ShiftLeft'));
    expect(input.isRunning()).toBe(true);

    doc.emit('visibilitychange');
    expect(input.getAxes()).toEqual({ x: 0, z: 0 });
    expect(input.isRunning()).toBe(false);
    input.dispose();
  });

  it('reads arrow keys through keyboard events', () => {
    const { target, input } = createInput();
    target.emit('keydown', key('ArrowUp'));
    target.emit('keydown', key('ArrowLeft'));
    expect(input.getAxes()).toEqual({ x: -1, z: 1 });
    target.emit('keyup', key('ArrowUp'));
    expect(input.getAxes()).toEqual({ x: -1, z: 0 });
    input.dispose();
  });

  it('can be disabled to block movement while a modal map is open', () => {
    const { target, input } = createInput();
    target.emit('keydown', key('KeyW'));
    input.setEnabled(false);
    expect(input.getAxes()).toEqual({ x: 0, z: 0 });
    target.emit('keydown', key('ArrowRight'));
    expect(input.getAxes()).toEqual({ x: 0, z: 0 });
    input.setEnabled(true);
    target.emit('keydown', key('ArrowRight'));
    expect(input.getAxes()).toEqual({ x: 1, z: 0 });
    input.dispose();
  });

  it('removes all listeners and clears state on dispose', () => {
    const { target, input } = createInput();
    target.emit('keydown', key('KeyW'));
    input.dispose();

    expect(target.listenerCount('keydown')).toBe(0);
    expect(target.listenerCount('keyup')).toBe(0);
    expect(target.listenerCount('blur')).toBe(0);
    expect(input.getAxes()).toEqual({ x: 0, z: 0 });
  });

  it('supports arrow keys as movement alternatives', () => {
    const state = new InputState();
    state.press('ArrowUp');
    state.press('ArrowRight');
    expect(state.getAxes()).toEqual({ x: 1, z: 1 });
    state.release('ArrowUp');
    state.press('ArrowDown');
    expect(state.getAxes()).toEqual({ x: 1, z: -1 });
    state.release('ArrowDown');
    expect(state.getAxes()).toEqual({ x: 1, z: 0 });
  });

  it('combines WASD and arrows without exceeding axis magnitude', () => {
    const state = new InputState();
    state.press('KeyW');
    state.press('ArrowUp');
    state.press('KeyD');
    expect(state.getAxes()).toEqual({ x: 1, z: 1 });
  });

  it('clears and blocks movement when disabled', () => {
    const state = new InputState();
    state.press('KeyW');
    state.press('ShiftLeft');
    state.press('Space');
    state.setEnabled(false);
    expect(state.getAxes()).toEqual({ x: 0, z: 0 });
    expect(state.isRunning()).toBe(false);
    expect(state.consumeJump()).toBe(false);
    state.press('KeyD');
    expect(state.getAxes()).toEqual({ x: 0, z: 0 });
    state.setEnabled(true);
    state.press('ArrowLeft');
    expect(state.getAxes()).toEqual({ x: -1, z: 0 });
  });
});
