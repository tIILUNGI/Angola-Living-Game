import type { NPCBehaviorState } from './NPCTypes';

export interface NPCStateTransition {
  readonly from: NPCBehaviorState;
  readonly to: NPCBehaviorState;
}

const ALLOWED: Readonly<Record<NPCBehaviorState, readonly NPCBehaviorState[]>> = {
  idle: ['wandering', 'walking', 'waiting', 'observing', 'sitting'],
  walking: ['idle', 'waiting', 'observing', 'sitting', 'wandering'],
  waiting: ['idle', 'wandering', 'walking', 'observing', 'sitting'],
  sitting: ['idle', 'waiting', 'observing', 'wandering'],
  observing: ['idle', 'waiting', 'wandering', 'walking', 'sitting'],
  wandering: ['idle', 'waiting', 'observing', 'walking', 'sitting'],
};

export class NPCStateMachine {
  private state: NPCBehaviorState;
  private stateTime = 0;

  public constructor(initial: NPCBehaviorState = 'idle') {
    this.state = initial;
  }

  public getState(): NPCBehaviorState {
    return this.state;
  }

  public getStateTime(): number {
    return this.stateTime;
  }

  public canTransition(to: NPCBehaviorState): boolean {
    if (to === this.state) return true;
    return ALLOWED[this.state].includes(to);
  }

  public transition(to: NPCBehaviorState): boolean {
    if (!this.canTransition(to)) return false;
    if (to === this.state) return true;
    this.state = to;
    this.stateTime = 0;
    return true;
  }

  public force(to: NPCBehaviorState): void {
    this.state = to;
    this.stateTime = 0;
  }

  public update(dt: number): void {
    if (Number.isFinite(dt) && dt > 0) this.stateTime += dt;
  }
}

export function pickNextNpcState(
  current: NPCBehaviorState,
  rand: () => number,
): NPCBehaviorState {
  const r = Math.min(0.999999, Math.max(0, rand()));
  switch (current) {
    case 'idle':
      if (r < 0.55) return 'wandering';
      if (r < 0.75) return 'observing';
      if (r < 0.9) return 'waiting';
      return 'idle';
    case 'wandering':
    case 'walking':
      if (r < 0.45) return 'waiting';
      if (r < 0.75) return 'observing';
      return 'idle';
    case 'waiting':
      if (r < 0.6) return 'wandering';
      if (r < 0.85) return 'observing';
      return 'idle';
    case 'observing':
      if (r < 0.65) return 'wandering';
      if (r < 0.85) return 'idle';
      return 'waiting';
    case 'sitting':
      if (r < 0.5) return 'idle';
      if (r < 0.8) return 'observing';
      return 'wandering';
    default:
      return 'idle';
  }
}
