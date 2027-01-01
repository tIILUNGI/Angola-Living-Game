import { APPEARANCE_PRESETS, DEFAULT_APPEARANCE, type PlayerAppearance } from '../../player/appearance/PlayerAppearance';

export interface WardrobeCallbacks {
  readonly onPreview: (appearance: PlayerAppearance) => void;
  readonly onConfirm: (appearance: PlayerAppearance) => void;
  readonly onCancel: (original: PlayerAppearance) => void;
}

export class WardrobeUI {
  private readonly el: HTMLDivElement;
  private current: PlayerAppearance = DEFAULT_APPEARANCE;
  private original: PlayerAppearance = DEFAULT_APPEARANCE;
  private index = 0;
  private callbacks: WardrobeCallbacks | null = null;

  public constructor(container: HTMLElement) {
    this.el = document.createElement('div');
    this.el.className = 'wardrobe hidden';
    this.el.innerHTML = `
      <div class="wardrobe__panel" role="dialog" aria-label="Guarda-roupa">
        <div class="wardrobe__title">Guarda-roupa</div>
        <div class="wardrobe__subtitle">Escolhe um conjunto (pré-visualização imediata)</div>
        <div class="wardrobe__preset" data-wardrobe-preset></div>
        <div class="wardrobe__actions">
          <button type="button" class="map-btn" data-wardrobe-prev>Anterior</button>
          <button type="button" class="map-btn" data-wardrobe-next>Seguinte</button>
        </div>
        <div class="wardrobe__actions">
          <button type="button" class="map-btn" data-wardrobe-confirm>Confirmar</button>
          <button type="button" class="map-btn map-btn--close" data-wardrobe-cancel>Cancelar</button>
        </div>
      </div>`;
    container.appendChild(this.el);

    this.el.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      if (t.closest('[data-wardrobe-prev]')) { this.move(-1); }
      if (t.closest('[data-wardrobe-next]')) { this.move(1); }
      if (t.closest('[data-wardrobe-confirm]')) { this.confirm(); }
      if (t.closest('[data-wardrobe-cancel]')) { this.cancel(); }
    });
  }

  public open(current: PlayerAppearance, callbacks: WardrobeCallbacks): void {
    this.current = current;
    this.original = current;
    this.callbacks = callbacks;
    this.index = Math.max(0, APPEARANCE_PRESETS.findIndex((p) => p.appearance.shirtColor === current.shirtColor && p.appearance.pantsColor === current.pantsColor));
    this.el.classList.remove('hidden');
    this.render();
  }

  public isOpen(): boolean {
    return !this.el.classList.contains('hidden');
  }

  public close(): void {
    this.el.classList.add('hidden');
  }

  private move(dir: number): void {
    this.index = (this.index + dir + APPEARANCE_PRESETS.length) % APPEARANCE_PRESETS.length;
    this.current = APPEARANCE_PRESETS[this.index].appearance;
    this.render();
    this.callbacks?.onPreview(this.current);
  }

  private confirm(): void {
    const callbacks = this.callbacks;
    // Close first so callbacks observe the wardrobe as no longer modal.
    this.close();
    callbacks?.onConfirm(this.current);
  }

  private cancel(): void {
    const callbacks = this.callbacks;
    this.close();
    callbacks?.onCancel(this.original);
  }

  private render(): void {
    const label = this.el.querySelector('[data-wardrobe-preset]') as HTMLDivElement;
    const preset = APPEARANCE_PRESETS[this.index] ?? APPEARANCE_PRESETS[0];
    label.textContent = preset.name;
  }

  public dispose(): void {
    this.el.remove();
  }
}
