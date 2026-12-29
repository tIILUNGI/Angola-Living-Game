import './styles/main.css';
import { Game, type GameDebugState } from './core/Game';
import { DEFAULT_GAME_CONFIGURATION, type GameConfiguration } from './core/GameConfiguration';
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

/** Reads `?quality=low|medium|high`; invalid values fall back to the default. */
function resolveInitialConfiguration(): GameConfiguration {
  const params = new URLSearchParams(window.location.search);
  const requested = parseQualityLevel(params.get('quality'));
  if (!requested) {
    return DEFAULT_GAME_CONFIGURATION;
  }
  return { ...DEFAULT_GAME_CONFIGURATION, quality: requested };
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
      };
      (window as unknown as { __ANGOLA_DEBUG__?: AngolaDebugHandle }).__ANGOLA_DEBUG__ = debugApi;
      (globalThis as unknown as { __ANGOLA_DEBUG__?: AngolaDebugHandle }).__ANGOLA_DEBUG__ = debugApi;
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
