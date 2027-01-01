import {
  CanvasTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  SRGBColorSpace,
  type Texture,
} from 'three';

/**
 * Procedural texture library for Stage 5.2 visual overhaul.
 *
 * Everything is generated at runtime on small offscreen canvases (no external
 * image downloads, no licence ambiguity). Textures are cached and shared by
 * the player avatar, every NPC rig and the vehicle model.
 *
 * In non-DOM environments (Vitest runs in node) generators return `null` so
 * materials simply fall back to their flat PBR parameters.
 */

const cache = new Map<string, Texture | null>();

function createTexture(
  key: string,
  width: number,
  draw: (ctx: CanvasRenderingContext2D, width: number, height: number) => void,
  options: { srgb?: boolean; repeat?: boolean; height?: number } = {},
): Texture | null {
  if (cache.has(key)) return cache.get(key) ?? null;
  if (typeof document === 'undefined') {
    cache.set(key, null);
    return null;
  }
  try {
    const height = options.height ?? width;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      cache.set(key, null);
      return null;
    }
    draw(ctx, width, height);
    const texture = new CanvasTexture(canvas);
    texture.name = `procedural-${key}`;
    if (options.srgb) texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 4;
    texture.magFilter = LinearFilter;
    texture.minFilter = LinearMipmapLinearFilter;
    if (options.repeat !== false) {
      texture.wrapS = RepeatWrapping;
      texture.wrapT = RepeatWrapping;
    }
    texture.needsUpdate = true;
    cache.set(key, texture);
    return texture;
  } catch {
    cache.set(key, null);
    return null;
  }
}

/** Small deterministic PRNG so generated textures look identical every run. */
function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function fillNoise(ctx: CanvasRenderingContext2D, size: number, seed: number, base: number, spread: number, count: number, radius = 1): void {
  const rand = mulberry(seed);
  ctx.fillStyle = `rgb(${base},${base},${base})`;
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < count; i += 1) {
    const v = Math.round(base + (rand() - 0.5) * 2 * spread);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    const r = radius * (0.5 + rand());
    ctx.fillRect(rand() * size, rand() * size, r, r);
  }
}

function fabricBump(): Texture | null {
  return createTexture('fabric-bump', 64, (ctx, size) => {
    fillNoise(ctx, size, 101, 128, 10, 260, 1.4);
    // Interlaced cotton weave.
    for (let y = 0; y < size; y += 4) {
      ctx.fillStyle = y % 8 === 0 ? 'rgba(255,255,255,0.26)' : 'rgba(0,0,0,0.20)';
      ctx.fillRect(0, y, size, 1.5);
    }
    for (let x = 0; x < size; x += 4) {
      ctx.fillStyle = x % 8 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.16)';
      ctx.fillRect(x, 0, 1.2, size);
    }
  });
}

function knitBump(): Texture | null {
  return createTexture('knit-bump', 64, (ctx, size) => {
    fillNoise(ctx, size, 202, 126, 8, 180, 1.2);
    for (let x = 0; x < size; x += 6) {
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.fillRect(x, 0, 2, size);
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(x + 3, 0, 1.5, size);
    }
    for (let y = 0; y < size; y += 8) {
      ctx.fillStyle = 'rgba(0,0,0,0.14)';
      ctx.fillRect(0, y, size, 1.5);
    }
  });
}

function denimBump(): Texture | null {
  return createTexture('denim-bump', 64, (ctx, size) => {
    fillNoise(ctx, size, 303, 132, 14, 260, 1.2);
    ctx.save();
    ctx.translate(size / 2, size / 2);
    ctx.rotate(-Math.PI / 4);
    for (let y = -size; y < size; y += 3) {
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(-size, y, size * 2, 1);
      ctx.fillStyle = 'rgba(0,0,0,0.20)';
      ctx.fillRect(-size, y + 1.5, size * 2, 0.8);
    }
    ctx.restore();
  });
}

function leatherBump(): Texture | null {
  return createTexture('leather-bump', 64, (ctx, size) => {
    fillNoise(ctx, size, 404, 128, 18, 220, 2.2);
    const rand = mulberry(4040);
    for (let i = 0; i < 120; i += 1) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 1 + rand() * 2;
      ctx.strokeStyle = `rgba(0,0,0,${0.10 + rand() * 0.16})`;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.stroke();
    }
  });
}

