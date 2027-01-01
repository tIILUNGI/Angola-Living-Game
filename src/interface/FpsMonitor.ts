export class FpsMonitor {
  private readonly element: HTMLDivElement;
  private frames = 0;
  private accumulatorSeconds = 0;
  private fps = 0;
  private frameMs = 0;
  private visible = true;

  public constructor(container: HTMLElement) {
    this.element = document.createElement('div');
    this.element.className = 'fps-monitor';
    this.element.setAttribute('data-testid', 'fps-monitor');
    this.element.textContent = 'FPS: --\nFrame: -- ms';
    container.appendChild(this.element);
  }

  public update(deltaSeconds: number): void {
    if (!this.visible) {
      return;
    }

    this.frames += 1;
    this.accumulatorSeconds += deltaSeconds;
    this.frameMs = deltaSeconds * 1000;

    if (this.accumulatorSeconds >= 0.5) {
      this.fps = Math.round(this.frames / this.accumulatorSeconds);
      this.frames = 0;
      this.accumulatorSeconds = 0;
      this.render();
    }
  }

  public get currentFps(): number {
    return this.fps;
  }

  public setVisible(visible: boolean): void {
    this.visible = visible;
    this.element.style.display = visible ? 'block' : 'none';
  }

  public dispose(): void {
    this.element.remove();
  }

  private render(): void {
    this.element.textContent = `FPS: ${this.fps}\nFrame: ${this.frameMs.toFixed(1)} ms`;
  }
}
