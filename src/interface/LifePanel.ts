import type { LifeSim, InventoryItem, PropertyState } from '../systems/LifeSim';
import { PRODUCT_CATALOG, DEFAULT_JOBS } from '../systems/LifeSim';
import type { PlayerNeeds, PlayerNeedsState } from '../player/PlayerNeeds';

type Tab = 'status' | 'inventory' | 'economy' | 'housing' | 'job' | 'missions';

export class LifePanel {
  private readonly root: HTMLDivElement;
  private readonly content: HTMLDivElement;
  private readonly life: LifeSim;
  private readonly needs: PlayerNeeds;
  private openState = false;
  private tab: Tab = 'status';
  private onCloseCb: (() => void) | null = null;
  private onSleep: (() => void) | null = null;
  private feedback = '';
  private getTimeLabel?: () => string;

  public constructor(container: HTMLElement, life: LifeSim, needs: PlayerNeeds, opts?: { onSleep?: () => void; getTimeLabel?: () => string }) {
    this.life = life;
    this.needs = needs;
    this.onSleep = opts?.onSleep ?? null;
    this.getTimeLabel = opts?.getTimeLabel;
    this.root = document.createElement('div');
    this.root.className = 'life-panel hidden';
    this.root.innerHTML = `
      <div class="life-panel__backdrop"></div>
      <div class="life-panel__card" role="dialog" aria-label="Vida do Jogador">
        <div class="life-panel__header">
          <div><div class="life-panel__eyebrow">ANGOLA LIFE</div><h2 class="life-panel__title">Vida do Jogador</h2></div>
          <button type="button" class="life-panel__close" data-action="close">Fechar</button>
        </div>
        <div class="life-panel__tabs">
          <button type="button" class="life-panel__tab" data-tab="status">Estado</button>
          <button type="button" class="life-panel__tab" data-tab="inventory">Inventário</button>
          <button type="button" class="life-panel__tab" data-tab="economy">Finanças</button>
          <button type="button" class="life-panel__tab" data-tab="housing">Habitação</button>
          <button type="button" class="life-panel__tab" data-tab="job">Emprego</button>
          <button type="button" class="life-panel__tab" data-tab="missions">Objetivos</button>
        </div>
        <div class="life-panel__content"></div>
      </div>`;
    container.appendChild(this.root);
    this.content = this.root.querySelector('.life-panel__content') as HTMLDivElement;
    this.root.addEventListener('click', (e) => this.onClick(e));
  }

  public isOpen(): boolean { return this.openState; }

  public open(onClose?: () => void): void {
    this.onCloseCb = onClose ?? null;
    this.openState = true;
    this.root.classList.remove('hidden');
    this.render();
  }

  public close(): void {
    this.openState = false;
    this.root.classList.add('hidden');
    this.onCloseCb?.();
  }

  public toggle(onClose?: () => void): void { if (this.openState) this.close(); else this.open(onClose); }

  public refresh(): void { if (this.openState) this.render(); }

  private onClick(e: MouseEvent): void {
    const t = e.target as HTMLElement;
    if (t.classList.contains('life-panel__backdrop') || t.closest('[data-action="close"]')) { this.close(); return; }
    const tab = t.closest<HTMLElement>('[data-tab]')?.dataset.tab as Tab | undefined;
    if (tab) { this.tab = tab; this.render(); return; }

    const use = t.closest<HTMLElement>('[data-use]')?.dataset.use;
    if (use) { const r = this.life.useItem(use, this.needs); this.feedback = r.message; this.render(); return; }
    const buy = t.closest<HTMLElement>('[data-buy]')?.dataset.buy;
    if (buy) { const r = this.life.buy(buy, 1); this.feedback = r.message; this.render(); return; }
    const rent = t.closest<HTMLElement>('[data-rent]')?.dataset.rent;
    if (rent) { const r = this.life.rentProperty(rent); this.feedback = r.message; this.render(); return; }
    const buyHome = t.closest<HTMLElement>('[data-buyhome]')?.dataset.buyhome;
    if (buyHome) { const r = this.life.buyProperty(buyHome); this.feedback = r.message; this.render(); return; }
    const apply = t.closest<HTMLElement>('[data-job]')?.dataset.job;
    if (apply) { const r = this.life.applyForJob(apply); this.feedback = r.message; this.render(); return; }
    if (t.closest('[data-action="work"]')) { const r = this.life.doWorkShift(this.needs); this.feedback = r.message; this.render(); return; }
    if (t.closest('[data-action="setname"]')) {
      const name = window.prompt('Nome do jogador:', this.life.getIdentity().name);
      if (name) this.life.setIdentityName(name);
      this.render(); return;
    }
    if (t.closest('[data-action="sleep"]')) { this.onSleep?.(); this.feedback = 'Descanso registado.'; this.render(); return; }
    if (t.closest('[data-action="deposit"]')) { const r = this.life.deposit(1000); this.feedback = r ? 'Depositaste 1000 AOA.' : 'Dinheiro insuficiente para depositar.'; this.render(); return; }
    if (t.closest('[data-action="withdraw"]')) { const r = this.life.withdraw(1000); this.feedback = r ? 'Levantaste 1000 AOA.' : 'Saldo bancario insuficiente.'; this.render(); return; }
  }

