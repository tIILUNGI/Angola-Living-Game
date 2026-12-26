import './styles/main.css';
import { Game, type GameDebugState } from './core/Game';
import { DEFAULT_GAME_CONFIGURATION } from './core/GameConfiguration';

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

function bootstrap(): void {
  try {
    const canvas = getRequiredElement<HTMLCanvasElement>(`#${DEFAULT_GAME_CONFIGURATION.canvasId}`);
    const overlayRoot = getRequiredElement<HTMLElement>('#overlay-root');

    const game = new Game(canvas, overlayRoot, DEFAULT_GAME_CONFIGURATION);
    game.start();

    window.addEventListener('beforeunload', () => {
      game.dispose();
    });

    if (import.meta.env.DEV) {
      const debugHost = window as unknown as {
        __ANGOLA_DEBUG__?: { getState: () => GameDebugState };
      };
      debugHost.__ANGOLA_DEBUG__ = { getState: () => game.getDebugState() };
      console.info(
        `[${DEFAULT_GAME_CONFIGURATION.name}] v${DEFAULT_GAME_CONFIGURATION.version} iniciado (dev).`,
      );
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
