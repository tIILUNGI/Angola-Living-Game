const HINT_MARKUP = `
  <span class="controls-hint__item"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> / <kbd>Setas</kbd> Mover</span>
  <span class="controls-hint__item"><kbd>Shift</kbd> Correr</span>
  <span class="controls-hint__item"><kbd>Espaco</kbd> Saltar</span>
  <span class="controls-hint__item"><kbd>E</kbd> Interagir</span>
  <span class="controls-hint__item"><kbd>M</kbd> Mapa</span>
  <span class="controls-hint__item"><kbd>V</kbd> 1a/3a pessoa</span>
  <span class="controls-hint__item"><kbd>Rato</kbd> Camara</span>
  <span class="controls-hint__item"><kbd>F4</kbd> Diagnóstico</span>
  <span class="controls-hint__item"><kbd>1</kbd><kbd>2</kbd><kbd>3</kbd> Graficos: <strong class="controls-hint__quality" data-testid="quality-label">Media</strong></span>
`;

/**
 * Discreet control hints overlay. Purely informational: it never captures
 * pointer or keyboard input (pointer-events: none).
 */
export class ControlsHint {
  private readonly element: HTMLDivElement;
  private readonly qualityLabel: HTMLElement | null;

  public constructor(container: HTMLElement) {
    this.element = document.createElement('div');
    this.element.className = 'controls-hint';
    this.element.setAttribute('data-testid', 'controls-hint');
    this.element.innerHTML = HINT_MARKUP;
    this.qualityLabel = this.element.querySelector<HTMLElement>('[data-testid="quality-label"]');
    container.appendChild(this.element);
  }

  public setQuality(label: string): void {
    if (this.qualityLabel) {
      this.qualityLabel.textContent = label;
    }
  }

  public dispose(): void {
    this.element.remove();
  }
}