  private render(): void {
    this.root.querySelectorAll<HTMLElement>('.life-panel__tab').forEach(b => b.classList.toggle('active', b.dataset.tab === this.tab));
    const s = this.needs.getState();
    const sum = this.life.summary();
    let html = '';
    if (this.tab === 'status') html = this.renderStatus(s, sum);
    else if (this.tab === 'inventory') html = this.renderInventory();
    else if (this.tab === 'economy') html = this.renderEconomy();
    else if (this.tab === 'housing') html = this.renderHousing();
    else if (this.tab === 'job') html = this.renderJob();
    else html = this.renderMissions();
    const fb = this.feedback ? `<div class="life-panel__section"><div class="life-panel__note"><strong>Estado:</strong> ${this.feedback}</div></div>` : '';
    this.content.innerHTML = fb + html;
  }

  private bar(label: string, v: number, color: string): string {
    const p = Math.max(0, Math.min(100, v));
    return `<div class="life-panel__stat"><div class="life-panel__stat-label">${label}</div><div class="life-panel__bar"><div class="life-panel__bar-fill" style="width:${p}%;background:${color}"></div></div><div class="life-panel__stat-val">${Math.round(p)}</div></div>`;
  }

  private renderStatus(s: PlayerNeedsState, sum: any): string {
    return `
      <div class="life-panel__section">
        <h3>Identidade</h3>
        <div class="life-panel__grid2">
          <div class="life-panel__cardlet"><div class="life-panel__k">Nome</div><div class="life-panel__v">${sum.name ?? 'Jogador'}</div></div>
          <div class="life-panel__cardlet"><div class="life-panel__k">Bairro</div><div class="life-panel__v">Prenda, Luanda</div></div>
          <div class="life-panel__cardlet"><div class="life-panel__k">Hora</div><div class="life-panel__v">${this.getTimeLabel?.() ?? '--:--'}</div></div>
          <div class="life-panel__cardlet"><div class="life-panel__k">Estado</div><div class="life-panel__v">${sum.job !== 'Sem emprego' ? 'Empregado' : 'A procura de oportunidades'}</div></div>
        </div>
        <div class="life-panel__actions" style="margin-top:8px"><button type="button" class="life-panel__btn" data-action="setname">Editar nome</button></div>
      </div>
      <div class="life-panel__section">
        <h3>Necessidades</h3>
        ${this.bar('Saúde', s.health, '#6fb36a')}
        ${this.bar('Energia', s.energy, '#d8c06a')}
        ${this.bar('Fome', s.hunger, '#d08a52')}
        ${this.bar('Hidratação', s.hydration, '#6aa8d8')}
        ${this.bar('Higiene', (s as any).hygiene ?? 100, '#8bc7b8')}
        ${this.bar('Conforto', (s as any).comfort ?? 70, '#c7a86a')}
      </div>
      <div class="life-panel__section life-panel__grid2">
        <div class="life-panel__cardlet"><div class="life-panel__k">Dinheiro</div><div class="life-panel__v">${sum.cash.toLocaleString('pt-AO')} AOA</div></div>
        <div class="life-panel__cardlet"><div class="life-panel__k">Banco</div><div class="life-panel__v">${sum.bank.toLocaleString('pt-AO')} AOA</div></div>
        <div class="life-panel__cardlet"><div class="life-panel__k">Casa</div><div class="life-panel__v">${sum.home}</div></div>
        <div class="life-panel__cardlet"><div class="life-panel__k">Emprego</div><div class="life-panel__v">${sum.job}</div></div>
      </div>
      <div class="life-panel__section"><div class="life-panel__note"><strong>Objetivo atual:</strong> ${sum.objective}</div></div>`;
  }

  private renderInventory(): string {
    const items = this.life.state.inventory;
    const rows = items.length ? items.map((i: InventoryItem) => `
      <div class="life-panel__row">
        <div><strong>${i.name}</strong><div class="life-panel__muted">${i.kind} · qtd ${i.qty}</div></div>
        <button type="button" class="life-panel__btn" data-use="${i.id}">Usar</button>
      </div>`).join('') : '<div class="life-panel__muted">Inventário vazio.</div>';
    const catalog = PRODUCT_CATALOG.map(p => `
      <div class="life-panel__row">
        <div><strong>${p.name}</strong><div class="life-panel__muted">${p.price} AOA</div></div>
        <button type="button" class="life-panel__btn" data-buy="${p.id}">Comprar</button>
      </div>`).join('');
    return `<div class="life-panel__section"><h3>Os teus itens</h3>${rows}</div>
      <div class="life-panel__section"><h3>Comprar rápido</h3><div class="life-panel__muted" style="margin-bottom:8px">Compra direta (simulação de loja). Em lojas/cantina também podes comprar pelo mundo.</div>${catalog}</div>`;
  }

