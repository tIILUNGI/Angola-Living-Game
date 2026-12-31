import type { PlayerNeeds } from '../player/PlayerNeeds';

export type Currency = 'AOA';

export interface InventoryItem {
  id: string;
  name: string;
  kind: 'food' | 'drink' | 'item' | 'household';
  qty: number;
  hunger?: number;
  hydration?: number;
  energy?: number;
  hygiene?: number;
  comfort?: number;
  price: number;
}

export interface Transaction {
  id: string;
  at: number;
  kind: 'income' | 'expense' | 'deposit' | 'withdraw' | 'rent' | 'salary' | 'purchase' | 'sale';
  amount: number;
  label: string;
  balanceAfter: number;
  bankAfter: number;
}

export interface PropertyState {
  id: string;
  name: string;
  kind: 'room' | 'apartment' | 'house';
  mode: 'rent' | 'buy';
  price: number; // rent per day or purchase price
  owned: boolean;
  rented: boolean;
  address: string;
  interiorId: string;
}

export interface JobState {
  id: string;
  title: string;
  employer: string;
  workplace: string;
  salary: number;
  shiftHours: string;
  active: boolean;
  tasksCompleted: number;
  totalEarned: number;
}

export interface ObjectiveState {
  id: string;
  label: string;
  done: boolean;
  reward: number;
}

export interface PlayerIdentity {
  name: string;
  age: number;
  origin: string;
  neighborhood: string;
}

export interface LifeSimState {
  version: 1;
  identity: PlayerIdentity;
  cash: number;
  bank: number;
  inventory: InventoryItem[];
  transactions: Transaction[];
  properties: PropertyState[];
  currentHomeId: string | null;
  job: JobState | null;
  objectives: ObjectiveState[];
  lastRentDay: number;
}

const SAVE_KEY = 'angola-life-save-v1';

