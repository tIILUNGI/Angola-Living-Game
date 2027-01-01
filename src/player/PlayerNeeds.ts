export interface PlayerNeedsState {
  readonly health: number;
  readonly energy: number;
  readonly hunger: number;
  readonly hydration: number;
  readonly hygiene: number;
  readonly comfort: number;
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
  private hygiene: number;
  private comfort: number;
  private readonly config: PlayerNeedsConfig;

  public constructor(config: PlayerNeedsConfig = DEFAULT_PLAYER_NEEDS_CONFIG) {
    this.config = config;
    this.health = config.max;
    this.energy = config.max;
    this.hunger = config.max;
    this.hydration = config.max;
    this.hygiene = config.max;
    this.comfort = 70;
  }

  public getState(): PlayerNeedsState {
    return { health: this.health, energy: this.energy, hunger: this.hunger, hydration: this.hydration, hygiene: this.hygiene, comfort: this.comfort };
  }

  public update(dt: number, context: { running: boolean; resting: boolean; moving: boolean }): void {
    const minutes = Math.max(0, dt) / 60;
    this.hunger = clamp(this.hunger - this.config.hungerDrainPerMinute * minutes, 0, this.config.max);
    this.hydration = clamp(this.hydration - this.config.hydrationDrainPerMinute * minutes, 0, this.config.max);
    this.hygiene = clamp(this.hygiene - 0.12 * minutes, 0, this.config.max);
    this.comfort = clamp(this.comfort - 0.05 * minutes + (context.resting ? 0.2 * minutes : 0), 0, this.config.max);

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
    if (this.hygiene < 10) healthDelta -= 0.1 * minutes;
    if (this.hunger > 60 && this.hydration > 60 && this.energy > 40) healthDelta += 0.25 * minutes;
    this.health = clamp(this.health + healthDelta, 20, this.config.max);
  }

  public eat(amount: number): void { this.hunger = clamp(this.hunger + amount, 0, this.config.max); }
  public drink(amount: number): void { this.hydration = clamp(this.hydration + amount, 0, this.config.max); }
  public restBoost(amount: number): void { this.energy = clamp(this.energy + amount, 0, this.config.max); }
  public bathe(amount = 40): void { this.hygiene = clamp(this.hygiene + amount, 0, this.config.max); this.comfort = clamp(this.comfort + amount * 0.25, 0, this.config.max); }
  public sleep(hours = 8): void { this.energy = clamp(this.energy + hours * 8, 0, this.config.max); this.health = clamp(this.health + hours * 1.5, 20, this.config.max); this.comfort = clamp(this.comfort + hours * 2, 0, this.config.max); }

  public canRun(): boolean { return this.energy > 8; }

  public serialize() { return this.getState(); }
  public load(state: Partial<PlayerNeedsState>): void {
    const n = (v: unknown, d: number) => typeof v === 'number' && Number.isFinite(v) ? clamp(v, 0, this.config.max) : d;
    this.health = n(state.health, this.health);
    this.energy = n(state.energy, this.energy);
    this.hunger = n(state.hunger, this.hunger);
    this.hydration = n(state.hydration, this.hydration);
    this.hygiene = n(state.hygiene, this.hygiene);
    this.comfort = n(state.comfort, this.comfort);
  }
}
