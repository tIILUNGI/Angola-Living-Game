export interface PerfStats {
  fps: number;
  frameMs: number;
  avgFps: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  meshes: number;
  quality: string;
}

export class PerfOverlay {
  private readonly el: HTMLDivElement;
  private visible = false;
  private frames = 0;
  private acc = 0;
  private avgAcc = 0;
  private avgFrames = 0;
  private avgWindow = 0;
  private fps = 0;
  private avgFps = 0;
  private frameMs = 0;
  private lastText = '';

  public constructor(container: HTMLElement) {
    this.el = document.createElement('div');
    this.el.className = 'perf-overlay';
    this.el.style.cssText = [
      'position:fixed','left:10px','bottom:10px','z-index:9999','padding:8px 10px',
      'background:rgba(10,14,12,0.78)','color:#d7efe0','font:12px/1.45 monospace',
      'border:1px solid rgba(140,180,150,0.35)','border-radius:6px','white-space:pre',
      'pointer-events:none','display:none','min-width:220px'
    ].join(';');
    container.appendChild(this.el);
  }

  public toggle(): boolean { this.setVisible(!this.visible); return this.visible; }
  public setVisible(v: boolean): void { this.visible = v; this.el.style.display = v ? 'block' : 'none'; }
  public isVisible(): boolean { return this.visible; }

  public update(deltaSeconds: number, stats: Omit<PerfStats, 'fps' | 'frameMs' | 'avgFps'>): void {
    const dt = Math.max(0.0001, deltaSeconds);
    this.frames += 1;
    this.acc += dt;
    this.avgAcc += dt;
    this.avgFrames += 1;
    this.avgWindow += dt;
    this.frameMs = dt * 1000;
    if (this.acc >= 0.5) {
      this.fps = Math.round(this.frames / this.acc);
      this.frames = 0;
      this.acc = 0;
    }
    if (this.avgWindow >= 2) {
      this.avgFps = Math.round(this.avgFrames / this.avgWindow);
      this.avgFrames = 0;
      this.avgWindow = 0;
    }
    if (!this.visible) return;
    // Render text at same cadence as FPS sample to keep DOM work tiny.
    if (this.acc !== 0 && this.frames !== 1) return;
    const text = `FPS: ${this.fps} (avg ${this.avgFps || this.fps})\nFrame: ${this.frameMs.toFixed(2)} ms\nDraw calls: ${stats.drawCalls}\nTriangles: ${stats.triangles}\nGeometries: ${stats.geometries}\nTextures: ${stats.textures}\nMeshes: ${stats.meshes}\nQualidade: ${stats.quality}\n[F4] ocultar`;
    if (text !== this.lastText) { this.lastText = text; this.el.textContent = text; }
  }

  public dispose(): void { this.el.remove(); }
}