  private renderEconomy(): string {
    const s = this.life.state;
    const tx = s.transactions.slice(0, 10).map(t => `
      <div class="life-panel__row"><div><strong>${t.label}</strong><div class="life-panel__muted">${new Date(t.at).toLocaleString('pt-AO')}</div></div>
      <div class="${t.amount >= 0 ? 'pos' : 'neg'}">${t.amount >= 0 ? '+' : ''}${t.amount} AOA</div></div>`).join('') || '<div class="life-panel__muted">Sem transações.</div>';
    return `
      <div class="life-panel__section life-panel__grid2">
        <div class="life-panel__cardlet"><div class="life-panel__k">Dinheiro em mão</div><div class="life-panel__v">${s.cash.toLocaleString('pt-AO')} AOA</div></div>
        <div class="life-panel__cardlet"><div class="life-panel__k">Saldo bancário</div><div class="life-panel__v">${s.bank.toLocaleString('pt-AO')} AOA</div></div>
      </div>
      <div class="life-panel__section life-panel__actions">
        <button type="button" class="life-panel__btn" data-action="deposit">Depositar 1000 AOA</button>
        <button type="button" class="life-panel__btn" data-action="withdraw">Levantar 1000 AOA</button>
      </div>
      <div class="life-panel__section"><h3>Histórico</h3>${tx}</div>`;
  }

  private renderHousing(): string {
    const cur = this.life.state.currentHomeId;
    const rows = this.life.state.properties.map((p: PropertyState) => {
      const status = p.owned ? 'Comprada' : p.rented ? 'Arrendada' : 'Disponível';
      const current = p.id === cur ? ' · Atual' : '';
      const action = (!p.owned && !p.rented)
        ? (p.mode === 'rent' ? `<button type="button" class="life-panel__btn" data-rent="${p.id}">Arrendar</button>` : `<button type="button" class="life-panel__btn" data-buyhome="${p.id}">Comprar</button>`)
        : `<span class="life-panel__muted">${status}${current}</span>`;
      return `<div class="life-panel__row"><div><strong>${p.name}</strong><div class="life-panel__muted">${p.address} · ${p.kind} · ${p.mode === 'rent' ? p.price + ' AOA/dia' : p.price.toLocaleString('pt-AO') + ' AOA'}</div></div>${action}</div>`;
    }).join('');
    return `<div class="life-panel__section"><h3>Habitação</h3><div class="life-panel__muted" style="margin-bottom:8px">Arrenda ou compra uma casa. Depois podes dormir na tua residência.</div>${rows}
      <div class="life-panel__actions" style="margin-top:10px"><button type="button" class="life-panel__btn" data-action="sleep">Dormir em casa</button></div></div>`;
  }

  private renderJob(): string {
    const job = this.life.state.job;
    const cur = job?.active ? `<div class="life-panel__cardlet"><div class="life-panel__k">Emprego atual</div><div class="life-panel__v">${job.title} · ${job.employer}</div><div class="life-panel__muted">Salário ${job.salary} AOA/turno · Turnos: ${job.tasksCompleted} · Total: ${job.totalEarned} AOA</div></div>` : `<div class="life-panel__muted">Sem emprego ativo.</div>`;
    const jobs = DEFAULT_JOBS.map(j => `
      <div class="life-panel__row"><div><strong>${j.title}</strong><div class="life-panel__muted">${j.employer} · ${j.workplace} · ${j.shiftHours} · ${j.salary} AOA/turno</div></div>
      <button type="button" class="life-panel__btn" data-job="${j.id}" ${job?.active ? 'disabled' : ''}>Candidatar-se</button></div>`).join('');
    return `<div class="life-panel__section"><h3>Carreira</h3>${cur}<div class="life-panel__actions" style="margin-top:10px"><button type="button" class="life-panel__btn" data-action="work" ${!job?.active ? 'disabled' : ''}>Trabalhar turno</button></div></div>
      <div class="life-panel__section"><h3>Vagas</h3>${jobs}</div>`;
  }

  private renderMissions(): string {
    const rows = this.life.state.objectives.map(o => `
      <div class="life-panel__row"><div><strong>${o.done ? '✅' : '⬜'} ${o.label}</strong><div class="life-panel__muted">Recompensa: ${o.reward} AOA</div></div><div class="life-panel__muted">${o.done ? 'Concluído' : 'Em curso'}</div></div>`).join('');
    return `<div class="life-panel__section"><h3>Objetivos</h3>${rows}</div>`;
  }

  public dispose(): void { this.root.remove(); }
}
