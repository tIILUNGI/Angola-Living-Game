import type { GameSettingsState } from '../core/GameSettings';
import { DEFAULT_GAME_SETTINGS } from '../core/GameSettings';

export type SettingsTab = 'audio' | 'graphics' | 'controls' | 'gameplay';

export interface SettingsMenuOptions {
  initial: GameSettingsState;
  onChange: (next: GameSettingsState) => void;
}

export class SettingsMenu {
  private readonly root: HTMLDivElement;
  private readonly panel: HTMLDivElement;
  private readonly gear: HTMLButtonElement;
  private isOpen = false;
  private tab: SettingsTab = 'audio';
  private state: GameSettingsState;
  private readonly onChange: (next: GameSettingsState) => void;
  private rebindingAction: keyof GameSettingsState['keyBindings'] | null = null;

  public constructor(container: HTMLElement, options: SettingsMenuOptions) {
    this.state = { ...options.initial, keyBindings: { ...options.initial.keyBindings } };
    this.onChange = options.onChange;
    this.gear = document.createElement('button');
    this.gear.className = 'settings-gear';
    this.gear.type = 'button';
    this.gear.title = 'Configurações';
    this.gear.setAttribute('aria-label', 'Abrir configurações');
    this.gear.innerHTML = '⚙';
    this.gear.addEventListener('click', () => this.toggle());
    container.appendChild(this.gear);

    this.root = document.createElement('div');
    this.root.className = 'settings-menu hidden';
    this.root.innerHTML = `
      <div class="settings-menu__backdrop"></div>
      <div class="settings-menu__panel" role="dialog" aria-label="Configurações">
        <div class="settings-menu__header">
          <div><div class="settings-menu__eyebrow">Pausa</div><h2 class="settings-menu__title">Configurações</h2></div>
          <button class="settings-menu__close" type="button" data-action="close">Fechar</button>
        </div>
        <div class="settings-menu__tabs">
          <button class="settings-menu__tab" type="button" data-tab="audio">Áudio</button>
          <button class="settings-menu__tab" type="button" data-tab="graphics">Gráficos</button>
          <button class="settings-menu__tab" type="button" data-tab="controls">Controlos</button>
          <button class="settings-menu__tab" type="button" data-tab="gameplay">Jogabilidade</button>
        </div>
        <div class="settings-menu__content"></div>
        <div class="settings-menu__footer"><button class="settings-menu__reset" type="button" data-action="reset">Restaurar predefinições</button></div>
      </div>`;
    container.appendChild(this.root);
    this.panel = this.root.querySelector('.settings-menu__content') as HTMLDivElement;
    this.root.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      if (t.closest('[data-action="close"]') || t.classList.contains('settings-menu__backdrop')) this.close();
      const tab = t.closest('[data-tab]')?.getAttribute('data-tab') as SettingsTab | null;
      if (tab) { this.tab = tab; this.rebindingAction = null; this.render(); }
      if (t.closest('[data-action="reset"]')) { this.state = { ...DEFAULT_GAME_SETTINGS, keyBindings: { ...DEFAULT_GAME_SETTINGS.keyBindings } }; this.rebindingAction = null; this.applyAndRender(); }
      const bind = t.closest<HTMLElement>('[data-bind]')?.dataset.bind as keyof GameSettingsState['keyBindings'] | undefined;
      if (bind) { this.rebindingAction = bind; this.render(); }
    });
    this.root.addEventListener('input', (e) => {
      const el = e.target as HTMLInputElement;
      const key = el.dataset.key as keyof GameSettingsState | undefined;
      if (!key) return;
      if (el.type === 'range') (this.state as any)[key] = Number(el.value);
      else if (el.type === 'checkbox') (this.state as any)[key] = el.checked;
      else if (el.tagName === 'SELECT') (this.state as any)[key] = el.value;
      this.applyAndRender(false);
    });
    window.addEventListener('keydown', (e) => {
      if (!this.isOpen || !this.rebindingAction) return;
      e.preventDefault(); e.stopPropagation();
      if (e.code === 'Escape') { this.rebindingAction = null; this.render(); return; }
      const used = Object.entries(this.state.keyBindings).find(([k,v]) => v === e.code && k !== this.rebindingAction);
      if (used) { this.rebindingAction = null; this.render(); return; }
      this.state = { ...this.state, keyBindings: { ...this.state.keyBindings, [this.rebindingAction]: e.code } };
      this.rebindingAction = null; this.applyAndRender();
    }, true);
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && this.isOpen && !this.rebindingAction) { e.preventDefault(); this.close(); }
    });
    this.render();
  }

  private applyAndRender(rerender = true): void { this.onChange({ ...this.state }); if (rerender) this.render(); else this.syncValues(); }
  private syncValues(): void { this.panel.querySelectorAll<HTMLInputElement>('input[data-key]').forEach((el) => { const key = el.dataset.key as keyof GameSettingsState; const val = this.state[key]; const out = el.parentElement?.querySelector('.settings-val'); if (el.type === 'checkbox') el.checked = Boolean(val); else el.value = String(val); if (out) out.textContent = this.formatValue(key, val); }); }
  private formatValue(key: keyof GameSettingsState, val: unknown): string { if (typeof val === 'number') { if (key === 'brightness' || key === 'cameraSensitivity') return Number(val).toFixed(2); return Math.round(Number(val) * 100) + '%'; } return String(val); }
  private render(): void { this.root.querySelectorAll<HTMLButtonElement>('.settings-menu__tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === this.tab)); if (this.tab === 'audio') this.renderAudio(); else if (this.tab === 'graphics') this.renderGraphics(); else if (this.tab === 'controls') this.renderControls(); else this.renderGameplay(); }
  private slider(label: string, key: keyof GameSettingsState, min: number, max: number, step: number): string { const val = this.state[key] as number; return `<label class="settings-row settings-row--slider"><span>${label}</span><input type="range" min="${min}" max="${max}" step="${step}" value="${val}" data-key="${key}" /><span class="settings-val">${this.formatValue(key,val)}</span></label>`; }
  private renderAudio(): void { this.panel.innerHTML = `<div class="settings-section"><h3>Áudio</h3>${this.slider('Volume geral', 'masterVolume', 0, 1, 0.01)}${this.slider('Música', 'musicVolume', 0, 1, 0.01)}${this.slider('Efeitos sonoros', 'sfxVolume', 0, 1, 0.01)}${this.slider('Ambiente', 'ambientVolume', 0, 1, 0.01)}<p class="settings-note">Os volumes são aplicados imediatamente e guardados neste dispositivo.</p></div>`; }
  private renderGraphics(): void { const q = this.state.quality; this.panel.innerHTML = `<div class="settings-section"><h3>Gráficos e ecrã</h3>${this.slider('Luminosidade', 'brightness', 0.6, 1.4, 0.01)}<label class="settings-row settings-row--slider"><span>Qualidade</span><select data-key="quality"><option value="low" ${q==='low'?'selected':''}>Baixa</option><option value="medium" ${q==='medium'?'selected':''}>Média</option><option value="high" ${q==='high'?'selected':''}>Alta</option></select><span class="settings-val">${q}</span></label><p class="settings-note">A luminosidade afeta a exposição da cena imediatamente. A qualidade aplica preset gráfico.</p></div>`; }
  private bindLabel(code: string): string { return code.replace('Key','').replace('Digit','').replace('ArrowUp','Seta Cima').replace('ArrowDown','Seta Baixo').replace('ArrowLeft','Seta Esq').replace('ArrowRight','Seta Dir').replace('Left',' Esq').replace('Right',' Dir').replace('Space','Espaço').replace('Escape','Esc').replace('Shift','Shift'); }
  private renderControls(): void {
    const b = this.state.keyBindings;
    const row = (action: keyof GameSettingsState['keyBindings'], label: string) => { const code = b[action]; const waiting = this.rebindingAction === action; return `<button type="button" class="settings-row settings-row--bind" data-bind="${action}"><span>${label}</span><span class="settings-bind ${waiting ? 'waiting' : ''}">${waiting ? 'Pressione uma nova tecla...' : this.bindLabel(code)}</span></button>`; };
    this.panel.innerHTML = `<div class="settings-section"><h3>Movimento</h3>${row('forward','Mover frente')}${row('backward','Mover trás')}${row('left','Mover esquerda')}${row('right','Mover direita')}${row('run','Correr')}${row('jump','Saltar')}</div><div class="settings-section"><h3>Câmara / Interação / Interface</h3>${row('interact','Interagir')}${row('toggleView','Alternar câmara')}${row('map','Mapa')}<div class="settings-row"><span>Esc</span><span>Fechar mapa/menu</span></div><div class="settings-row"><span>F4</span><span>Diagnóstico (dev)</span></div></div><p class="settings-note">Clique num comando para remapear. Esc cancela. Conflitos são bloqueados. Setas continuam disponíveis para movimento.</p>`;
  }
  private renderGameplay(): void { this.panel.innerHTML = `<div class="settings-section"><h3>Jogabilidade</h3>${this.slider('Sensibilidade da câmara', 'cameraSensitivity', 0.5, 1.5, 0.01)}<label class="settings-row settings-row--slider"><span>Mostrar FPS</span><input type="checkbox" data-key="showFps" ${this.state.showFps ? 'checked' : ''} /><span class="settings-val">${this.state.showFps ? 'Sim' : 'Não'}</span></label></div>`; }
  public open(): void { this.isOpen = true; this.root.classList.remove('hidden'); this.render(); }
  public close(): void { this.rebindingAction = null; this.isOpen = false; this.root.classList.add('hidden'); }
  public toggle(): void { if (this.isOpen) this.close(); else this.open(); }
  public getOpen(): boolean { return this.isOpen; }
  public dispose(): void { this.root.remove(); this.gear.remove(); }
}
