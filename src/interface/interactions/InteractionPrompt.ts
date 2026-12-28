export class InteractionPrompt {
  private readonly el: HTMLDivElement;
  private lastKey = '';

  public constructor(container: HTMLElement) {
    this.el = document.createElement('div');
    this.el.className = 'interaction-prompt hidden';
    this.el.setAttribute('aria-live', 'polite');
    container.appendChild(this.el);
  }

  public show(text: string, allowed: boolean, reason?: string): void {
    const key = `${allowed ? '1' : '0'}|${text}|${reason ?? ''}`;
    if (key === this.lastKey && !this.el.classList.contains('hidden')) return;
    this.lastKey = key;
    this.el.classList.remove('hidden');
    this.el.classList.toggle('denied', !allowed);
    this.el.innerHTML = '';
    const keyEl = document.createElement('span');
    keyEl.className = 'interaction-prompt__key';
    keyEl.textContent = text;
    this.el.appendChild(keyEl);
    if (!allowed && reason) {
      const reasonEl = document.createElement('span');
      reasonEl.className = 'interaction-prompt__reason';
      reasonEl.textContent = reason;
      this.el.appendChild(reasonEl);
    }
  }

  public hide(): void {
    if (this.el.classList.contains('hidden') && this.lastKey === '') return;
    this.lastKey = '';
    this.el.classList.add('hidden');
    this.el.textContent = '';
  }

  public dispose(): void {
    this.el.remove();
  }
}
