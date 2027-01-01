import {
  CanvasTexture,
  Color,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshStandardMaterial,
  RGBAFormat,
  RepeatWrapping,
  SRGBColorSpace,
} from 'three';
import type { Texture } from 'three';
import { ALL_MATERIAL_KEYS, type MaterialKey } from './MaterialKeys';

type PatternName =
  | 'plaster'
  | 'concrete'
  | 'asphalt'
  | 'sidewalk'
  | 'plaza'
  | 'plazaMosaic'
  | 'roofTile'
  | 'roofZinc'
  | 'wood'
  | 'metal'
  | 'fabric'
  | 'glass'
  | 'ceramic'
  | 'ceramicBlue'
  | 'grass'
  | 'soil'
  | 'gravel'
  | 'water'
  | 'bark'
  | 'corrugated'
  | 'solar';

interface MaterialSpec {
  readonly color: number;
  readonly roughness: number;
  readonly metalness: number;
  readonly pattern?: PatternName;
  readonly emissive?: number;
  readonly emissiveIntensity?: number;
  readonly side?: 'double';
}

function clampByte(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value)));
}

function hash2(x: number, y: number, seed: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

function valueNoise(x: number, y: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = smooth(x - ix);
  const fy = smooth(y - iy);
  const a = hash2(ix, iy, seed);
  const b = hash2(ix + 1, iy, seed);
  const c = hash2(ix, iy + 1, seed);
  const d = hash2(ix + 1, iy + 1, seed);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

function fbm(x: number, y: number, seed: number, octaves = 3): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i += 1) {
    sum += valueNoise(x * freq, y * freq, seed + i * 17) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

type PixelPainter = (x: number, y: number, size: number) => readonly [number, number, number];

interface PatternSpec {
  readonly size: number;
  readonly seed: number;
  readonly paint: PixelPainter;
}

function gray(value: number, warm = 0): readonly [number, number, number] {
  return [clampByte(value + warm), clampByte(value), clampByte(value - warm * 0.6)];
}

function tileTone(x: number, y: number, cell: number, seed: number): number {
  const ix = Math.floor(x / cell);
  const iy = Math.floor(y / cell);
  return 0.92 + hash2(ix, iy, seed) * 0.16;
}

function joint(x: number, y: number, cell: number, width: number): number {
  return x % cell < width || y % cell < width ? 1 : 0;
}

const PATTERNS: Readonly<Record<PatternName, PatternSpec>> = {
  plaster: {
    size: 128,
    seed: 11,
    paint: (x, y) => {
      const coarse = fbm(x * 0.045, y * 0.045, 11, 4);
      const fine = fbm(x * 0.25, y * 0.25, 29, 2);
      const stain = Math.max(0, fbm(x * 0.03 + 7, y * 0.018, 41, 2) - 0.56) * 0.55;
      const speck = hash2(x, y, 51) > 0.992 ? -0.18 : 0;
      const tone = 0.82 + coarse * 0.1 + fine * 0.08 + 0.06 - stain + speck;
      return gray(tone * 255, 2);
    },
  },
  concrete: {
    size: 128,
    seed: 23,
    paint: (x, y) => {
      const coarse = fbm(x * 0.05, y * 0.05, 23, 3);
      const fine = hash2(x, y, 37);
      const pore = hash2(x, y, 73) > 0.985 ? -34 : 0;
      const seam = y % 64 < 1 ? -14 : 0;
      const tone = 0.84 + coarse * 0.12 + (fine - 0.5) * 0.05;
      return gray(tone * 255 + pore + seam);
    },
  },
  asphalt: {
    size: 256,
    seed: 101,
    paint: (x, y) => {
      const patch = fbm(x * 0.018, y * 0.018, 101, 3);
      const grit = hash2(x, y, 131);
      const pebble = grit > 0.975 ? 22 : grit > 0.93 ? -10 : 0;
      const base = 57 + patch * 14 + pebble + (hash2(x >> 1, y >> 1, 151) - 0.5) * 8;
      return gray(base, 1);
    },
  },
  sidewalk: {
    size: 256,
    seed: 211,
    paint: (x, y) => {
      const cell = 64;
      const isJoint = joint(x, y, cell, 3);
      const tone = tileTone(x, y, cell, 211) + (fbm(x * 0.2, y * 0.2, 223, 2) - 0.5) * 0.14;
      const grit = (hash2(x, y, 227) - 0.5) * 16;
      if (isJoint) {
        return [96 + grit * 0.4, 88 + grit * 0.4, 78 + grit * 0.4];
      }
      return [
        188 * tone + grit,
        174 * tone + grit,
        152 * tone + grit,
      ];
    },
  },
  plaza: {
    size: 256,
    seed: 307,
    paint: (x, y) => {
      // Calçada à portuguesa: cream limestone setts with sparse terracotta
      // accents arranged in loose diagonal bands.
      const cell = 32;
      const ix = Math.floor(x / cell);
      const iy = Math.floor(y / cell);
      const band = (ix + iy + Math.floor(hash2(ix, iy, 307) * 1.6)) % 5 === 0;
      const accent = band && hash2(ix, iy, 317) > 0.32;
      const isJoint = joint(x, y, cell, 2);
      const noise = (fbm(x * 0.16, y * 0.16, 311, 2) - 0.5) * 16 + (hash2(x, y, 313) - 0.5) * 9;
      if (isJoint) {
        return [132 + noise * 0.3, 120 + noise * 0.3, 102 + noise * 0.3];
      }
      if (accent) {
        return [164 + noise, 118 + noise * 0.85, 88 + noise * 0.7];
      }
      return [208 + noise, 192 + noise, 165 + noise * 0.9];
    },
  },
  plazaMosaic: {
    size: 128,
    seed: 331,
    paint: (x, y) => {
      const cell = 32;
      const fx = (x % cell) / cell - 0.5;
      const fy = (y % cell) / cell - 0.5;
      const diamond = Math.abs(fx) + Math.abs(fy);
      const noise = (hash2(x, y, 337) - 0.5) * 14;
      if (diamond > 0.42) {
        return [96 + noise, 74 + noise, 58 + noise];
      }
      if (diamond < 0.24) {
        return [178 + noise, 78 + noise, 52 + noise];
      }
      return [222 + noise, 202 + noise, 170 + noise];
    },
  },
  roofTile: {
    size: 128,
    seed: 401,
    paint: (x, y) => {
      const row = Math.floor(y / 24);
      const offset = (row % 2) * 16;
      const tx = (x + offset) % 32;
      const ty = y % 24;
      const barrel = 0.6 + 0.45 * Math.sin((tx / 32) * Math.PI);
      const lap = 0.76 + 0.24 * (ty / 24);
      const variation = 0.9 + hash2(Math.floor((x + offset) / 32), row, 401) * 0.2;
      const noise = (hash2(x, y, 409) - 0.5) * 0.09;
      const shade = Math.max(0.35, barrel * lap * variation + noise);
      const lichen = fbm(x * 0.07, y * 0.07, 419, 2) > 0.64 ? 0.86 : 1;
      return [204 * shade * lichen, 106 * shade * lichen, 68 * shade * lichen];
    },
  },
  roofZinc: {
    size: 128,
    seed: 431,
    paint: (x, y) => {
      const seam = x % 32 < 3 ? -26 : 0;
      const ridge = Math.sin((x % 32) / 32 * Math.PI) * 10;
      const streak = fbm(x * 0.4, y * 0.03, 433, 2) - 0.5;
      const rust = fbm(x * 0.08 + 5, y * 0.05, 439, 2) > 0.63 ? 1 : 0;
      const base = 142 + seam + ridge + streak * 28;
      return rust ? [base + 24, base - 14, base - 30] : [base - 4, base + 3, base + 8];
    },
  },
  wood: {
    size: 128,
    seed: 503,
    paint: (x, y) => {
      const warp = fbm(x * 0.08, y * 0.02, 503, 2) * 9;
      const grain = Math.sin(x * 0.55 + warp) * 0.5 + Math.sin(x * 1.7 + warp * 2) * 0.25;
      const streak = fbm(x * 0.35, y * 0.025, 509, 2) - 0.5;
      const tone = 0.86 + grain * 0.045 + streak * 0.16;
      return gray(tone * 255, 1);
    },
  },
  metal: {
    size: 128,
    seed: 601,
    paint: (x, y) => {
      const brushed = Math.sin(y * 1.3 + fbm(x * 0.05, y * 0.3, 601, 2) * 4) * 0.028;
      const noise = (hash2(x, y, 607) - 0.5) * 0.05;
      const tone = 0.86 + brushed + noise;
      return gray(tone * 255);
    },
  },
  fabric: {
    size: 128,
    seed: 701,
    paint: (x, y) => {
      const weave = ((Math.floor(x / 3) + Math.floor(y / 3)) % 2 === 0 ? 1 : -1) * 0.045;
      const fold = fbm(x * 0.05, y * 0.05, 701, 2) - 0.5;
      const tone = 0.87 + weave + fold * 0.14;
      return gray(tone * 255);
    },
  },
  glass: {
    size: 128,
    seed: 801,
    paint: (x, y) => {
      const diagonal = (x + y * 0.55 - 92) / 18;
      const streak = Math.exp(-diagonal * diagonal) * 36;
      const dirt = (fbm(x * 0.09, y * 0.09, 801, 2) - 0.5) * 16;
      const edge = y > 118 ? -14 : 0;
      return [72 + streak * 0.85 + dirt, 106 + streak + dirt, 128 + streak + dirt + edge];
    },
  },
  ceramic: {
    size: 128,
    seed: 811,
    paint: (x, y) => {
      const cell = 32;
      const isJoint = joint(x, y, cell, 2);
      const fx = (x % cell) / cell - 0.5;
      const fy = (y % cell) / cell - 0.5;
      const diamond = Math.abs(fx) + Math.abs(fy);
      const noise = (hash2(x, y, 821) - 0.5) * 14;
      if (isJoint) return [150, 136, 118];
      if (diamond > 0.34 && diamond < 0.44) return [148 + noise, 72 + noise, 46 + noise];
      if (diamond < 0.2) return [92 + noise, 116 + noise, 118 + noise];
      return [224 + noise, 206 + noise, 176 + noise];
    },
  },
  ceramicBlue: {
    size: 128,
    seed: 823,
    paint: (x, y) => {
      const cell = 32;
      const isJoint = joint(x, y, cell, 2);
      const fx = (x % cell) / cell - 0.5;
      const fy = (y % cell) / cell - 0.5;
      const diamond = Math.abs(fx) + Math.abs(fy);
      const noise = (hash2(x, y, 827) - 0.5) * 12;
      if (isJoint) return [132, 140, 148];
      if (diamond > 0.36 && diamond < 0.45) return [42 + noise, 86 + noise, 138 + noise];
      if (diamond < 0.16) return [52 + noise, 96 + noise, 146 + noise];
      return [226 + noise, 228 + noise, 218 + noise];
    },
  },
  grass: {
    size: 128,
    seed: 907,
    paint: (x, y) => {
      const patch = fbm(x * 0.06, y * 0.06, 907, 3);
      const blades = hash2(x, y, 911) - 0.5;
      const dry = fbm(x * 0.03 + 3, y * 0.03, 919, 2) > 0.68 ? 1 : 0;
      return dry
        ? [132 + patch * 30 + blades * 18, 132 + patch * 26 + blades * 16, 66 + blades * 10]
        : [78 + patch * 34 + blades * 16, 114 + patch * 34 + blades * 18, 50 + patch * 20 + blades * 10];
    },
  },
  soil: {
    size: 128,
    seed: 929,
    paint: (x, y) => {
      const patch = fbm(x * 0.08, y * 0.08, 929, 3);
      const grit = (hash2(x, y, 937) - 0.5) * 28;
      const pebble = hash2(x, y, 941) > 0.97 ? 24 : 0;
      return [122 + patch * 28 + grit + pebble, 94 + patch * 22 + grit * 0.8 + pebble, 64 + patch * 16 + grit * 0.6];
    },
  },
  gravel: {
    size: 128,
    seed: 947,
    paint: (x, y) => {
      const pebbleCell = Math.floor(hash2(x >> 2, y >> 2, 953) * 5);
      const patch = fbm(x * 0.08, y * 0.08, 947, 2);
      const base = 124 + patch * 18 + (pebbleCell - 2) * 9;
      return [base + 4, base - 2, base - 12];
    },
  },
  water: {
    size: 128,
    seed: 967,
    paint: (x, y) => {
      const ripple = Math.sin(y * 0.32 + fbm(x * 0.06, y * 0.06, 967, 2) * 8);
      const glint = ripple > 0.72 ? 34 : 0;
      const deep = fbm(x * 0.05, y * 0.05, 971, 3) - 0.5;
      return [54 + deep * 26 + glint, 118 + deep * 24 + glint, 128 + deep * 22 + glint];
    },
  },
  bark: {
    size: 128,
    seed: 977,
    paint: (x, y) => {
      const furrow = Math.abs(Math.sin(x * 0.24 + fbm(x * 0.05, y * 0.04, 977, 2) * 6));
      const tone = 0.48 + furrow * 0.34 + (hash2(x, y, 983) - 0.5) * 0.1;
      return [154 * tone, 124 * tone, 92 * tone];
    },
  },
  corrugated: {
    size: 128,
    seed: 991,
    paint: (x, y) => {
      const wave = 0.66 + 0.34 * Math.abs(Math.sin((x / 16) * Math.PI));
      const noise = (hash2(x, y, 997) - 0.5) * 0.08;
      const rust = fbm(x * 0.06, y * 0.08, 1009, 2) > 0.7 ? 0.16 : 0;
      const tone = wave * (1 - rust) + noise;
      return gray(tone * 255, 3);
    },
  },
  solar: {
    size: 128,
    seed: 1013,
    paint: (x, y) => {
      const lineX = x % 32 < 2;
      const lineY = y % 42 < 2;
      const noise = (hash2(x, y, 1019) - 0.5) * 10;
      if (lineX || lineY) return [132 + noise, 150 + noise, 166 + noise];
      const sheen = Math.sin((x + y) * 0.035) * 10;
      return [24 + sheen + noise, 46 + sheen + noise, 76 + sheen + noise];
    },
  },
};

const MATERIAL_SPECS: Readonly<Record<MaterialKey, MaterialSpec>> = {
  'plaster-cream': { color: 0xe6d6b8, roughness: 0.94, metalness: 0, pattern: 'plaster' },
  'plaster-ochre': { color: 0xc98a4b, roughness: 0.93, metalness: 0, pattern: 'plaster' },
  'plaster-terracotta': { color: 0xb9684a, roughness: 0.93, metalness: 0, pattern: 'plaster' },
  'plaster-rose': { color: 0xc48d86, roughness: 0.94, metalness: 0, pattern: 'plaster' },
  'plaster-blue': { color: 0x6e94a8, roughness: 0.93, metalness: 0, pattern: 'plaster' },
  'plaster-green': { color: 0x7e9879, roughness: 0.94, metalness: 0, pattern: 'plaster' },
  'plaster-sand': { color: 0xd0b68e, roughness: 0.95, metalness: 0, pattern: 'plaster' },
  'plaster-white': { color: 0xe9e4d8, roughness: 0.93, metalness: 0, pattern: 'plaster' },
  'plaster-yellow': { color: 0xd5b45c, roughness: 0.93, metalness: 0, pattern: 'plaster' },
  concrete: { color: 0x9b978f, roughness: 0.95, metalness: 0, pattern: 'concrete' },
  'concrete-light': { color: 0xb7b2a8, roughness: 0.94, metalness: 0, pattern: 'concrete' },
  'concrete-dark': { color: 0x77746e, roughness: 0.95, metalness: 0, pattern: 'concrete' },
  'trim-white': { color: 0xeee9dd, roughness: 0.86, metalness: 0, pattern: 'plaster' },
  'trim-cream': { color: 0xdccfb8, roughness: 0.88, metalness: 0, pattern: 'plaster' },
  'trim-grey': { color: 0x9a9a96, roughness: 0.88, metalness: 0, pattern: 'concrete' },
  'roof-tile': { color: 0xffffff, roughness: 0.9, metalness: 0.02, pattern: 'roofTile', side: 'double' },
  'roof-tile-weathered': {
    color: 0xd2c0ad,
    roughness: 0.94,
    metalness: 0.02,
    pattern: 'roofTile',
    side: 'double',
  },
  'roof-zinc': { color: 0xffffff, roughness: 0.58, metalness: 0.35, pattern: 'roofZinc', side: 'double' },
  'frame-white': { color: 0xe7e3da, roughness: 0.7, metalness: 0.05, pattern: 'metal' },
  'frame-wood': { color: 0x6e4a30, roughness: 0.82, metalness: 0, pattern: 'wood' },
  'frame-aluminium': { color: 0xa4a9ab, roughness: 0.42, metalness: 0.5, pattern: 'metal' },
  'frame-green': { color: 0x3d6250, roughness: 0.72, metalness: 0.05, pattern: 'metal' },
  'frame-dark': { color: 0x34393b, roughness: 0.68, metalness: 0.12, pattern: 'metal' },
  'fabric-red': { color: 0xa53a2c, roughness: 0.92, metalness: 0, pattern: 'fabric', side: 'double' },
  'fabric-green': { color: 0x3f6c4c, roughness: 0.92, metalness: 0, pattern: 'fabric', side: 'double' },
  'fabric-blue': { color: 0x3d6084, roughness: 0.92, metalness: 0, pattern: 'fabric', side: 'double' },
  'fabric-cream': { color: 0xd9c8a5, roughness: 0.93, metalness: 0, pattern: 'fabric', side: 'double' },
  glass: { color: 0xffffff, roughness: 0.2, metalness: 0.08, pattern: 'glass', emissive: 0x1c2d38, emissiveIntensity: 0.35 },
  'glass-light': { color: 0xe2edf0, roughness: 0.16, metalness: 0.06, pattern: 'glass', emissive: 0x263c48, emissiveIntensity: 0.3 },
  'glass-night': { color: 0xfff2cf, roughness: 0.18, metalness: 0.05, pattern: 'glass', emissive: 0xffc96a, emissiveIntensity: 0.0 },
  'glass-off': { color: 0x8fa0a8, roughness: 0.28, metalness: 0.04, pattern: 'glass', emissive: 0x0f1418, emissiveIntensity: 0.05 },
  'metal-dark': { color: 0x2e3133, roughness: 0.58, metalness: 0.42, pattern: 'metal' },
  'metal-green': { color: 0x345345, roughness: 0.58, metalness: 0.35, pattern: 'metal' },
  'metal-rust': { color: 0x84503a, roughness: 0.86, metalness: 0.18, pattern: 'metal' },
  'metal-galvanized': { color: 0xa3a8aa, roughness: 0.46, metalness: 0.52, pattern: 'metal' },
  wood: { color: 0x8d613d, roughness: 0.82, metalness: 0, pattern: 'wood' },
  'wood-dark': { color: 0x4d3524, roughness: 0.84, metalness: 0, pattern: 'wood' },
  'wood-green': { color: 0x4b6a52, roughness: 0.82, metalness: 0, pattern: 'wood' },
  'wood-blue': { color: 0x47657f, roughness: 0.82, metalness: 0, pattern: 'wood' },
  ceramic: { color: 0xffffff, roughness: 0.48, metalness: 0.02, pattern: 'ceramic' },
  'ceramic-blue': { color: 0xffffff, roughness: 0.42, metalness: 0.02, pattern: 'ceramicBlue' },
  asphalt: { color: 0xffffff, roughness: 0.97, metalness: 0, pattern: 'asphalt' },
  sidewalk: { color: 0xffffff, roughness: 0.95, metalness: 0, pattern: 'sidewalk' },
  curb: { color: 0xcdc7bc, roughness: 0.92, metalness: 0, pattern: 'concrete' },
  plaza: { color: 0xffffff, roughness: 0.92, metalness: 0, pattern: 'plaza' },
  'plaza-mosaic': { color: 0xffffff, roughness: 0.9, metalness: 0, pattern: 'plazaMosaic' },
  dirt: { color: 0xffffff, roughness: 1, metalness: 0, pattern: 'gravel' },
  gravel: { color: 0xc8bfae, roughness: 1, metalness: 0, pattern: 'gravel' },
  soil: { color: 0xffffff, roughness: 1, metalness: 0, pattern: 'soil' },
  water: { color: 0xffffff, roughness: 0.14, metalness: 0.2, pattern: 'water' },
  grass: { color: 0xffffff, roughness: 1, metalness: 0, pattern: 'grass' },
  'paint-white': { color: 0xe9e5da, roughness: 0.86, metalness: 0 },
  'paint-yellow': { color: 0xd9aa2c, roughness: 0.86, metalness: 0 },
  'paint-red': { color: 0xb4452f, roughness: 0.86, metalness: 0 },
  trunk: { color: 0xffffff, roughness: 0.95, metalness: 0, pattern: 'bark' },
  foliage: { color: 0x56743a, roughness: 0.94, metalness: 0, pattern: 'plaster' },
  'foliage-dark': { color: 0x3f5b2d, roughness: 0.95, metalness: 0, pattern: 'plaster' },
  'foliage-light': { color: 0x789044, roughness: 0.94, metalness: 0, pattern: 'plaster' },
  shrub: { color: 0x4f7038, roughness: 0.95, metalness: 0, pattern: 'plaster' },
  'flower-red': { color: 0xc24634, roughness: 0.85, metalness: 0 },
  rubber: { color: 0x242526, roughness: 0.88, metalness: 0 },
  'roof-deck': { color: 0x8b877d, roughness: 0.95, metalness: 0, pattern: 'concrete' },
  'container-blue': { color: 0x2d5f85, roughness: 0.62, metalness: 0.3, pattern: 'corrugated' },
  'container-green': { color: 0x356b4d, roughness: 0.64, metalness: 0.28, pattern: 'corrugated' },
  'container-rust': { color: 0x99512f, roughness: 0.8, metalness: 0.2, pattern: 'corrugated' },
  'lamp-glow': { color: 0xfff0c8, roughness: 0.4, metalness: 0, emissive: 0xffd68a, emissiveIntensity: 0.75 },
  'solar-panel': { color: 0xffffff, roughness: 0.32, metalness: 0.35, pattern: 'solar' },
};

function paintPattern(spec: PatternSpec, name: PatternName): DataTexture {
  const { size, seed } = spec;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const [r, g, b] = spec.paint(x, y, size);
      const offset = (y * size + x) * 4;
      data[offset] = clampByte(r + (hash2(x, y, seed) - 0.5) * 3);
      data[offset + 1] = clampByte(g + (hash2(x, y, seed + 3) - 0.5) * 3);
      data[offset + 2] = clampByte(b + (hash2(x, y, seed + 7) - 0.5) * 3);
      data[offset + 3] = 255;
    }
  }
  const texture = new DataTexture(data, size, size, RGBAFormat);
  texture.name = `pattern:${name}`;
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export interface SignMaterialOptions {
  readonly background: string;
  readonly foreground?: string;
}

function drawSignCanvas(
  canvas: HTMLCanvasElement,
  sign: string,
  background: string,
  foreground: string,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return;
  }
  const width = canvas.width;
  const height = canvas.height;
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, width, height);

  // Subtle painted gradient and frame lines so signs read as physical boards.
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, 'rgba(255,255,255,0.16)');
  gradient.addColorStop(0.45, 'rgba(255,255,255,0)');
  gradient.addColorStop(1, 'rgba(0,0,0,0.18)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = foreground;
  ctx.globalAlpha = 0.85;
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, width - 16, height - 16);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(15, 15, width - 30, height - 30);
  ctx.globalAlpha = 1;

  const text = sign.normalize('NFC');
  let fontSize = 60;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  do {
    ctx.font = `800 ${fontSize}px "Segoe UI", "Trebuchet MS", Arial, sans-serif`;
    fontSize -= 2;
  } while (ctx.measureText(text).width > width - 56 && fontSize > 24);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillText(text, width / 2 + 2, height / 2 + 3);
  ctx.fillStyle = foreground;
  ctx.fillText(text, width / 2, height / 2);
}

