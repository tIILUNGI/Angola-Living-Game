const HINT_MARKUP = `
  <span class="controls-hint__item"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> Mover</span>
  <span class="controls-hint__item"><kbd>Shift</kbd> Correr</span>
  <span class="controls-hint__item"><kbd>Espaço</kbd> Saltar</span>
  <span class="controls-hint__item"><kbd>Rato</kbd> Câmara</span>
  <span class="controls-hint__item controls-hint__secondary">Clique na cena para capturar o rato · Esc para libertar</span>
`;

/**
 * Discreet control hints overlay. Purely informational: it never captures
 * pointer or keyboard input (pointer-events: none).
 */
export class ControlsHint {
  private readonly element: HTMLDivElement;

  public constructor(container: HTMLElement) {
    this.element = document.createElement('div');
    this.element.className = 'controls-hint';
    this.element.setAttribute('data-testid', 'controls-hint');
    this.element.innerHTML = HINT_MARKUP;
    container.appendChild(this.element);
  }

  public dispose(): void {
    this.element.remove();
  }
}
