export type FrameUpdate = (deltaSeconds: number, elapsedSeconds: number) => void;

export class GameLoop {
  private running = false;
  private rafId: number | null = null;
  private lastTimestamp: number | null = null;
  private elapsedSeconds = 0;
  private readonly onUpdate: FrameUpdate;
  private readonly maxDeltaSeconds: number;

  public constructor(onUpdate: FrameUpdate, maxDeltaSeconds: number) {
    this.onUpdate = onUpdate;
    this.maxDeltaSeconds = maxDeltaSeconds;
  }

  public start(): void {
    if (this.running) {
      return;
    }

    this.running = true;
    this.lastTimestamp = null;
    this.rafId = window.requestAnimationFrame(this.tick);
  }

  public stop(): void {
    this.running = false;
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.lastTimestamp = null;
  }

  public isRunning(): boolean {
    return this.running;
  }

  private readonly tick = (timestampMs: number): void => {
    if (!this.running) {
      return;
    }

    if (this.lastTimestamp === null) {
      this.lastTimestamp = timestampMs;
      this.rafId = window.requestAnimationFrame(this.tick);
      return;
    }

    const rawDelta = (timestampMs - this.lastTimestamp) / 1000;
    const deltaSeconds = Math.min(rawDelta, this.maxDeltaSeconds);
    this.lastTimestamp = timestampMs;
    this.elapsedSeconds += deltaSeconds;

    this.onUpdate(deltaSeconds, this.elapsedSeconds);

    this.rafId = window.requestAnimationFrame(this.tick);
  };
}