/**
 * Centralised registry of shared environment materials and procedural textures.
 * All environment systems resolve materials through this library; nothing else
 * creates MeshStandardMaterials for the district.
 */
export class MaterialLibrary {
  private readonly materials = new Map<string, MeshStandardMaterial>();
  private readonly patterns = new Map<PatternName, DataTexture>();
  private readonly signs = new Map<string, MeshStandardMaterial>();
  private readonly allTextures = new Set<Texture>();
  private readonly allMaterials = new Set<MeshStandardMaterial>();
  private anisotropy: number;
  private disposed = false;

  public constructor(anisotropy = 4) {
    this.anisotropy = anisotropy;
  }

  public get(key: MaterialKey): MeshStandardMaterial {
    const existing = this.materials.get(key);
    if (existing) {
      return existing;
    }
    const spec = MATERIAL_SPECS[key];
    const texture = spec.pattern ? this.getPattern(spec.pattern) : null;
    const material = new MeshStandardMaterial({
      name: key,
      color: new Color(spec.color),
      roughness: spec.roughness,
      metalness: spec.metalness,
      map: texture,
      emissive: new Color(spec.emissive ?? 0x000000),
      emissiveIntensity: spec.emissiveIntensity ?? 0,
      side: spec.side === 'double' ? 2 : 0,
    });
    this.materials.set(key, material);
    this.allMaterials.add(material);
    return material;
  }

