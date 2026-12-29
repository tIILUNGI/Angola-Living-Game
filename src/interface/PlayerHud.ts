import type { PlayerNeedsState } from '../player/PlayerNeeds';

function clamp(v: number, min: number, max: number): number { return Math.max(min, Math.min(max, v)); }

function statusFor(label: string, value: number): string {
  if (label === 'Saúde') return value > 70 ? 'Boa' : value > 35 ? 'Atenção' : 'Crítica';
  if (label === 'Energia') return value > 70 ? 'Descansado' : value > 30 ? 'Cansado' : 'Exausto';
  if (label === 'Fome') return value > 70 ? 'Satisfeito' : value > 30 ? 'Com fome' : 'Faminto';
  return value > 70 ? 'Hidratado' : value > 30 ? 'Sede' : 'Desidratado';
}

function tipFor(label: string): string {
  if (label === 'Saúde') return 'Mantém fome, hidratação e energia equilibradas para recuperar saúde.';
  if (label === 'Energia') return 'Corre menos e descansa para recuperar energia.';
  if (label === 'Fome') return 'Compra e consome comida na Cantina Mamadu.';
  return 'Bebe água ou refrigerante para recuperar hidratação.';
}

function bar(label: string, value: number, color: string, hint: string): string {
  const pct = clamp(value, 0, 100);
  return `<button type="button" class="player-hud__row" data-testid="hud-${label.toLowerCase()}" data-hud="${label}" title="${hint}">
    <span class="player-hud__label">${label}</span>
    <div class="player-hud__bar"><div class="player-hud__fill" style="width:${pct}%;background:${color}"></div></div>
    <span class="player-hud__value">${Math.round(pct)}</span>
  </button>`;
}

export class PlayerHud {
  private readonly root: HTMLDivElement;
  private readonly bars: HTMLDivElement;
  private readonly meta: HTMLDivElement;
  private readonly detail: HTMLDivElement;
  private selected: string | null = null;
  private lastNeeds: PlayerNeedsState = { health: 100, energy: 100, hunger: 100, hydration: 100 };

  public constructor(container: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'player-hud';
    this.root.innerHTML = `
      <div class="player-hud__title">Estado</div>
      <div class="player-hud__bars"></div>
      <div class="player-hud__detail hidden"></div>
      <div class="player-hud__meta"></div>
    `;
    this.bars = this.root.querySelector('.player-hud__bars') as HTMLDivElement;
    this.detail = this.root.querySelector('.player-hud__detail') as HTMLDivElement;
    this.meta = this.root.querySelector('.player-hud__meta') as HTMLDivElement;
    container.appendChild(this.root);

    this.bars.addEventListener('click', (e) => {
      const row = (e.target as HTMLElement).closest<HTMLElement>('[data-hud]');
      if (!row) return;
      const key = row.dataset.hud ?? null;
      this.selected = this.selected === key ? null : key;
      this.renderDetail();
    });
    this.detail.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('[data-close-detail]')) { this.selected = null; this.renderDetail(); }
    });
  }

  public update(needs: PlayerNeedsState, info: { timeLabel: string; locationLabel: string; weatherLabel?: string }): void {
    this.lastNeeds = needs;
    this.bars.innerHTML = [
      bar('Saúde', needs.health, '#6fb36a', 'Saúde do personagem'),
      bar('Energia', needs.energy, '#d8c06a', 'Energia para correr e actividades'),
      bar('Fome', needs.hunger, '#d08a52', 'Nível de fome'),
      bar('Hidratação', needs.hydration, '#6aa8d8', 'Nível de hidratação'),
    ].join('');
    this.bars.querySelectorAll<HTMLElement>('[data-hud]').forEach((el) => {
      el.classList.toggle('selected', el.dataset.hud === this.selected);
    });
    this.meta.innerHTML = `<span class="player-hud__time" title="Hora do jogo">🕒 ${info.timeLabel}</span><span class="player-hud__sep">·</span><span title="Clima">${info.weatherLabel ?? ''}</span><span class="player-hud__sep">·</span><span title="Localização atual">${info.locationLabel}</span>`;
    this.renderDetail();
  }

  private renderDetail(): void {
    if (!this.selected) { this.detail.classList.add('hidden'); this.detail.innerHTML = ''; return; }
    const n = this.lastNeeds;
    const value = this.selected === 'Saúde' ? n.health : this.selected === 'Energia' ? n.energy : this.selected === 'Fome' ? n.hunger : n.hydration;
    this.detail.classList.remove('hidden');
    this.detail.innerHTML = `
      <div class="player-hud__detail-head"><strong>${this.selected}</strong><button type="button" data-close-detail class="player-hud__detail-close">×</button></div>
      <div class="player-hud__detail-body">Valor: ${Math.round(value)} / 100</div>
      <div class="player-hud__detail-body">Estado: ${statusFor(this.selected, value)}</div>
      <div class="player-hud__detail-tip">${tipFor(this.selected)}</div>
    `;
    this.bars.querySelectorAll<HTMLElement>('[data-hud]').forEach((el) => {
      el.classList.toggle('selected', el.dataset.hud === this.selected);
    });
  }

  public setVisible(v: boolean): void { this.root.style.display = v ? '' : 'none'; }
  public dispose(): void { this.root.remove(); }
}
