export type SettingsTab = 'controls';

export class SettingsMenu {
  private readonly root: HTMLDivElement;
  private readonly panel: HTMLDivElement;
  private isOpen = false;

  public constructor(container: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'settings-menu hidden';
    this.root.innerHTML = `
      <div class="settings-menu__backdrop"></div>
      <div class="settings-menu__panel" role="dialog" aria-label="Configurações">
        <div class="settings-menu__header">
          <div>
            <div class="settings-menu__eyebrow">Pausa</div>
            <h2 class="settings-menu__title">Configurações</h2>
          </div>
          <button class="settings-menu__close" type="button" data-action="close">Fechar</button>
        </div>
        <div class="settings-menu__tabs">
          <button class="settings-menu__tab active" type="button" data-tab="controls">Controlos</button>
        </div>
        <div class="settings-menu__content"></div>
      </div>
    `;
    container.appendChild(this.root);
    this.panel = this.root.querySelector('.settings-menu__content') as HTMLDivElement;
    this.root.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      if (t.closest('[data-action="close"]') || t.classList.contains('settings-menu__backdrop')) this.close();
    });
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && this.isOpen) {
        e.preventDefault();
        this.close();
      }
    });
    this.renderControls();
  }

  private renderControls(): void {
    this.panel.innerHTML = `
      <div class="settings-section">
        <h3>Movimento</h3>
        <div class="settings-row"><span>W / A / S / D ou Setas</span><span>Mover</span></div>
        <div class="settings-row"><span>Shift</span><span>Correr</span></div>
        <div class="settings-row"><span>Espaço</span><span>Saltar</span></div>
      </div>
      <div class="settings-section">
        <h3>Câmara</h3>
        <div class="settings-row"><span>Rato</span><span>Rodar câmara</span></div>
        <div class="settings-row"><span>V</span><span>Alternar 1ª/3ª pessoa</span></div>
      </div>
      <div class="settings-section">
        <h3>Interação</h3>
        <div class="settings-row"><span>E</span><span>Interagir / Falar / Sentar</span></div>
      </div>
      <div class="settings-section">
        <h3>Navegação / Interface</h3>
        <div class="settings-row"><span>M</span><span>Abrir/fechar mapa</span></div>
        <div class="settings-row"><span>Esc</span><span>Fechar mapa/menu</span></div>
        <div class="settings-row"><span>F4</span><span>Diagnóstico (dev)</span></div>
        <div class="settings-row"><span>1 / 2 / 3</span><span>Qualidade gráfica</span></div>
      </div>
      <p class="settings-note">A remapagem completa de teclas fica preparada para etapa futura; os controlos atuais estão listados aqui para referência.</p>
    `;
  }

  public open(): void { this.isOpen = true; this.root.classList.remove('hidden'); }
  public close(): void { this.isOpen = false; this.root.classList.add('hidden'); }
  public toggle(): void { if (this.isOpen) this.close(); else this.open(); }
  public getOpen(): boolean { return this.isOpen; }
  public dispose(): void { this.root.remove(); }
}
