export interface CantinaProduct { id: string; name: string; priceKz: number; }
export const CANTINA_CATALOG: readonly CantinaProduct[] = [
  { id: 'water', name: 'Agua 500ml', priceKz: 250 },
  { id: 'refri', name: 'Refrigerante', priceKz: 500 },
  { id: 'sumo', name: 'Sumo Natural', priceKz: 700 },
  { id: 'pao', name: 'Pao', priceKz: 200 },
  { id: 'sandes', name: 'Sandes', priceKz: 900 },
  { id: 'cafe', name: 'Cafe', priceKz: 300 },
];

export const SUPERMARKET_CATALOG: readonly CantinaProduct[] = [
  { id: 'water', name: 'Agua 1.5L', priceKz: 450 },
  { id: 'refri', name: 'Refrigerante', priceKz: 500 },
  { id: 'sumo', name: 'Sumo Natural', priceKz: 700 },
  { id: 'pao', name: 'Pao', priceKz: 200 },
  { id: 'arroz', name: 'Arroz', priceKz: 1500 },
  { id: 'frango', name: 'Frango', priceKz: 3500 },
  { id: 'mufete', name: 'Mufete pronto', priceKz: 4500 },
  { id: 'sabonete', name: 'Sabonete', priceKz: 800 },
  { id: 'pasta', name: 'Pasta de Dentes', priceKz: 1200 },
];

type Cart = Record<string, number>;

export interface CantinaPurchase { id: string; name: string; qty: number; }

export class CantinaShopUI {
  private readonly root: HTMLDivElement;
  private readonly list: HTMLDivElement;
  private readonly totalEl: HTMLDivElement;
  private readonly feedback: HTMLDivElement;
  private readonly titleEl: HTMLDivElement;
  private readonly subtitleEl: HTMLDivElement;
  private cart: Cart = {};
  private catalog: readonly CantinaProduct[] = CANTINA_CATALOG;
  private openState = false;
  private onCloseCb: (() => void) | null = null;
  private onConfirmCb: ((items: CantinaPurchase[]) => void) | null = null;

  constructor() {
    this.root = document.createElement('div');
    this.root.style.cssText = 'position:fixed;inset:0;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.45);z-index:60;font-family:system-ui,sans-serif;';
    const panel = document.createElement('div');
    panel.style.cssText = 'background:#1f1b17;color:#f3eadf;min-width:320px;max-width:92vw;padding:16px 18px;border:2px solid #8a6a4a;border-radius:10px;box-shadow:0 10px 30px rgba(0,0,0,.5);';
    panel.innerHTML = '<div class="shop-title" style="font-size:18px;font-weight:700;margin-bottom:4px;">Cantina Mamadu</div><div class="shop-sub" style="font-size:12px;opacity:.8;margin-bottom:10px;">Comercio local (simulado) - Kz</div>';
    this.titleEl = panel.querySelector('.shop-title') as HTMLDivElement;
    this.subtitleEl = panel.querySelector('.shop-sub') as HTMLDivElement;
    this.list = document.createElement('div');
    this.totalEl = document.createElement('div');
    this.totalEl.style.cssText = 'margin-top:10px;font-weight:700;';
    this.feedback = document.createElement('div');
    this.feedback.style.cssText = 'min-height:18px;margin-top:8px;font-size:12px;color:#b8e0a8;';
    const actions = document.createElement('div');
    actions.style.cssText = 'display:flex;gap:8px;margin-top:12px;justify-content:flex-end;';
    const cancel = document.createElement('button');
    cancel.textContent = 'Fechar';
    const confirm = document.createElement('button');
    confirm.textContent = 'Confirmar compra';
    for (const b of [cancel, confirm]) {
      b.style.cssText = 'padding:8px 10px;border-radius:6px;border:1px solid #8a6a4a;background:#3a2f26;color:#f3eadf;cursor:pointer;';
    }
    confirm.style.background = '#5a3f24';
    cancel.onclick = () => this.close();
    confirm.onclick = () => this.confirm();
    actions.append(cancel, confirm);
    panel.append(this.list, this.totalEl, this.feedback, actions);
    this.root.append(panel);
    this.root.addEventListener('click', (e) => { if (e.target === this.root) this.close(); });
    document.body.appendChild(this.root);
  }

  isOpen(): boolean { return this.openState; }

  open(onClose?: () => void, onConfirm?: (items: CantinaPurchase[]) => void, opts?: { title?: string; subtitle?: string; catalog?: readonly CantinaProduct[] }): void {
    this.onCloseCb = onClose ?? null;
    this.onConfirmCb = onConfirm ?? null;
    this.catalog = opts?.catalog ?? CANTINA_CATALOG;
    this.titleEl.textContent = opts?.title ?? 'Cantina Mamadu';
    this.subtitleEl.textContent = opts?.subtitle ?? 'Comercio local (simulado) - Kz';
    this.cart = {};
    this.feedback.textContent = '';
    this.openState = true;
    this.root.style.display = 'flex';
    this.render();
  }

  close(): void {
    this.openState = false;
    this.root.style.display = 'none';
    this.onCloseCb?.();
    this.onCloseCb = null;
  }

  private confirm(): void {
    const total = this.total();
    const count = Object.values(this.cart).reduce((a,b)=>a+b,0);
    if (count <= 0) { this.feedback.style.color = '#f2c9a0'; this.feedback.textContent = 'Escolha pelo menos 1 item.'; return; }
    const items: CantinaPurchase[] = this.catalog
      .map((p) => ({ id: p.id, name: p.name, qty: this.cart[p.id] ?? 0 }))
      .filter((p) => p.qty > 0);
    this.onConfirmCb?.(items);
    this.feedback.style.color = '#b8e0a8';
    this.feedback.textContent = `Compra confirmada: ${count} item(ns) - ${total} Kz.`;
    this.cart = {};
    this.render();
  }

  private total(): number { return this.catalog.reduce((s,p)=>s + (this.cart[p.id] ?? 0) * p.priceKz, 0); }

  private render(): void {
    this.list.innerHTML = '';
    for (const p of this.catalog) {
      const row = document.createElement('div');
      row.style.cssText = 'display:grid;grid-template-columns:1fr auto auto auto auto;gap:8px;align-items:center;padding:6px 0;border-bottom:1px solid rgba(255,255,255,.08);font-size:13px;';
      const name = document.createElement('div'); name.textContent = p.name;
      const price = document.createElement('div'); price.textContent = `${p.priceKz} Kz`; price.style.opacity='0.85';
      const minus = document.createElement('button'); minus.textContent='-';
      const qty = document.createElement('div'); qty.textContent = String(this.cart[p.id] ?? 0); qty.style.minWidth='18px'; qty.style.textAlign='center';
      const plus = document.createElement('button'); plus.textContent='+';
      for (const b of [minus, plus]) { b.style.cssText='width:28px;height:28px;border-radius:5px;border:1px solid #8a6a4a;background:#2f2721;color:#f3eadf;cursor:pointer;'; }
      minus.onclick = () => { this.cart[p.id] = Math.max(0, (this.cart[p.id] ?? 0) - 1); this.render(); };
      plus.onclick = () => { this.cart[p.id] = (this.cart[p.id] ?? 0) + 1; this.render(); };
      row.append(name, price, minus, qty, plus);
      this.list.append(row);
    }
    this.totalEl.textContent = `Total: ${this.total()} Kz`;
  }

  dispose(): void { this.root.remove(); }
}