  /**
   * Returns a cached sign material with a legible procedural board texture.
   * Falls back to a plain board texture when no DOM canvas is available (tests).
   */
  public getSignMaterial(sign: string, options: SignMaterialOptions): MeshStandardMaterial {
    const background = options.background;
    const foreground = options.foreground ?? '#fff4dc';
    const cacheKey = `${sign}|${background}|${foreground}`;
    const existing = this.signs.get(cacheKey);
    if (existing) {
      return existing;
    }

    let texture: Texture;
    if (typeof document !== 'undefined') {
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 112;
      drawSignCanvas(canvas, sign, background, foreground);
      const canvasTexture = new CanvasTexture(canvas);
      canvasTexture.name = `sign:${sign}`;
      canvasTexture.colorSpace = SRGBColorSpace;
      canvasTexture.anisotropy = Math.max(1, Math.min(8, this.anisotropy));
      canvasTexture.needsUpdate = true;
      texture = canvasTexture;
    } else {
      const data = new Uint8Array(4 * 4 * 4);
      const color = new Color(background);
      for (let i = 0; i < 16; i += 1) {
        data[i * 4] = clampByte(color.r * 255);
        data[i * 4 + 1] = clampByte(color.g * 255);
        data[i * 4 + 2] = clampByte(color.b * 255);
        data[i * 4 + 3] = 255;
      }
      const fallback = new DataTexture(data, 4, 4, RGBAFormat);
      fallback.name = `sign-fallback:${sign}`;
      fallback.colorSpace = SRGBColorSpace;
      fallback.needsUpdate = true;
      texture = fallback;
    }

    const material = new MeshStandardMaterial({
      name: `sign:${sign}`,
      map: texture,
      color: 0xffffff,
      roughness: 0.74,
      metalness: 0.02,
      emissive: 0xffffff,
      emissiveMap: texture,
      emissiveIntensity: 0.14,
    });
    this.signs.set(cacheKey, material);
    this.allMaterials.add(material);
    this.allTextures.add(texture);
    return material;
  }

