import type { Vehicle } from '../core/Vehicle';

export class VehicleHud {
  private readonly root: HTMLDivElement;
  public constructor(container: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'vehicle-hud hidden';
    this.root.innerHTML = `
      <div class="vehicle-hud__speed"><span data-vh="speed">0</span><small>km/h</small></div>
      <div class="vehicle-hud__meta">
        <span data-vh="gear">P</span>
        <span data-vh="state">Estacionado</span>
      </div>
      <div class="vehicle-hud__hint">W/S acelerar/travar · A/D direção · Espaço travão de mão · E sair · V câmara</div>
    `;
    container.appendChild(this.root);
  }
  public show(v: boolean): void { this.root.classList.toggle('hidden', !v); }
  public update(vehicle: Vehicle | null): void {
    if (!vehicle) { this.show(false); return; }
    this.show(true);
    const speed = Math.round(vehicle.getSpeedKmh());
    const sp = vehicle.physics.pose.speed;
    const gear = sp > 0.2 ? 'D' : sp < -0.2 ? 'R' : 'N';
    const state = vehicle.state === 'reversing' ? 'Marcha-atrás' : vehicle.state === 'braking' ? 'A travar' : vehicle.state === 'driving' ? 'Em condução' : 'Estacionado';
    (this.root.querySelector('[data-vh="speed"]') as HTMLElement).textContent = String(speed);
    (this.root.querySelector('[data-vh="gear"]') as HTMLElement).textContent = gear;
    (this.root.querySelector('[data-vh="state"]') as HTMLElement).textContent = state;
  }
  public dispose(): void { this.root.remove(); }
}
