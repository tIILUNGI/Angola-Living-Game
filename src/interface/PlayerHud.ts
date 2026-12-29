import type { PlayerNeedsState } from '../player/PlayerNeeds';

function clamp(v: number, min: number, max: number): number { return Math.max(min, Math.min(max, v)); }

function bar(label: string, value: number, color: string): string {
  const pct = clamp(value, 0, 100);
  return `<div class="player-hud__row" data-testid="hud-${label.toLowerCase()}">
    <span class="player-hud__label">${label}</span>
    <div class="player-hud__bar"><div class="player-hud__fill" style="width:${pct}%;background:${color}"></div></div>
    <span class="player-hud__value">${Math.round(pct)}</span>
  </div>`;
}

export class PlayerHud {
  private readonly root: HTMLDivElement;
  private readonly bars: HTMLDivElement;
  private readonly meta: HTMLDivElement;

  public constructor(container: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'player-hud';
    this.root.innerHTML = `
      <div class="player-hud__title">Estado</div>
      <div class="player-hud__bars"></div>
      <div class="player-hud__meta"></div>
    `;
    this.bars = this.root.querySelector('.player-hud__bars') as HTMLDivElement;
    this.meta = this.root.querySelector('.player-hud__meta') as HTMLDivElement;
    container.appendChild(this.root);
  }

  public update(needs: PlayerNeedsState, info: { timeLabel: string; locationLabel: string; weatherLabel?: string }): void {
    this.bars.innerHTML = [
      bar('Saúde', needs.health, '#6fb36a'),
      bar('Energia', needs.energy, '#d8c06a'),
      bar('Fome', needs.hunger, '#d08a52'),
      bar('Hidratação', needs.hydration, '#6aa8d8'),
    ].join('');
    this.meta.innerHTML = `<span class="player-hud__time" title="Hora do jogo">🕒 ${info.timeLabel}</span><span class="player-hud__sep">·</span><span title="Clima">${info.weatherLabel ?? ''}</span><span class="player-hud__sep">·</span><span title="Localização atual">${info.locationLabel}</span>`;
  }

  public dispose(): void { this.root.remove(); }
}
