import type { NavPoint, NavigationStatus } from '../../navigation/NavigationTypes';

export interface NavigationHudState {
  readonly visible: boolean;
  readonly status: NavigationStatus;
  readonly destinationLabel: string | null;
  readonly remainingDistance: number;
  /** Bearing to follow, in radians, relative to camera forward (0 = straight ahead, + = right, - = left). */
  readonly bearing: number | null;
  readonly elevated: boolean;
  readonly insideInterior: boolean;
  readonly mode?: 'pedestrian' | 'vehicle';
  readonly instruction?: string;
}

function clampAngle(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function navigationBearing(
  playerX: number,
  playerZ: number,
  target: NavPoint,
  cameraYaw: number,
): number {
  // World direction to target.
  const dx = target.x - playerX;
  const dz = target.z - playerZ;
  // Camera forward in world space is (-sin(yaw), -cos(yaw)).
  // We want the signed angle from camera forward to target direction, clockwise on screen.
  // forward = (-sin(yaw), -cos(yaw)), right = (cos(yaw), -sin(yaw)).
  const forwardX = -Math.sin(cameraYaw);
  const forwardZ = -Math.cos(cameraYaw);
  const rightX = Math.cos(cameraYaw);
  const rightZ = -Math.sin(cameraYaw);
  const x = dx * rightX + dz * rightZ;
  const y = dx * forwardX + dz * forwardZ;
  return clampAngle(Math.atan2(x, y));
}

export function pickNavigationTarget(route: readonly NavPoint[], destination: NavPoint | null): NavPoint | null {
  if (route.length >= 2) {
    // route[0] is the player position (trimmed by controller); aim at next point.
    return route[1] ?? route[route.length - 1] ?? destination;
  }
  return destination;
}

export class NavigationHud {
  private readonly el: HTMLDivElement;
  private readonly arrow: HTMLDivElement;
  private readonly label: HTMLDivElement;
  private readonly distance: HTMLDivElement;
  private readonly status: HTMLDivElement;
  private readonly cancelBtn: HTMLButtonElement;
  private lastKey = '';

  public constructor(container: HTMLElement, onCancel: () => void) {
    this.el = document.createElement('div');
    this.el.className = 'nav-hud hidden';
    this.el.setAttribute('aria-live', 'polite');
    this.el.innerHTML = `
      <div class="nav-hud__arrow" data-nav-arrow>↑</div>
      <div class="nav-hud__body">
        <div class="nav-hud__label" data-nav-label></div>
        <div class="nav-hud__status" data-nav-status></div>
      </div>
      <div class="nav-hud__distance" data-nav-distance></div>
      <button type="button" class="nav-hud__cancel" data-nav-cancel title="Cancelar navegação">✕</button>
    `;
    this.arrow = this.el.querySelector('[data-nav-arrow]') as HTMLDivElement;
    this.label = this.el.querySelector('[data-nav-label]') as HTMLDivElement;
    this.distance = this.el.querySelector('[data-nav-distance]') as HTMLDivElement;
    this.status = this.el.querySelector('[data-nav-status]') as HTMLDivElement;
    this.cancelBtn = this.el.querySelector('[data-nav-cancel]') as HTMLButtonElement;
    this.cancelBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      onCancel();
    });
    container.appendChild(this.el);
  }

  public update(state: NavigationHudState): void {
    const key = JSON.stringify({
      v: state.visible,
      s: state.status,
      l: state.destinationLabel ?? '',
      d: Math.round(state.remainingDistance),
      b: state.bearing === null ? null : Math.round(state.bearing * 100) / 100,
      e: state.elevated,
      i: state.insideInterior,
      m: state.mode ?? 'pedestrian',
      ins: state.instruction ?? '',
    });
    if (key === this.lastKey) return;
    this.lastKey = key;

    if (!state.visible) {
      this.el.classList.add('hidden');
      return;
    }
    this.el.classList.remove('hidden');
    this.el.dataset.status = state.status;
    this.el.classList.toggle('nav-hud--arrived', state.status === 'arrived');
    this.el.classList.toggle('nav-hud--blocked', state.status === 'blocked');

    this.label.textContent = state.destinationLabel ? `Destino: ${state.destinationLabel}` : 'Destino';

    if (state.status === 'arrived') {
      this.arrow.textContent = '✓';
      this.arrow.style.transform = 'none';
      this.status.textContent = state.instruction ?? 'Chegou ao destino.';
      this.distance.textContent = '0 m';
      return;
    }

    if (state.status === 'blocked') {
      this.arrow.textContent = '!';
      this.arrow.style.transform = 'none';
      const modeLabel = state.mode === 'vehicle' ? 'rodoviária' : 'pedonal';
      this.status.textContent = state.elevated
        ? 'Navegação indisponível em piso elevado. Desce ao nível da rua.'
        : (state.instruction ?? `Sem rota ${modeLabel} disponível para este destino.`);
      this.distance.textContent = state.elevated ? '—' : 'sem rota';
      return;
    }

    // active
    this.arrow.textContent = '↑';
    if (state.bearing === null) {
      this.arrow.style.transform = 'none';
    } else {
      this.arrow.style.transform = `rotate(${state.bearing}rad)`;
    }
    const modePrefix = state.mode === 'vehicle' ? 'Carro' : 'A pé';
    this.status.textContent = state.instruction ? `${modePrefix} · ${state.instruction}` : 'Segue a seta e a linha azul no mapa.';
    this.distance.textContent = `${Math.max(0, Math.round(state.remainingDistance))} m`;
  }

  public dispose(): void {
    this.el.remove();
  }
}
