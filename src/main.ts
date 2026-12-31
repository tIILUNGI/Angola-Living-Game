import './styles/main.css';
import { Game, type GameDebugState } from './core/Game';
import { DEFAULT_GAME_CONFIGURATION, type GameConfiguration } from './core/GameConfiguration';
import { loadGameSettings } from './core/GameSettings';
import { parseQualityLevel, type QualityLevel } from './world/WorldConfiguration';

function showFatalError(message: string, detail?: string): void {
  const app = document.querySelector<HTMLElement>('#app');
  const target = app ?? document.body;

  target.innerHTML = `
    <div class="fatal-error" role="alert">
      <div class="fatal-error__panel">
        <p class="fatal-error__eyebrow">ANGOLA LIFE</p>
        <h1 class="fatal-error__title">Não foi possível iniciar o jogo</h1>
        <p class="fatal-error__message">${escapeHtml(message)}</p>
        ${detail ? `<p class="fatal-error__detail">${escapeHtml(detail)}</p>` : ''}
      </div>
    </div>
  `;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function getRequiredElement<T extends HTMLElement>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) {
    throw new Error(`Elemento obrigatório não encontrado: ${selector}`);
  }
  return element;
}

/** Reads `?quality=low|medium|high`; otherwise uses persisted settings (default: low for new installs). */
function resolveInitialConfiguration(): GameConfiguration {
  const params = new URLSearchParams(window.location.search);
  const requested = parseQualityLevel(params.get('quality'));
  if (requested) {
    return { ...DEFAULT_GAME_CONFIGURATION, quality: requested };
  }
  const saved = loadGameSettings();
  return { ...DEFAULT_GAME_CONFIGURATION, quality: saved.quality };
}

interface AngolaDebugHandle {
  getState: () => GameDebugState;
  setQuality: (level: QualityLevel) => void;
  teleport: (x: number, z: number, facingYaw?: number) => void;
  setCameraLook: (yaw: number, pitch?: number) => void;
  inspectCamera: (
    position: { x: number; y: number; z: number },
    target: { x: number; y: number; z: number },
  ) => void;
  clearInspectCamera: () => void;
  setTimeOfDay: (hour: number) => void;
  // Stage 5.3 vehicle QA helpers
  placeVehicle: (id: string, x: number, z: number, yaw?: number, speedKmh?: number) => boolean;
  selectVehicle: (id: string | null) => void;
  enterVehicle: (id: string) => boolean;
  exitVehicle: () => boolean;
  hijackTraffic: () => boolean;
  repairVehicles: () => void;
  setWetRoads: (wet: boolean | null) => void;
  nearbyNpcs: (x: number, z: number, radius?: number) => Array<{ id: string; x: number; z: number; state: string; reaction: string | null; active: boolean }>;
  lifeStatus: () => any;
  lifeBuy: (id: string, qty?: number) => any;
  lifeUseItem: (id: string) => any;
  lifeRent: (id: string) => any;
  lifeBuyHome: (id: string) => any;
  lifeSleep: () => any;
  lifeApplyJob: (id: string) => any;
  lifeWork: () => any;
  lifeDeposit: (amount: number) => any;
  lifeWithdraw: (amount: number) => any;
}

function bootstrap(): void {
  try {
    const config = resolveInitialConfiguration();
    const canvas = getRequiredElement<HTMLCanvasElement>(`#${config.canvasId}`);
    const overlayRoot = getRequiredElement<HTMLElement>('#overlay-root');

    const game = new Game(canvas, overlayRoot, config);
    game.start();

    window.addEventListener('beforeunload', () => {
      game.dispose();
    });

    {
      const debugApi: AngolaDebugHandle = {
        getState: () => game.getDebugState(),
        setQuality: (level) => {
          game.setQuality(level);
        },
        teleport: (x, z, facingYaw) => {
          game.teleportPlayer(x, z, facingYaw);
        },
        setCameraLook: (yaw, pitch) => {
          game.setCameraLook(yaw, pitch);
        },
        inspectCamera: (position, target) => {
          game.setInspectCamera(position, target);
        },
        clearInspectCamera: () => {
          game.clearInspectCamera();
        },
        setTimeOfDay: (hour) => {
          game.setTimeOfDayHour(hour);
        },
        placeVehicle: (id, x, z, yaw, speedKmh) => game.debugPlaceVehicle(id, x, z, yaw, speedKmh),
        selectVehicle: (id) => {
          game.debugSelectVehicle(id);
        },
        enterVehicle: (id) => game.debugEnterVehicle(id),
        exitVehicle: () => game.debugExitVehicle(),
        hijackTraffic: () => (game as any).debugHijackNearestTraffic?.() ?? false,
        repairVehicles: () => {
          game.repairVehicles();
        },
        setWetRoads: (wet) => {
          game.setWetRoads(wet);
        },
        nearbyNpcs: (x, z, radius) => game.debugNearbyNpcs(x, z, radius),
        lifeStatus: () => (game as any).lifeStatus(),
        lifeBuy: (id: string, qty?: number) => (game as any).lifeBuy(id, qty ?? 1),
        lifeUseItem: (id: string) => (game as any).lifeUseItem(id),
        lifeRent: (id: string) => (game as any).lifeRent(id),
        lifeBuyHome: (id: string) => (game as any).lifeBuyHome(id),
        lifeSleep: () => (game as any).lifeSleep(),
        lifeApplyJob: (id: string) => (game as any).lifeApplyJob(id),
        lifeWork: () => (game as any).lifeWork(),
        lifeDeposit: (amount: number) => (game as any).lifeDeposit(amount),
        lifeWithdraw: (amount: number) => (game as any).lifeWithdraw(amount),
      };
      (window as any).__ANGOLA_DEBUG__ = debugApi;
      (window as any).__game = game;
      (globalThis as any).__game = game;
      (globalThis as any).__ANGOLA_DEBUG__ = debugApi;
      (self as any).__ANGOLA_DEBUG__ = debugApi;
      (self as any).__game = game;
      (document as any).__ANGOLA_DEBUG__ = debugApi;
      (document as any).__game = game;
      if (import.meta.env.DEV) {
        console.info(`[${config.name}] v${config.version} iniciado (dev) - qualidade ${game.getQuality().label}.`);
      }
    }
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Erro desconhecido durante a inicialização.';
    const detail =
      error instanceof Error && error.stack
        ? 'Consulte a consola do navegador para detalhes técnicos.'
        : undefined;

    console.error('[ANGOLA LIFE] Falha na inicialização:', error);
    showFatalError(message, detail);
  }
}

bootstrap();