function clamp(n: number, min: number, max: number) { return Math.max(min, Math.min(max, n)); }
function uid(prefix: string) { return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 100000)}`; }

export const PRODUCT_CATALOG: Omit<InventoryItem, 'qty'>[] = [
  { id: 'water', name: 'Agua', kind: 'drink', price: 250, hydration: 28 },
  { id: 'refri', name: 'Refrigerante', kind: 'drink', price: 500, hydration: 18, energy: 4 },
  { id: 'sumo', name: 'Sumo Natural', kind: 'drink', price: 700, hydration: 22, energy: 6 },
  { id: 'pao', name: 'Pao', kind: 'food', price: 200, hunger: 18 },
  { id: 'sandes', name: 'Sandes', kind: 'food', price: 900, hunger: 28 },
  { id: 'arroz', name: 'Arroz', kind: 'food', price: 1500, hunger: 35 },
  { id: 'frango', name: 'Frango', kind: 'food', price: 3500, hunger: 55 },
  { id: 'mufete', name: 'Mufete', kind: 'food', price: 4500, hunger: 70, comfort: 5 },
  { id: 'cafe', name: 'Cafe', kind: 'drink', price: 300, energy: 10, hydration: 6 },
  { id: 'sabonete', name: 'Sabonete', kind: 'household', price: 800, hygiene: 20 },
  { id: 'pasta', name: 'Pasta de Dentes', kind: 'household', price: 1200, hygiene: 12 },
];

export const DEFAULT_PROPERTIES: PropertyState[] = [
  { id: 'quarto-prenda', name: 'Quarto Simples (Prenda)', kind: 'room', mode: 'rent', price: 2500, owned: false, rented: false, address: 'Prenda, Rua dos Sertanejos', interiorId: 'interior-player-home' },
  { id: 'apt-prenda', name: 'Apartamento T2 (Prenda)', kind: 'apartment', mode: 'rent', price: 7500, owned: false, rented: false, address: 'Prenda, zona residencial', interiorId: 'interior-player-home' },
  { id: 'casa-prenda', name: 'Moradia Familiar (Prenda)', kind: 'house', mode: 'buy', price: 850000, owned: false, rented: false, address: 'Prenda, Lote residencial', interiorId: 'interior-player-home' },
];

export const DEFAULT_JOBS: JobState[] = [
  { id: 'job-loja', title: 'Assistente de Loja', employer: 'Cantina Mamadu', workplace: 'Cantina Mamadu', salary: 3500, shiftHours: '08:00-16:00', active: false, tasksCompleted: 0, totalEarned: 0 },
  { id: 'job-seguranca', title: 'Seguranca', employer: 'Supermercado Kilamba', workplace: 'Supermercado', salary: 4000, shiftHours: '18:00-06:00', active: false, tasksCompleted: 0, totalEarned: 0 },
  { id: 'job-entregas', title: 'Entregador', employer: 'Servico Local', workplace: 'Prenda', salary: 3000, shiftHours: '09:00-17:00', active: false, tasksCompleted: 0, totalEarned: 0 },
  { id: 'job-motorista', title: 'Motorista', employer: 'Transporte Local', workplace: 'Prenda', salary: 5000, shiftHours: '07:00-15:00', active: false, tasksCompleted: 0, totalEarned: 0 },
];

export function createDefaultLifeState(): LifeSimState {
  return {
    version: 1,
    identity: { name: 'Jogador', age: 22, origin: 'Luanda', neighborhood: 'Prenda' },
    cash: 15000,
    bank: 5000,
    inventory: [
      { id: 'water', name: 'Agua', kind: 'drink', qty: 2, price: 250, hydration: 28 },
      { id: 'pao', name: 'Pao', kind: 'food', qty: 2, price: 200, hunger: 18 },
    ],
    transactions: [
      { id: uid('tx'), at: Date.now(), kind: 'income', amount: 20000, label: 'Saldo inicial', balanceAfter: 15000, bankAfter: 5000 },
    ],
    properties: DEFAULT_PROPERTIES.map(p => ({ ...p })),
    currentHomeId: null,
    job: null,
    objectives: [
      { id: 'obj-food', label: 'Comprar comida ou agua', done: false, reward: 500 },
      { id: 'obj-home', label: 'Arranjar um lugar para viver', done: false, reward: 1000 },
      { id: 'obj-job', label: 'Conseguir o primeiro emprego', done: false, reward: 1000 },
      { id: 'obj-salary', label: 'Receber o primeiro salario', done: false, reward: 1500 },
      { id: 'obj-savings', label: 'Guardar 5000 AOA no banco', done: false, reward: 750 },
    ],
    lastRentDay: 0,
  };
}

export class LifeSim {
  public state: LifeSimState;

  public constructor() {
    this.state = this.load();
  }

  public get cash() { return this.state.cash; }
  public get bank() { return this.state.bank; }
  public get inventory() { return this.state.inventory; }
  public get transactions() { return this.state.transactions; }

  private pushTx(tx: Omit<Transaction, 'id' | 'at' | 'balanceAfter' | 'bankAfter'>): Transaction {
    const full: Transaction = { id: uid('tx'), at: Date.now(), balanceAfter: this.state.cash, bankAfter: this.state.bank, ...tx };
    this.state.transactions.unshift(full);
    this.state.transactions = this.state.transactions.slice(0, 30);
    return full;
  }

  public canAfford(amount: number): boolean { return amount >= 0 && this.state.cash >= amount; }

  public addCash(amount: number, label: string, kind: Transaction['kind'] = 'income'): boolean {
    if (!(amount > 0)) return false;
    this.state.cash += amount;
    this.pushTx({ kind, amount, label });
    this.save();
    return true;
  }

  public spendCash(amount: number, label: string, kind: Transaction['kind'] = 'expense'): boolean {
    if (!(amount > 0) || this.state.cash < amount) return false;
    this.state.cash -= amount;
    this.pushTx({ kind, amount: -amount, label });
    this.save();
    return true;
  }

  public deposit(amount: number): boolean {
    if (!(amount > 0) || this.state.cash < amount) return false;
    this.state.cash -= amount;
    this.state.bank += amount;
    this.pushTx({ kind: 'deposit', amount: -amount, label: 'Deposito bancario' });
    if (this.state.bank >= 5000) this.completeObjective('obj-savings', 'Poupanca alcancada.');
    this.save();
    return true;
  }

  public withdraw(amount: number): boolean {
    if (!(amount > 0) || this.state.bank < amount) return false;
    this.state.bank -= amount;
    this.state.cash += amount;
    this.pushTx({ kind: 'withdraw', amount, label: 'Levantamento bancario' });
    this.save();
    return true;
  }

  public addItem(productId: string, qty = 1): boolean {
    const prod = PRODUCT_CATALOG.find(p => p.id === productId);
    if (!prod || qty <= 0) return false;
    const existing = this.state.inventory.find(i => i.id === prod.id);
    if (existing) existing.qty += qty;
    else this.state.inventory.push({ ...prod, qty });
    this.save();
    return true;
  }

  public buy(productId: string, qty = 1): { ok: boolean; message: string } {
    const prod = PRODUCT_CATALOG.find(p => p.id === productId);
    if (!prod) return { ok: false, message: 'Produto invalido.' };
    const total = prod.price * qty;
    if (!this.canAfford(total)) return { ok: false, message: 'Dinheiro insuficiente.' };
    this.spendCash(total, `Compra: ${prod.name} x${qty}`, 'purchase');
    this.addItem(productId, qty);
    this.completeObjective('obj-food', 'Compraste mantimentos.');
    return { ok: true, message: `Compraste ${prod.name} x${qty} por ${total} AOA.` };
  }

  public useItem(itemId: string, needs: PlayerNeeds): { ok: boolean; message: string } {
    const item = this.state.inventory.find(i => i.id === itemId);
    if (!item || item.qty <= 0) return { ok: false, message: 'Item indisponivel.' };
    if (item.kind !== 'food' && item.kind !== 'drink' && item.kind !== 'household') return { ok: false, message: 'Este item nao pode ser usado agora.' };
    item.qty -= 1;
    if (item.qty <= 0) this.state.inventory = this.state.inventory.filter(i => i !== item);
    if (item.hunger) needs.eat(item.hunger);
    if (item.hydration) needs.drink(item.hydration);
    if (item.energy) needs.restBoost(item.energy);
    if (item.hygiene) needs.bathe(item.hygiene);
    if (item.comfort) (needs as any).comfort = clamp(((needs.getState() as any).comfort ?? 70) + item.comfort, 0, 100);
    this.save();
    return { ok: true, message: `Usaste ${item.name}.` };
  }

  public getCurrentHome(): PropertyState | null {
    return this.state.properties.find(p => p.id === this.state.currentHomeId) ?? null;
  }

  public rentProperty(id: string): { ok: boolean; message: string } {
    const p = this.state.properties.find(x => x.id === id);
    if (!p) return { ok: false, message: 'Propriedade invalida.' };
    if (p.owned || p.rented) return { ok: false, message: 'Propriedade indisponivel.' };
    if (p.mode !== 'rent') return { ok: false, message: 'Esta propriedade e para compra.' };
    if (!this.spendCash(p.price, `Renda: ${p.name}`, 'rent')) return { ok: false, message: 'Dinheiro insuficiente para renda.' };
    p.rented = true;
    this.state.currentHomeId = p.id;
    this.state.lastRentDay = this.dayNumber();
    this.completeObjective('obj-home', 'Ja tens onde viver.');
    return { ok: true, message: `Arrendaste ${p.name}.` };
  }

  public buyProperty(id: string): { ok: boolean; message: string } {
    const p = this.state.properties.find(x => x.id === id);
    if (!p) return { ok: false, message: 'Propriedade invalida.' };
    if (p.owned) return { ok: false, message: 'Ja e tua.' };
    if (p.mode !== 'buy') return { ok: false, message: 'Esta propriedade e para renda.' };
    if (!this.spendCash(p.price, `Compra: ${p.name}`, 'purchase')) return { ok: false, message: 'Dinheiro insuficiente para comprar.' };
    p.owned = true; p.rented = false;
    this.state.currentHomeId = p.id;
    this.completeObjective('obj-home', 'Ja tens onde viver.');
    return { ok: true, message: `Compraste ${p.name}.` };
  }

  public sleepHome(needs: PlayerNeeds): { ok: boolean; message: string; hours: number } {
    const home = this.getCurrentHome();
    if (!home) return { ok: false, message: 'Precisas de arrendar ou comprar uma casa primeiro.', hours: 0 };
    needs.sleep(8);
    needs.bathe(25);
    (needs as any).comfort = clamp(((needs.getState() as any).comfort ?? 70) + 15, 0, 100);
    this.save();
    return { ok: true, message: `Dormiste em ${home.name}. Energia e higiene recuperadas.`, hours: 8 };
  }

  public applyForJob(jobId: string): { ok: boolean; message: string } {
    const job = DEFAULT_JOBS.find(j => j.id === jobId);
    if (!job) return { ok: false, message: 'Emprego invalido.' };
    if (this.state.job?.active) return { ok: false, message: `Ja trabalhas como ${this.state.job.title}.` };
    this.state.job = { ...job, active: true };
    this.completeObjective('obj-job', 'Conseguiste emprego.');
    this.save();
    return { ok: true, message: `Emprego aceite: ${job.title} na ${job.employer}.` };
  }

  public doWorkShift(needs: PlayerNeeds): { ok: boolean; message: string } {
    const job = this.state.job;
    if (!job || !job.active) return { ok: false, message: 'Nao tens emprego ativo.' };
    const energy = needs.getState().energy;
    if (energy < 20) return { ok: false, message: 'Estas cansado demais para trabalhar.' };
    job.tasksCompleted += 1;
    job.totalEarned += job.salary;
    this.addCash(job.salary, `Salario: ${job.title}`, 'salary');
    needs.restBoost(-15);
    (needs as any).hunger = clamp((needs.getState().hunger ?? 100) - 10, 0, 100); // light penalty
    this.completeObjective('obj-salary', 'Recebeste o teu salario.');
    this.save();
    return { ok: true, message: `Turno concluido. Recebeste ${job.salary} AOA.` };
  }

  public completeObjective(id: string, note?: string): boolean {
    const obj = this.state.objectives.find(o => o.id === id);
    if (!obj || obj.done) return false;
    obj.done = true;
    if (obj.reward > 0) this.addCash(obj.reward, `Objetivo: ${obj.label}`, 'income');
    if (note) this.pushTx({ kind: 'income', amount: 0, label: note });
    this.save();
    return true;
  }

  public getActiveObjective(): ObjectiveState | null {
    return this.state.objectives.find(o => !o.done) ?? null;
  }

  public dayNumber(): number { return Math.floor(Date.now() / 86400000); }

  public tickDaily(): void {
    // Rent due daily for rented properties (simple).
    const home = this.getCurrentHome();
    if (home && home.rented) {
      const day = this.dayNumber();
      if (this.state.lastRentDay === 0) this.state.lastRentDay = day;
      const days = day - this.state.lastRentDay;
      if (days >= 1) {
        for (let i = 0; i < days; i++) {
          if (!this.spendCash(home.price, `Renda diaria: ${home.name}`, 'rent')) {
            // warning consequence: lose rented status (but keep progress)
            home.rented = false;
            if (this.state.currentHomeId === home.id) this.state.currentHomeId = null;
            this.pushTx({ kind: 'expense', amount: 0, label: `Falhaste renda de ${home.name}. Contrato terminado.` });
            break;
          }
        }
        this.state.lastRentDay = day;
        this.save();
      }
    }
  }

  public getIdentity(): PlayerIdentity { return this.state.identity; }
  public setIdentityName(name: string): void { this.state.identity.name = name.trim().slice(0, 24) || this.state.identity.name; this.save(); }

  public summary() {
    const home = this.getCurrentHome();
    const obj = this.getActiveObjective();
    return {
      name: this.state.identity?.name ?? 'Jogador',
      cash: this.state.cash,
      bank: this.state.bank,
      home: home?.name ?? 'Sem casa',
      job: this.state.job?.active ? `${this.state.job.title}` : 'Sem emprego',
      objective: obj?.label ?? 'Todos objetivos concluidos',
    };
  }

  public save(): void {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.state)); } catch {}
  }

  public load(): LifeSimState {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return createDefaultLifeState();
      const parsed = JSON.parse(raw) as Partial<LifeSimState>;
      if (!parsed || parsed.version !== 1) return createDefaultLifeState();
      const base = createDefaultLifeState();
      return {
        ...base,
        ...parsed,
        identity: parsed.identity && typeof parsed.identity === 'object'
          ? { ...base.identity, ...(parsed.identity as Partial<PlayerIdentity>) }
          : base.identity,
        cash: typeof parsed.cash === 'number' ? parsed.cash : base.cash,
        bank: typeof parsed.bank === 'number' ? parsed.bank : base.bank,
        inventory: Array.isArray(parsed.inventory) ? parsed.inventory.filter(Boolean) as InventoryItem[] : base.inventory,
        transactions: Array.isArray(parsed.transactions) ? parsed.transactions.slice(0, 30) as Transaction[] : base.transactions,
        properties: Array.isArray(parsed.properties) ? parsed.properties as PropertyState[] : base.properties,
        objectives: Array.isArray(parsed.objectives) ? parsed.objectives as ObjectiveState[] : base.objectives,
        currentHomeId: typeof parsed.currentHomeId === 'string' ? parsed.currentHomeId : null,
        job: (parsed.job && typeof parsed.job === 'object') ? parsed.job as JobState : null,
        lastRentDay: typeof parsed.lastRentDay === 'number' ? parsed.lastRentDay : 0,
      };
    } catch {
      return createDefaultLifeState();
    }
  }

  public reset(): void {
    this.state = createDefaultLifeState();
    this.save();
  }
}
