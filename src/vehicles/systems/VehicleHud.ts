import type { Vehicle } from '../core/Vehicle';
import type { VehicleDamageState } from '../config/VehicleTypes';
import { getSurfaceProfile } from '../surfaces/VehicleSurface';

const DAMAGE_LABELS: Readonly<Record<VehicleDamageState, string>> = {
  pristine: 'Sem danos',
  minorDamage: 'Danos ligeiros',
  moderateDamage: 'Danos moderados',
  severeDamage: 'Danos severos',
  disabled: 'Avariado',
};

export class VehicleHud {
  private readonly root: HTMLDivElement;
  private readonly speedEl: HTMLElement;
  private readonly gearEl: HTMLElement;
  private readonly stateEl: HTMLElement;
  private readonly surfaceEl: HTMLElement;
  private readonly damageEl: HTMLElement;
  private lastText = '';

  public constructor(container: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'vehicle-hud hidden';
    this.root.innerHTML = `
      <div class="vehicle-hud__speed"><span data-vh="speed">0</span><small>km/h</small></div>
      <div class="vehicle-hud__meta">
        <span data-vh="gear">P</span>
        <span data-vh="state">Estacionado</span>
        <span data-vh="surface">Asfalto</span>
        <span data-vh="damage">Sem danos</span>
      </div>
      <div class="vehicle-hud__hint">W/S acelerar/travar · A/D direção · Espaço travão de mão · E sair · V câmara</div>
    `;
    container.appendChild(this.root);
    this.speedEl = this.root.querySelector('[data-vh="speed"]') as HTMLElement;
    this.gearEl = this.root.querySelector('[data-vh="gear"]') as HTMLElement;
    this.stateEl = this.root.querySelector('[data-vh="state"]') as HTMLElement;
    this.surfaceEl = this.root.querySelector('[data-vh="surface"]') as HTMLElement;
    this.damageEl = this.root.querySelector('[data-vh="damage"]') as HTMLElement;
  }

  public show(v: boolean): void { this.root.classList.toggle('hidden', !v); }

  public update(vehicle: Vehicle | null): void {
    if (!vehicle) { this.show(false); return; }
    this.show(true);
    const speed = Math.round(vehicle.getSpeedKmh());
    const sp = vehicle.physics.pose.speed;
    const gear = sp > 0.2 ? 'D' : sp < -0.2 ? 'R' : 'N';
    const state = vehicle.state === 'disabled'
      ? 'Avariado — imobilizado'
      : vehicle.state === 'reversing'
        ? 'Marcha-atrás'
        : vehicle.state === 'braking'
          ? 'A travar'
          : vehicle.state === 'driving'
            ? 'Em condução'
            : 'Estacionado';
    const damageState = vehicle.damage.getState();
    const damage = DAMAGE_LABELS[damageState];
    const surface = getSurfaceProfile(vehicle.physics.pose.surface).label;
    const text = `${speed}|${gear}|${state}|${damage}|${surface}`;
    if (text === this.lastText) return;
    this.lastText = text;
    this.speedEl.textContent = String(speed);
    this.gearEl.textContent = gear;
    this.stateEl.textContent = state;
    this.damageEl.textContent = damage;
    this.surfaceEl.textContent = surface;
    this.root.dataset.damage = damageState;
  }

  public dispose(): void { this.root.remove(); }
}
