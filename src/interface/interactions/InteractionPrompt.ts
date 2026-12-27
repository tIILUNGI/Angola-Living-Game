export class InteractionPrompt {
  private readonly el: HTMLDivElement;

  public constructor(container: HTMLElement) {
    this.el = document.createElement('div');
    this.el.className = 'interaction-prompt hidden';
    this.el.setAttribute('aria-live', 'polite');
    container.appendChild(this.el);
  }

  public show(text: string, allowed: boolean, reason?: string): void {
    this.el.classList.remove('hidden');
    this.el.classList.toggle('denied', !allowed);
    this.el.innerHTML = '';
    const key = document.createElement('span');
    key.className = 'interaction-prompt__key';
    key.textContent = allowed ? text : text;
    const label = document.createElement('span');
    label.className = 'interaction-prompt__text';
    label.textContent = allowed ? '' : (reason ?? '');
    this.el.appendChild(key);
    if (!allowed && reason) {
      const reasonEl = document.createElement('span');
      reasonEl.className = 'interaction-prompt__reason';
      reasonEl.textContent = reason;
      this.el.appendChild(reasonEl);
    }
  }

  public hide(): void {
    this.el.classList.add('hidden');
    this.el.textContent = '';
  }

  public dispose(): void {
    this.el.remove();
  }
}
