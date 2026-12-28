import type { NPCBehaviorState } from './NPCTypes';

export interface NPCStateTransition {
  readonly from: NPCBehaviorState;
  readonly to: NPCBehaviorState;
}

const ALLOWED: Readonly<Record<NPCBehaviorState, readonly NPCBehaviorState[]>> = {
  idle: ['wandering', 'walking', 'waiting', 'observing', 'sitting', 'talking', 'queueing', 'shopping'],
  walking: ['idle', 'waiting', 'observing', 'sitting', 'wandering', 'talking', 'queueing', 'shopping'],
  waiting: ['idle', 'wandering', 'walking', 'observing', 'sitting', 'talking', 'queueing', 'shopping'],
  sitting: ['idle', 'waiting', 'observing', 'wandering', 'talking'],
  observing: ['idle', 'waiting', 'wandering', 'walking', 'sitting', 'talking', 'queueing', 'shopping'],
  wandering: ['idle', 'waiting', 'observing', 'walking', 'sitting', 'talking', 'queueing', 'shopping'],
  talking: ['idle', 'waiting', 'observing', 'wandering', 'sitting'],
  queueing: ['waiting', 'shopping', 'idle', 'wandering', 'observing', 'talking'],
  shopping: ['idle', 'wandering', 'waiting', 'observing', 'talking'],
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
      if (r < 0.72) return 'wandering';
      if (r < 0.86) return 'observing';
      if (r < 0.95) return 'waiting';
      return 'idle';
    case 'wandering':
    case 'walking':
      // After arriving, usually pause briefly, then roam again soon.
      if (r < 0.28) return 'waiting';
      if (r < 0.52) return 'observing';
      if (r < 0.72) return 'idle';
      return 'wandering';
    case 'waiting':
      if (r < 0.78) return 'wandering';
      if (r < 0.9) return 'observing';
      return 'idle';
    case 'observing':
      if (r < 0.8) return 'wandering';
      if (r < 0.92) return 'idle';
      return 'waiting';
    case 'sitting':
      if (r < 0.35) return 'idle';
      if (r < 0.65) return 'observing';
      return 'wandering';
    case 'talking':
      if (r < 0.45) return 'wandering';
      if (r < 0.7) return 'idle';
      return 'observing';
    case 'queueing':
      if (r < 0.6) return 'shopping';
      if (r < 0.85) return 'waiting';
      return 'wandering';
    case 'shopping':
      if (r < 0.5) return 'wandering';
      if (r < 0.75) return 'idle';
      return 'observing';
    default:
      return 'idle';
  }
}