function skinBump(): Texture | null {
  return createTexture('skin-bump', 64, (ctx, size) => {
    fillNoise(ctx, size, 505, 128, 7, 900, 0.9);
    const rand = mulberry(5050);
    for (let i = 0; i < 70; i += 1) {
      const x = rand() * size;
      const y = rand() * size;
      ctx.fillStyle = 'rgba(0,0,0,0.13)';
      ctx.beginPath();
      ctx.arc(x, y, 0.6 + rand() * 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function hairBump(): Texture | null {
  return createTexture('hair-bump', 64, (ctx, size) => {
    fillNoise(ctx, size, 606, 120, 22, 150, 1.6);
    const rand = mulberry(6060);
    for (let i = 0; i < 110; i += 1) {
      const x = rand() * size;
      const y = rand() * size;
      const len = 3 + rand() * 9;
      ctx.strokeStyle = rand() > 0.5 ? 'rgba(255,255,255,0.30)' : 'rgba(0,0,0,0.34)';
      ctx.lineWidth = 0.8 + rand() * 0.8;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + (rand() - 0.5) * 5, y + len * 0.5, x + (rand() - 0.5) * 7, y + len);
      ctx.stroke();
    }
  });
}

function tireBump(): Texture | null {
  return createTexture('tire-bump', 64, (ctx, size) => {
    fillNoise(ctx, size, 707, 126, 8, 150, 1.2);
    for (let row = 0; row < 8; row += 1) {
      const y = row * 8;
      for (let col = 0; col < 8; col += 1) {
        const x = col * 8 + (row % 2) * 4;
        ctx.fillStyle = 'rgba(0,0,0,0.42)';
        ctx.fillRect(x, y, 3, 7);
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.fillRect(x + 4, y + 1, 2.2, 5.5);
      }
    }
  });
}

/** Wax-print / capulana inspired geometric textiles (contemporary, non-caricature). */
const CAPULANA_PALETTES: readonly { bg: string; a: string; b: string; c: string }[] = [
  { bg: '#1f3a5f', a: '#e0a83a', b: '#cf5b43', c: '#f0e4c8' },
  { bg: '#a8442f', a: '#efe1c4', b: '#2a7f7a', c: '#e6b84c' },
  { bg: '#1f6b58', a: '#e6b84c', b: '#14201d', c: '#f1e7cf' },
  { bg: '#3a2e5c', a: '#d06a8c', b: '#e28b46', c: '#f4ead8' },
  { bg: '#2f6fa8', a: '#f2ead9', b: '#e07a3a', c: '#132a44' },
];

export const CAPULANA_VARIANT_COUNT = CAPULANA_PALETTES.length;

function capulanaTexture(variant: number): Texture | null {
  const index = ((variant % CAPULANA_PALETTES.length) + CAPULANA_PALETTES.length) % CAPULANA_PALETTES.length;
  const palette = CAPULANA_PALETTES[index];
  return createTexture(`capulana-${index}`, 128, (ctx, size) => {
    ctx.fillStyle = palette.bg;
    ctx.fillRect(0, 0, size, size);
    // Diagonal flowing bands.
    ctx.save();
    ctx.translate(size / 2, size / 2);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = palette.a;
    ctx.fillRect(-size, -22, size * 2, 12);
    ctx.fillStyle = palette.c;
    ctx.fillRect(-size, -8, size * 2, 3);
    ctx.fillStyle = palette.b;
    ctx.fillRect(-size, 20, size * 2, 14);
    ctx.fillStyle = palette.a;
    ctx.fillRect(-size, 40, size * 2, 4);
    ctx.restore();
    // Diamond lattice.
    ctx.strokeStyle = palette.c;
    ctx.lineWidth = 1.6;
    const step = 32;
    for (let y = -step; y < size + step; y += step) {
      for (let x = -step; x < size + step; x += step) {
        const ox = (Math.floor(y / step) & 1) * (step / 2);
        ctx.beginPath();
        ctx.moveTo(x + ox, y - 10);
        ctx.lineTo(x + ox + 10, y);
        ctx.lineTo(x + ox, y + 10);
        ctx.lineTo(x + ox - 10, y);
        ctx.closePath();
        ctx.stroke();
        ctx.fillStyle = palette.a;
        ctx.beginPath();
        ctx.arc(x + ox, y, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Central medallion dots.
    ctx.fillStyle = palette.c;
    for (let i = 0; i < 8; i += 1) {
      const angle = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(size / 2 + Math.cos(angle) * 26, size / 2 + Math.sin(angle) * 26, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }, { srgb: true });
}

function licensePlateTexture(text: string): Texture | null {
  return createTexture(`plate-${text}`, 256, (ctx, w, h) => {
    ctx.fillStyle = '#eef0ee';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#174b8a';
    ctx.fillRect(0, 0, 34, h);
    ctx.fillStyle = '#f0c64a';
    ctx.beginPath();
    ctx.arc(17, 18, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2f2ef';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('AO', 17, 48);
    ctx.fillStyle = '#1a1c1f';
    ctx.textAlign = 'center';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText(text, 144, 37);
    ctx.strokeStyle = '#202326';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, w - 4, h - 4);
    ctx.fillStyle = '#2d3134';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText('ANGOLA LIFE', 144, 55);
  }, { srgb: true, repeat: false, height: 64 });
}

function centerScreenTexture(): Texture | null {
  return createTexture('car-screen', 256, (ctx, w, h) => {
    ctx.fillStyle = '#05080c';
    ctx.fillRect(0, 0, w, h);
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#0b1824');
    grad.addColorStop(1, '#111b15');
    ctx.fillStyle = grad;
    ctx.fillRect(4, 4, w - 8, h - 8);
    ctx.fillStyle = '#e6b24a';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('ANGOLA LIFE', 14, 34);
    ctx.fillStyle = '#d8dee5';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText('Rádio Prenda 98.7', 14, 58);
    ctx.fillStyle = '#6d7f90';
    ctx.font = '12px sans-serif';
    ctx.fillText('Luanda · 24°C', 14, 78);
    ctx.fillStyle = '#263849';
    ctx.fillRect(14, 92, 158, 4);
    ctx.fillStyle = '#e6b24a';
    ctx.fillRect(14, 92, 68, 4);
    ctx.fillStyle = '#163248';
    ctx.fillRect(178, 12, 66, 104);
    ctx.strokeStyle = '#3d7eab';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(186, 84);
    ctx.lineTo(204, 62);
    ctx.lineTo(216, 74);
    ctx.lineTo(236, 44);
    ctx.stroke();
    ctx.fillStyle = '#cfd8e0';
    ctx.font = '10px sans-serif';
    ctx.fillText('MAPA · PRENDA', 182, 108);
    ctx.fillStyle = '#7f8f9d';
    ctx.font = '10px sans-serif';
    ctx.fillText('24°C  ·  18:30', 14, 114);
  }, { srgb: true, repeat: false, height: 128 });
}

function clusterTexture(): Texture | null {
  return createTexture('car-cluster', 256, (ctx, w, h) => {
    ctx.fillStyle = '#030507';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#071018';
    ctx.fillRect(4, 4, w - 8, h - 8);
    const dial = (cx: number, color: string, value: number) => {
      ctx.strokeStyle = 'rgba(120,145,160,0.35)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(cx, 70, 38, Math.PI * 0.8, Math.PI * 2.2);
      ctx.stroke();
      ctx.strokeStyle = color;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(cx, 70, 38, Math.PI * 0.8, Math.PI * (0.8 + 1.4 * value));
      ctx.stroke();
      ctx.fillStyle = '#dbe6ee';
      ctx.font = 'bold 17px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(color === '#e6b24a' ? String(Math.round(value * 220)) : String(Math.round(value * 8)), cx, 76);
    };
    dial(62, '#5fd0e6', 0.05);
    dial(194, '#e6b24a', 0.28);
    ctx.fillStyle = '#8ea4b5';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('km/h', 62, 96);
    ctx.fillText('x1000 rpm', 194, 96);
    ctx.fillStyle = '#5fd0e6';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText('P   R   N   D', 128, 38);
    ctx.fillStyle = '#e6b24a';
    ctx.fillText('D', 128, 54);
    ctx.fillStyle = '#92a2ae';
    ctx.font = '10px sans-serif';
    ctx.fillText('12:30', 128, 112);
  }, { srgb: true, repeat: false, height: 128 });
}

function badgeTexture(): Texture | null {
  return createTexture('car-badge', 128, (ctx, size) => {
    ctx.clearRect(0, 0, size, size);
    ctx.strokeStyle = '#d7dce2';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(size / 2, 12);
    ctx.lineTo(size - 18, size / 2);
    ctx.lineTo(size / 2, size - 12);
    ctx.lineTo(18, size / 2);
    ctx.closePath();
    ctx.stroke();
    ctx.strokeStyle = '#e8c36a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(size / 2, 36);
    ctx.lineTo(size - 44, size / 2);
    ctx.lineTo(size / 2, size - 36);
    ctx.lineTo(44, size / 2);
    ctx.closePath();
    ctx.stroke();
  }, { srgb: true, repeat: false });
}

export const VisualTextures = {
  fabricBump,
  knitBump,
  denimBump,
  leatherBump,
  skinBump,
  hairBump,
  tireBump,
  capulana: capulanaTexture,
  licensePlate: licensePlateTexture,
  centerScreen: centerScreenTexture,
  cluster: clusterTexture,
  badge: badgeTexture,
};

/** Small helper to make one of the shared bump textures tile more or less densely. */
export function cloneTextureRepeat(texture: Texture | null, repeatX: number, repeatY: number): Texture | null {
  if (!texture) return null;
  const clone = texture.clone();
  clone.wrapS = RepeatWrapping;
  clone.wrapT = RepeatWrapping;
  clone.repeat.set(repeatX, repeatY);
  clone.needsUpdate = true;
  return clone;
}