  /** Updates texture anisotropy after a quality preset change. */
  public setAnisotropy(anisotropy: number): void {
    this.anisotropy = Math.max(1, anisotropy);
    for (const texture of this.patterns.values()) {
      texture.anisotropy = this.anisotropy;
      texture.needsUpdate = true;
    }
    for (const material of this.signs.values()) {
      const map = material.map;
      if (map) {
        map.anisotropy = Math.max(1, Math.min(8, this.anisotropy));
        map.needsUpdate = true;
      }
    }
  }

  public get materialCount(): number {
    return this.materials.size + this.signs.size;
  }

  public get patternTextureCount(): number {
    return this.patterns.size;
  }

  public get signTextureCount(): number {
    return this.signs.size;
  }

  /** Number of distinct material objects created, including signs. */
  public get registeredMaterialCount(): number {
    return this.allMaterials.size;
  }

  public get registeredTextureCount(): number {
    return this.allTextures.size;
  }

  public get disposedState(): boolean {
    return this.disposed;
  }

  /** Creates every key so tests and tooling can audit the complete palette. */
  public preloadAll(): void {
    for (const key of ALL_MATERIAL_KEYS) {
      this.get(key);
    }
  }

  public dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    for (const material of this.allMaterials) {
      material.dispose();
    }
    // allTextures already contains every pattern and sign texture exactly once.
    for (const texture of this.allTextures) {
      texture.dispose();
    }
    this.allMaterials.clear();
    this.allTextures.clear();
    this.patterns.clear();
    this.materials.clear();
    this.signs.clear();
  }

  private getPattern(name: PatternName): DataTexture {
    const existing = this.patterns.get(name);
    if (existing) {
      return existing;
    }
    const texture = paintPattern(PATTERNS[name], name);
    texture.anisotropy = this.anisotropy;
    this.patterns.set(name, texture);
    this.allTextures.add(texture);
    return texture;
  }
}
