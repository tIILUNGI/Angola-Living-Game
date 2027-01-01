import type { PlayerInput } from '../player/PlayerInput';
import type { CameraController } from '../world/CameraController';

export class MobileControls {
  private readonly root: HTMLDivElement;
  private readonly joystick: HTMLDivElement;
  private readonly knob: HTMLDivElement;
  private readonly lookArea: HTMLDivElement;
  private readonly actions: HTMLDivElement;
  private joystickPointer: number | null = null;
  private lookPointer: number | null = null;
  private joyCenter = { x: 0, y: 0 };
  private lookLast = { x: 0, y: 0 };
  private readonly input: PlayerInput;
  private readonly camera: CameraController;

  public constructor(container: HTMLElement, input: PlayerInput, camera: CameraController) {
    this.input = input;
    this.camera = camera;
    this.root = document.createElement('div');
    this.root.className = 'mobile-controls hidden';
    this.root.innerHTML = '<div class="mobile-rotate"><div class="mobile-rotate__card"><div class="mobile-rotate__icon">📱</div><div class="mobile-rotate__title">Roda o telemóvel</div><div class="mobile-rotate__text">Para jogar melhor, usa o modo horizontal (paisagem).</div></div></div>';
    this.joystick = document.createElement('div');
    this.joystick.className = 'mobile-joystick';
    this.knob = document.createElement('div');
    this.knob.className = 'mobile-joystick__knob';
    this.joystick.appendChild(this.knob);
    this.lookArea = document.createElement('div');
    this.lookArea.className = 'mobile-look';
    this.actions = document.createElement('div');
    this.actions.className = 'mobile-actions';
    this.actions.innerHTML = `
      <button type="button" class="mobile-btn mobile-btn--interact" data-act="interact">E</button>
      <button type="button" class="mobile-btn mobile-btn--jump" data-act="jump">Saltar</button>
      <button type="button" class="mobile-btn mobile-btn--run" data-act="run">Correr</button>
      <button type="button" class="mobile-btn mobile-btn--view" data-act="view">Câmara</button>
    `;
    this.root.append(this.lookArea, this.joystick, this.actions);
    container.appendChild(this.root);

    this.joystick.addEventListener('pointerdown', this.onJoyDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    this.lookArea.addEventListener('pointerdown', this.onLookDown);

    this.actions.addEventListener('pointerdown', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-act]');
      if (!btn) return;
      e.preventDefault();
      const act = btn.dataset.act;
      if (act === 'jump') this.input.queueJump();
      if (act === 'interact') this.input.queueInteract();
      if (act === 'view') this.input.queueViewToggle();
      if (act === 'run') { this.input.setVirtualRun(true); btn.classList.add('active'); }
    });
    this.actions.addEventListener('pointerup', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-act]');
      if (btn?.dataset.act === 'run') { this.input.setVirtualRun(false); btn.classList.remove('active'); }
    });
    this.actions.addEventListener('pointercancel', () => this.input.setVirtualRun(false));

    this.maybeEnable();
    window.addEventListener('resize', () => this.maybeEnable());
  }

  private maybeEnable(): void {
    // Only enable the on-screen touch controls when the primary pointer is
    // coarse AND there is no fine pointer (mouse/trackpad) available. Touch
    // laptops and the in-app browser report maxTouchPoints > 0 while the user
    // is actually on a mouse: showing the full-screen look layer there stole
    // mouse drags from the camera and clicks from the minimap.
    const coarse = window.matchMedia('(pointer: coarse)').matches;
    const fine = window.matchMedia('(any-pointer: fine)').matches;
    const touch = coarse && !fine;
    this.root.classList.toggle('hidden', !touch);
  }

  private readonly onJoyDown = (e: PointerEvent): void => {
    if (this.joystickPointer !== null) return;
    this.joystickPointer = e.pointerId;
    const r = this.joystick.getBoundingClientRect();
    this.joyCenter = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    this.updateJoystick(e.clientX, e.clientY);
    this.joystick.setPointerCapture?.(e.pointerId);
    e.preventDefault();
  };

  private readonly onLookDown = (e: PointerEvent): void => {
    if (this.lookPointer !== null) return;
    // ignore if on button
    if ((e.target as HTMLElement).closest('button')) return;
    this.lookPointer = e.pointerId;
    this.lookLast = { x: e.clientX, y: e.clientY };
    this.lookArea.setPointerCapture?.(e.pointerId);
    e.preventDefault();
  };

  private readonly onPointerMove = (e: PointerEvent): void => {
    if (e.pointerId === this.joystickPointer) {
      this.updateJoystick(e.clientX, e.clientY);
    }
    if (e.pointerId === this.lookPointer) {
      const dx = e.clientX - this.lookLast.x;
      const dy = e.clientY - this.lookLast.y;
      this.lookLast = { x: e.clientX, y: e.clientY };
      this.camera.applyLookInput(dx, dy);
    }
  };

  private readonly onPointerUp = (e: PointerEvent): void => {
    if (e.pointerId === this.joystickPointer) {
      this.joystickPointer = null;
      this.knob.style.transform = 'translate(0px, 0px)';
      this.input.setVirtualAxes(0, 0);
    }
    if (e.pointerId === this.lookPointer) {
      this.lookPointer = null;
    }
  };

  private updateJoystick(clientX: number, clientY: number): void {
    const dx = clientX - this.joyCenter.x;
    const dy = clientY - this.joyCenter.y;
    const max = 38;
    const dist = Math.hypot(dx, dy);
    const clamped = dist > max ? max / dist : 1;
    const kx = dx * clamped;
    const ky = dy * clamped;
    this.knob.style.transform = `translate(${kx}px, ${ky}px)`;
    // screen y down is backward
    const nx = Math.max(-1, Math.min(1, kx / max));
    const ny = Math.max(-1, Math.min(1, -ky / max));
    this.input.setVirtualAxes(nx, ny);
  }

  public dispose(): void {
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    this.root.remove();
  }
}
