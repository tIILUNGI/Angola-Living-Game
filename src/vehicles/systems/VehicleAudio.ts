export interface VehicleAudioState {
  readonly active: boolean;
  readonly rpm: number;
  readonly maxRpm: number;
  readonly throttle: number;
  /** Signed speed (m/s). */
  readonly speed: number;
  /** Tyre slip intensity 0..1. */
  readonly slip: number;
  readonly braking: boolean;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Stage 5.3 procedural vehicle audio built on the shared Web Audio context
 * created by Game.ensureAudio (routed through the `sfx` bus so the settings
 * menu controls it). Continuous nodes exist only while attached; every source
 * gain is ramped to zero when the player is not driving, so nothing plays
 * needlessly in the background.
 */
export class VehicleAudio {
  private ctx: AudioContext | null = null;
  private output: AudioNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private oscA: OscillatorNode | null = null;
  private oscB: OscillatorNode | null = null;
  private squealGain: GainNode | null = null;
  private squealFilter: BiquadFilterNode | null = null;
  private brakeGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private lastImpactAt = -1;
  private sources: AudioScheduledSourceNode[] = [];

  public get attached(): boolean {
    return this.ctx !== null;
  }

  public attach(ctx: AudioContext, destination: AudioNode): void {
    if (this.ctx) return;
    this.ctx = ctx;
    this.output = destination;

    // --- Engine: two detuned oscillators through a low-pass filter. ---
    const oscA = ctx.createOscillator();
    oscA.type = 'sawtooth';
    oscA.frequency.value = 38;
    const oscB = ctx.createOscillator();
    oscB.type = 'square';
    oscB.frequency.value = 19;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    filter.Q.value = 1.1;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const subGain = ctx.createGain();
    subGain.gain.value = 0.45;
    oscA.connect(filter);
    oscB.connect(subGain);
    subGain.connect(filter);
    filter.connect(gain);
    gain.connect(destination);
    oscA.start();
    oscB.start();

    // --- Shared noise buffer for tyre squeal, brake hiss and impacts. ---
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 1.2), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buffer;

    // --- Tyre squeal: band-passed noise. ---
    const squealSrc = ctx.createBufferSource();
    squealSrc.buffer = buffer;
    squealSrc.loop = true;
    const squealFilter = ctx.createBiquadFilter();
    squealFilter.type = 'bandpass';
    squealFilter.frequency.value = 1200;
    squealFilter.Q.value = 5.5;
    const squealGain = ctx.createGain();
    squealGain.gain.value = 0;
    squealSrc.connect(squealFilter);
    squealFilter.connect(squealGain);
    squealGain.connect(destination);
    squealSrc.start();

    // --- Brake hiss: softer band-passed noise. ---
    const brakeSrc = ctx.createBufferSource();
    brakeSrc.buffer = buffer;
    brakeSrc.loop = true;
    brakeSrc.playbackRate.value = 0.7;
    const brakeFilter = ctx.createBiquadFilter();
    brakeFilter.type = 'bandpass';
    brakeFilter.frequency.value = 2400;
    brakeFilter.Q.value = 1.6;
    const brakeGain = ctx.createGain();
    brakeGain.gain.value = 0;
    brakeSrc.connect(brakeFilter);
    brakeFilter.connect(brakeGain);
    brakeGain.connect(destination);
    brakeSrc.start();

    this.oscA = oscA;
    this.oscB = oscB;
    this.engineFilter = filter;
    this.engineGain = gain;
    this.squealFilter = squealFilter;
    this.squealGain = squealGain;
    this.brakeGain = brakeGain;
    this.sources = [oscA, oscB, squealSrc, brakeSrc];
  }

  public update(state: VehicleAudioState): void {
    const ctx = this.ctx;
    if (!ctx || !this.engineGain || !this.squealGain || !this.brakeGain || !this.oscA || !this.oscB || !this.engineFilter || !this.squealFilter) {
      return;
    }
    const t = ctx.currentTime;
    if (!state.active) {
      this.engineGain.gain.setTargetAtTime(0, t, 0.08);
      this.squealGain.gain.setTargetAtTime(0, t, 0.05);
      this.brakeGain.gain.setTargetAtTime(0, t, 0.05);
      return;
    }
    const rpmNorm = clamp(state.rpm / Math.max(1, state.maxRpm), 0, 1);
    const speedNorm = clamp(Math.abs(state.speed) / 50, 0, 1);
    // Firing frequency rises from a lumpy idle (~38 Hz) to a hard redline (~150 Hz).
    const freq = 34 + rpmNorm * 116;
    this.oscA.frequency.setTargetAtTime(freq, t, 0.03);
    this.oscB.frequency.setTargetAtTime(freq * 0.5, t, 0.03);
    this.engineFilter.frequency.setTargetAtTime(260 + rpmNorm * 1250 + clamp(state.throttle, 0, 1) * 320, t, 0.05);
    const load = 0.55 + 0.45 * clamp(state.throttle, 0, 1);
    this.engineGain.gain.setTargetAtTime(0.035 + rpmNorm * 0.055 * load + speedNorm * 0.012, t, 0.05);

    // Tyre squeal only above a real slip threshold.
    const slip = clamp((state.slip - 0.22) / 0.6, 0, 1);
    this.squealGain.gain.setTargetAtTime(slip * 0.08, t, 0.05);
    this.squealFilter.frequency.setTargetAtTime(1020 + slip * 520 + speedNorm * 240, t, 0.08);

    // Brake hiss only while actually slowing down.
    const braking = state.braking && Math.abs(state.speed) > 2.5;
    this.brakeGain.gain.setTargetAtTime(braking ? 0.02 : 0, t, 0.05);
  }

  /** One-shot collision sound; `intensity` 0..1 scales loudness and brightness. */
  public impact(intensity: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.output || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    if (this.lastImpactAt >= 0 && now - this.lastImpactAt < 0.07) return;
    this.lastImpactAt = now;
    const amount = clamp(intensity, 0.08, 1);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 360 + amount * 950;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.2 * amount, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16 + amount * 0.26);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.output);
    src.start(now);
    src.stop(now + 0.55);

    const thump = ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(92, now);
    thump.frequency.exponentialRampToValueAtTime(40, now + 0.16);
    const thumpGain = ctx.createGain();
    thumpGain.gain.setValueAtTime(0.0001, now);
    thumpGain.gain.exponentialRampToValueAtTime(0.22 * amount, now + 0.015);
    thumpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
    thump.connect(thumpGain);
    thumpGain.connect(this.output);
    thump.start(now);
    thump.stop(now + 0.32);
  }

  public dispose(): void {
    for (const source of this.sources) {
      try { source.stop(); } catch { /* already stopped */ }
      source.disconnect();
    }
    this.sources = [];
    this.oscA = null;
    this.oscB = null;
    this.engineGain = null;
    this.engineFilter = null;
    this.squealGain = null;
    this.squealFilter = null;
    this.brakeGain = null;
    this.noiseBuffer = null;
    this.output = null;
    this.ctx = null;
  }
}
