import type { Vehicle } from '../core/Vehicle';

export class VehicleHud {
  private readonly root: HTMLDivElement;
  public constructor(container: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'vehicle-hud hidden';
    this.root.innerHTML = `
      <div class=\"vehicle-hud__speed\"><span data-vh=\"speed\">0</span><small>km/h</small></div>
      <div class=\"vehicle-hud__meta\">
        <span data-vh=\"gear\">P</span>
        <span data-vh=\"state\">Estacionado</span>
      </div>
      <div class=\"vehicle-hud__hint\">W/S acelerar/travar \u00B7 A/D dire\u00E7\u00E3o \u00B7 Espa\u00E7o trav\u00E3o de m\u00E3o \u00B7 E sair \u00B7 V c\u00E2mara</div>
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
    const state = vehicle.state === 'reversing' ? 'Marcha-atr\u00E1s' : vehicle.state === 'braking' ? 'A travar' : vehicle.state === 'driving' ? 'Em condu\u00E7\u00E3o' : 'Estacionado';
    (this.root.querySelector('[data-vh=\"speed\"]') as HTMLElement).textContent = String(speed);
    (this.root.querySelector('[data-vh=\"gear\"]') as HTMLElement).textContent = gear;
    (this.root.querySelector('[data-vh=\"state\"]') as HTMLElement).textContent = state;
  }
  public dispose(): void { this.root.remove(); }
}
