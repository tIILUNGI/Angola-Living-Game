import type { PlayerNeedsState } from '../player/PlayerNeeds';

function clamp(v: number, min: number, max: number): number { return Math.max(min, Math.min(max, v)); }

export interface PlayerHudInfo {
  name?: string;
  timeLabel: string;
  locationLabel: string;
  weatherLabel?: string;
  cash?: number;
  bank?: number;
  home?: string;
  job?: string;
  objective?: string;
}

function fmtAoa(n: number): string {
  return Math.round(n).toLocaleString('pt-AO');
}

function needColor(label: string): string {
  switch (label) {
    case 'Saúde': return '#7fd18a';
    case 'Energia': return '#f0c86a';
    case 'Fome': return '#f0a66a';
    case 'Hidratação': return '#74b8f0';
    case 'Higiene': return '#8ad9c8';
    case 'Conforto': return '#d8b97a';
    default: return '#d8b97a';
  }
}

export class PlayerHud {
  private readonly root: HTMLDivElement;
  private readonly compact: HTMLButtonElement;
  private readonly panel: HTMLDivElement;
  private expanded = false;
  private onOpenChange?: (open: boolean) => void;

  public constructor(container: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'hud2';
    this.root.innerHTML = `
      <button type="button" class="hud2__compact" aria-label="Abrir estado do jogador" title="Estado do jogador">
        <div class="hud2__avatar">AL</div>
        <div class="hud2__compact-main">
          <div class="hud2__health-row">
            <span class="hud2__label">Saúde</span>
            <div class="hud2__healthbar"><div class="hud2__healthfill"></div></div>
          </div>
          <div class="hud2__cash-row"><span class="hud2__cash-label">AOA</span> <span class="hud2__cash-value">0</span><span class="hud2__time">00:00</span></div>
        </div>
        <div class="hud2__chevron">▾</div>
      </button>
      <div class="hud2__panel hidden" aria-label="Detalhes do jogador">
        <div class="hud2__panel-head">
          <div>
            <div class="hud2__eyebrow">Vida em Luanda</div>
            <div class="hud2__panel-title" data-k="nameTitle">Estado do jogador</div>
          </div>
          <button type="button" class="hud2__close" data-close>×</button>
        </div>
        <div class="hud2__section">
          <div class="hud2__section-title">Condição física</div>
          <div class="hud2__needs"></div>
        </div>
        <div class="hud2__section hud2__grid2">
          <div class="hud2__metric"><div class="hud2__metric-k">Dinheiro</div><div class="hud2__metric-v" data-k="cash">0 AOA</div></div>
          <div class="hud2__metric"><div class="hud2__metric-k">Banco</div><div class="hud2__metric-v" data-k="bank">0 AOA</div></div>
        </div>
        <div class="hud2__section">
          <div class="hud2__section-title">Vida pessoal</div>
          <div class="hud2__kv"><span>Casa</span><strong data-k="home">Sem casa</strong></div>
          <div class="hud2__kv"><span>Emprego</span><strong data-k="job">Sem emprego</strong></div>
          <div class="hud2__kv"><span>Objetivo</span><strong data-k="objective">—</strong></div>
        </div>
        <div class="hud2__meta"></div>
      </div>
    `;
    container.appendChild(this.root);
    this.compact = this.root.querySelector('.hud2__compact') as HTMLButtonElement;
    this.panel = this.root.querySelector('.hud2__panel') as HTMLDivElement;
    this.compact.addEventListener('click', (e) => { e.stopPropagation(); this.toggle(); });
    this.panel.addEventListener('click', (e) => {
      e.stopPropagation();
      if ((e.target as HTMLElement).closest('[data-close]')) this.setExpanded(false);
    });
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && this.expanded) this.setExpanded(false);
    });
    this.root.addEventListener('mousedown', (e) => e.stopPropagation());
  }

  public setOnOpenChange(cb: (open: boolean) => void): void { this.onOpenChange = cb; }
  public isOpen(): boolean { return this.expanded; }
  public close(): void { this.setExpanded(false); }
  private toggle(): void { this.setExpanded(!this.expanded); }
  private setExpanded(v: boolean): void {
    if (this.expanded === v) return;
    this.expanded = v;
    this.panel.classList.toggle('hidden', !v);
    this.compact.classList.toggle('open', v);
    this.onOpenChange?.(v);
  }

  public update(needs: PlayerNeedsState, info: PlayerHudInfo): void {
    const health = clamp(needs.health, 0, 100);
    const fill = this.root.querySelector('.hud2__healthfill') as HTMLDivElement;
    fill.style.width = `${health}%`;
    fill.style.background = health > 60 ? '#7fd18a' : health > 30 ? '#f0c86a' : '#f07a6a';
    (this.root.querySelector('.hud2__cash-value') as HTMLElement).textContent = fmtAoa(info.cash ?? 0);
    (this.root.querySelector('.hud2__time') as HTMLElement).textContent = info.timeLabel;

    const needsEl = this.root.querySelector('.hud2__needs') as HTMLDivElement;
    const rows: Array<[string, number]> = [
      ['Saúde', needs.health],
      ['Energia', needs.energy],
      ['Fome', needs.hunger],
      ['Hidratação', needs.hydration],
      ['Higiene', needs.hygiene],
      ['Conforto', needs.comfort],
    ];
    needsEl.innerHTML = rows.map(([label, val]) => {
      const p = clamp(val, 0, 100);
      return `<div class="hud2__need"><div class="hud2__need-top"><span>${label}</span><span>${Math.round(p)}</span></div><div class="hud2__needbar"><div class="hud2__needfill" style="width:${p}%;background:${needColor(label)}"></div></div></div>`;
    }).join('');

    const set = (k: string, v: string) => { const el = this.root.querySelector(`[data-k="${k}"]`); if (el) el.textContent = v; };
    set('cash', `${fmtAoa(info.cash ?? 0)} AOA`);
    set('bank', `${fmtAoa(info.bank ?? 0)} AOA`);
    set('home', info.home ?? 'Sem casa');
    set('job', info.job ?? 'Sem emprego');
    set('objective', info.objective ?? '—');
    set('nameTitle', info.name?.trim() ? info.name : 'Estado do jogador');
    (this.root.querySelector('.hud2__meta') as HTMLElement).textContent = `${info.timeLabel} · ${info.weatherLabel ?? ''} · ${info.locationLabel}`;
  }

  public setVisible(v: boolean): void { this.root.style.display = v ? '' : 'none'; }
  public dispose(): void { this.root.remove(); }
}
