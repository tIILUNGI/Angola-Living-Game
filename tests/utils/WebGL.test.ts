import { afterEach, describe, expect, it } from 'vitest';
import { checkWebGLSupport } from '../../src/utils/WebGL';

type GlobalKey = 'window' | 'document';

function setGlobal(key: GlobalKey, value: unknown): void {
  Object.defineProperty(globalThis, key, {
    value,
    configurable: true,
    writable: true,
  });
}

function deleteGlobal(key: GlobalKey): void {
  Reflect.deleteProperty(globalThis, key);
}

function restoreGlobal(key: GlobalKey, original: PropertyDescriptor | undefined): void {
  if (original) {
    Object.defineProperty(globalThis, key, original);
  } else {
    Reflect.deleteProperty(globalThis, key);
  }
}

describe('checkWebGLSupport', () => {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const originalDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');

  afterEach(() => {
    restoreGlobal('window', originalWindow);
    restoreGlobal('document', originalDocument);
  });

  it('returns unsupported when window is not available', () => {
    deleteGlobal('window');
    deleteGlobal('document');

    const result = checkWebGLSupport();
    expect(result.supported).toBe(false);
    expect(result.reason).toBeTruthy();
  });

  it('returns unsupported when canvas context creation fails', () => {
    const fakeCanvas = {
      getContext: () => null,
    } as unknown as HTMLCanvasElement;

    setGlobal('window', {});
    setGlobal('document', {
      createElement: () => fakeCanvas,
    });

    const result = checkWebGLSupport();
    expect(result.supported).toBe(false);
    expect(result.reason).toContain('WebGL');
  });

  it('returns supported when a webgl context is available', () => {
    const fakeContext = {};
    const fakeCanvas = {
      getContext: (type: string) => (type === 'webgl2' ? fakeContext : null),
    } as unknown as HTMLCanvasElement;

    setGlobal('window', {});
    setGlobal('document', {
      createElement: () => fakeCanvas,
    });

    const result = checkWebGLSupport();
    expect(result.supported).toBe(true);
    expect(result.reason).toBeUndefined();
  });
});
