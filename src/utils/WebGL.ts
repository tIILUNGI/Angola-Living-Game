export interface WebGLSupportResult {
  supported: boolean;
  reason?: string;
}

export function checkWebGLSupport(
  canvas?: HTMLCanvasElement,
): WebGLSupportResult {
  if (typeof window === 'undefined') {
    return { supported: false, reason: 'Janela do navegador indisponível (window undefined).' };
  }

  if (typeof document === 'undefined') {
    return { supported: false, reason: 'Documento do navegador indisponível.' };
  }

  const probeCanvas = canvas ?? document.createElement('canvas');

  try {
    const context =
      probeCanvas.getContext('webgl2') ??
      probeCanvas.getContext('webgl') ??
      probeCanvas.getContext('experimental-webgl');

    if (!context) {
      return {
        supported: false,
        reason:
          'O navegador não conseguiu criar um contexto WebGL. Atualize o navegador ou ative a aceleração gráfica.',
      };
    }

    return { supported: true };
  } catch (error) {
    const detail = error instanceof Error ? error.message : 'Erro desconhecido ao testar WebGL.';
    return {
      supported: false,
      reason: `Falha ao inicializar WebGL: ${detail}`,
    };
  }
}
