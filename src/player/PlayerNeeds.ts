export interface PlayerNeedsState {
  readonly health: number;
  readonly energy: number;
  readonly hunger: number;
  readonly hydration: number;
}

export interface PlayerNeedsConfig {
  readonly max: number;
  readonly hungerDrainPerMinute: number;
  readonly hydrationDrainPerMinute: number;
  readonly energyDrainRunPerMinute: number;
  readonly energyRecoverRestPerMinute: number;
  readonly energyRecoverIdlePerMinute: number;
}

export const DEFAULT_PLAYER_NEEDS_CONFIG: PlayerNeedsConfig = {
  max: 100,
  hungerDrainPerMinute: 0.35,
  hydrationDrainPerMinute: 0.55,
  energyDrainRunPerMinute: 6,
  energyRecoverRestPerMinute: 10,
  energyRecoverIdlePerMinute: 1.2,
};

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export class PlayerNeeds {
  private health: number;
  private energy: number;
  private hunger: number;
  private hydration: number;
  private readonly config: PlayerNeedsConfig;

  public constructor(config: PlayerNeedsConfig = DEFAULT_PLAYER_NEEDS_CONFIG) {
    this.config = config;
    this.health = config.max;
    this.energy = config.max;
    this.hunger = config.max;
    this.hydration = config.max;
  }

  public getState(): PlayerNeedsState {
    return { health: this.health, energy: this.energy, hunger: this.hunger, hydration: this.hydration };
  }

  public update(dt: number, context: { running: boolean; resting: boolean; moving: boolean }): void {
    const minutes = Math.max(0, dt) / 60;
    this.hunger = clamp(this.hunger - this.config.hungerDrainPerMinute * minutes, 0, this.config.max);
    this.hydration = clamp(this.hydration - this.config.hydrationDrainPerMinute * minutes, 0, this.config.max);

    if (context.resting) {
      this.energy = clamp(this.energy + this.config.energyRecoverRestPerMinute * minutes, 0, this.config.max);
    } else if (context.running && context.moving) {
      this.energy = clamp(this.energy - this.config.energyDrainRunPerMinute * minutes, 0, this.config.max);
    } else {
      this.energy = clamp(this.energy + this.config.energyRecoverIdlePerMinute * minutes, 0, this.config.max);
    }

    // gentle health pressure/recovery (no death system in this stage)
    let healthDelta = 0;
    if (this.hunger < 15) healthDelta -= 0.4 * minutes;
    if (this.hydration < 15) healthDelta -= 0.6 * minutes;
    if (this.hunger > 60 && this.hydration > 60 && this.energy > 40) healthDelta += 0.25 * minutes;
    this.health = clamp(this.health + healthDelta, 20, this.config.max);
  }

  public eat(amount: number): void { this.hunger = clamp(this.hunger + amount, 0, this.config.max); }
  public drink(amount: number): void { this.hydration = clamp(this.hydration + amount, 0, this.config.max); }
  public restBoost(amount: number): void { this.energy = clamp(this.energy + amount, 0, this.config.max); }

  public canRun(): boolean { return this.energy > 8; }
}
