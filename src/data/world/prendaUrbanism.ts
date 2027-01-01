import type { BuildingDefinition, BuildingKind } from '../../environment/buildings/BuildingDefinitions';
import {
  buildingHash,
  facingOutward,
  resolveBuildingExterior,
} from '../../environment/buildings/BuildingEntrance';
import type {
  FabricKey,
  FrameKey,
  MaterialKey,
  PlasterKey,
  RoofKey,
  TrimKey,
} from '../../environment/materials/MaterialKeys';
import type {
  BenchDefinition,
  BollardDefinition,
  LampDefinition,
  PlanterDefinition,
  PropertyWallDefinition,
  ShrubDefinition,
  TreeDefinition,
} from '../../environment/props/PropSystem';
import {
  computeRoadLayout,
  type AxisRoadDefinition,
  type RoadDefinition,
} from '../../environment/roads/RoadLayout';
import {
  expandRect,
  footprintFor,
  rectInside,
  rectsOverlap,
  type Facing,
  type Point2,
  type Rect,
} from '../../world/WorldCoordinates';

/**
 * Deterministic urbanism generator for the Prenda slice (Stage 3.3.1).
 *
 * Everything produced here is marked `procedural-fill`: it is NOT surveyed
 * geography. Named landmarks keep their own `approximate` provenance in
 * `prenda.ts`; this module only fills the blocks between them with coherent
 * Luanda-style mixed urban fabric: street-front rows of apartment blocks,
 * walled quintais with gates aligned to the door, neighbourhood shops,
 * pátios, static parking courts, street lighting, trees and furniture.
 */

export type UrbanismGroundMaterial = 'grass' | 'gravel' | 'soil';

export interface UrbanismGroundPatch {
  readonly id: string;
  readonly material: UrbanismGroundMaterial;
  readonly rect: Rect;
  readonly height: number;
}

export interface NamedRect {
  readonly id: string;
  readonly rect: Rect;
}

/** Local access streets (procedural-fill) that structure the generated blocks. */
export const LOCAL_ROADS: readonly AxisRoadDefinition[] = [
  {
    id: 'via-local-norte-1',
    name: 'Via local Norte 1',
    axis: 'ew',
    center: -190,
    width: 5,
    sidewalkWidth: 1.2,
    kind: 'secondary',
    provenance: 'procedural-fill',
  },
  {
    id: 'via-local-norte-2',
    name: 'Via local Norte 2',
    axis: 'ew',
    center: -10,
    width: 5,
    sidewalkWidth: 1.2,
    kind: 'secondary',
    provenance: 'procedural-fill',
  },
  {
    id: 'via-local-sul-1',
    name: 'Via local Sul 1',
    axis: 'ew',
    center: 168,
    width: 5,
    sidewalkWidth: 1.2,
    kind: 'secondary',
    provenance: 'procedural-fill',
  },
  {
    id: 'via-local-nascente',
    name: 'Via local Nascente',
    axis: 'ns',
    center: 78,
    width: 5,
    sidewalkWidth: 1.2,
    kind: 'secondary',
    provenance: 'procedural-fill',
  },
  {
    id: 'via-local-poente',
    name: 'Via local Poente',
    axis: 'ns',
    center: 160,
    width: 5,
    sidewalkWidth: 1.2,
    kind: 'secondary',
    provenance: 'procedural-fill',
  },
];

export interface PrendaUrbanismInput {
  readonly halfExtent: number;
  readonly namedBuildings: readonly BuildingDefinition[];
  /** All roads (named + local). */
  readonly roads: readonly RoadDefinition[];
  /** Rectangles that must stay free: plaza, market, containers, forecourts... */
  readonly reservedRects: readonly NamedRect[];
  readonly seed?: number;
}

export interface PrendaUrbanism {
  readonly buildings: readonly BuildingDefinition[];
  readonly propertyWalls: readonly PropertyWallDefinition[];
  readonly groundPatches: readonly UrbanismGroundPatch[];
  readonly lamps: readonly LampDefinition[];
  readonly trees: readonly TreeDefinition[];
  readonly shrubs: readonly ShrubDefinition[];
  readonly benches: readonly BenchDefinition[];
  readonly planters: readonly PlanterDefinition[];
  readonly bollards: readonly BollardDefinition[];
  readonly parkingLots: readonly NamedRect[];
  /** All building footprints (named + generated), expanded by 0.4 m. */
  readonly buildingRects: readonly NamedRect[];
  /** All walled plots (generated quintais). */
  readonly plotRects: readonly NamedRect[];
  readonly patioRects: readonly NamedRect[];
  readonly reservedRects: readonly NamedRect[];
}

const WALLS: readonly PlasterKey[] = [
  'plaster-cream',
  'plaster-ochre',
  'plaster-terracotta',
  'plaster-rose',
  'plaster-blue',
  'plaster-green',
  'plaster-sand',
  'plaster-white',
  'plaster-yellow',
];
const TRIMS: readonly TrimKey[] = ['trim-white', 'trim-cream', 'trim-grey'];
const FRAMES: readonly FrameKey[] = ['frame-white', 'frame-wood', 'frame-aluminium', 'frame-green', 'frame-dark'];
const ROOFS: readonly RoofKey[] = ['roof-tile', 'roof-tile-weathered', 'roof-zinc'];
const AWNINGS: readonly FabricKey[] = ['fabric-red', 'fabric-green', 'fabric-blue', 'fabric-cream'];
const WALL_MATERIALS: readonly MaterialKey[] = ['plaster-cream', 'plaster-sand', 'plaster-white', 'concrete-light', 'concrete'];

const SIGN_PREFIXES: readonly string[] = [
  'MERCEARIA',
  'PADARIA',
  'SALÃO',
  'LOJA',
  'TABERNA',
  'CAFÉ',
  'PASTELARIA',
  'SAPATARIA',
  'BARBEARIA',
  'DROGARIA',
  'PAPELARIA',
  'TINTURARIA',
  'FRUTARIA',
  'OFICINA',
  'COSTURA',
  'CASA',
];
const SIGN_SUFFIXES: readonly string[] = [
  'DO BAIRRO',
  'DO PRENDA',
  'KILAMBA',
  'CENTRAL',
  'POPULAR',
  'ESPERANÇA',
  'DO ZÉ',
  'DA ESQUINA',
  'NOVA',
  'ALEGRE',
];
const SIGN_STYLES: readonly { readonly background: string; readonly foreground: string }[] = [
  { background: '#2f6b3a', foreground: '#fff6df' },
  { background: '#6a2e5a', foreground: '#fff6df' },
  { background: '#b53a2a', foreground: '#fff8e6' },
  { background: '#1f5b8a', foreground: '#f3f8ff' },
  { background: '#8a5a1f', foreground: '#fff6df' },
  { background: '#2c4f6b', foreground: '#fdf2d8' },
];

/** Neighbourhood shop signs that already existed in the slice are kept first. */
const SEED_SIGNS: readonly { readonly sign: string; readonly background: string; readonly foreground: string; readonly bays: number; readonly awning?: FabricKey }[] = [
  { sign: 'MERCEARIA BAIRRO', background: '#2f6b3a', foreground: '#fff6df', bays: 1, awning: 'fabric-red' },
  { sign: 'SALÃO KILAMBA', background: '#6a2e5a', foreground: '#fff6df', bays: 1, awning: 'fabric-cream' },
  { sign: 'OFICINA DO ZÉ', background: '#8a5a1f', foreground: '#fff6df', bays: 2, awning: 'fabric-blue' },
  { sign: 'FARMÁCIA POPULAR', background: '#1f5b8a', foreground: '#f3f8ff', bays: 2, awning: 'fabric-green' },
  { sign: 'LOJA ESSENCIAL', background: '#2c4f6b', foreground: '#fdf2d8', bays: 1, awning: 'fabric-red' },
  { sign: 'PEÇAS E SERVIÇOS', background: '#8a5a1f', foreground: '#fff6df', bays: 2, awning: 'fabric-cream' },
];

/** Named signs already used by hand-authored buildings (kept out of the pool). */
const RESERVED_SIGNS = new Set([
  'HOSPITAL DO PRENDA',
  'MESQUITA DO PRENDA',
  'SUPERMERCADO ARREIOU',
  'MERCEARIA PRENDA',
  'SALÃO PRENDA',
  ...SEED_SIGNS.map((entry) => entry.sign),
]);

// --- Deterministic helpers --------------------------------------------------

function makeRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(rng: () => number, items: readonly T[]): T {
  const index = Math.min(items.length - 1, Math.floor(rng() * items.length));
  return items[index];
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

/** All asphalt/sidewalk/curb rectangles of a road network, optionally expanded. */
export function roadCorridorRects(roads: readonly RoadDefinition[], halfExtent: number, margin = 0): Rect[] {
  const layout = computeRoadLayout(roads, halfExtent);
  const rects: Rect[] = [];
  for (const piece of [...layout.asphalt, ...layout.sidewalks, ...layout.curbs]) {
    rects.push(margin === 0 ? piece.rect : expandRect(piece.rect, margin));
  }
  return rects;
}

export function pointInExpandedRect(x: number, z: number, rect: Rect, margin = 0): boolean {
  return x >= rect.minX - margin && x <= rect.maxX + margin && z >= rect.minZ - margin && z <= rect.maxZ + margin;
}

export function pointInAnyRect(
  x: number,
  z: number,
  rects: readonly { readonly rect: Rect }[],
  margin = 0,
): boolean {
  for (const entry of rects) {
    if (pointInExpandedRect(x, z, entry.rect, margin)) {
      return true;
    }
  }
  return false;
}

// --- Block plans ------------------------------------------------------------

interface RowPlan {
  readonly id: string;
  /** Front facade coordinate on the facing axis (z for north/south rows). */
  readonly front: number;
  readonly facing: Facing;
  readonly pattern: readonly BuildingKind[];
  /** Depth of the walled back/front yard for houses (0 = no walled yard). */
  readonly yard: number;
  readonly maxDepth?: number;
  /** Leave every Nth slot open as a small pátio. */
  readonly openEvery?: number;
  readonly from?: number;
  readonly to?: number;
}

const HOUSE_MIX: readonly BuildingKind[] = [
  'house-single',
  'house-single',
  'house-two',
  'house-single',
  'shop',
  'house-single',
  'apartment',
  'house-single',
  'house-two',
  'house-single',
  'mixed-use',
  'house-single',
];

const APT_ROW: readonly BuildingKind[] = [
  'apartment',
  'apartment',
  'mixed-use',
  'apartment',
  'shop',
  'apartment',
  'apartment',
  'shop',
  'mixed-use',
  'apartment',
];

const ROW_PLANS: readonly RowPlan[] = [
  { id: 'a1', front: -196.5, facing: 'south', pattern: HOUSE_MIX, yard: 7, maxDepth: 12, openEvery: 7 },
  { id: 'b1', front: -183.5, facing: 'north', pattern: HOUSE_MIX, yard: 5.5, maxDepth: 12, openEvery: 8 },
  { id: 'b2', front: -129.6, facing: 'south', pattern: HOUSE_MIX, yard: 5.5, maxDepth: 12, openEvery: 8 },
  { id: 'c1', front: -110.2, facing: 'north', pattern: HOUSE_MIX, yard: 5, maxDepth: 12, openEvery: 8 },
  { id: 'c2', front: -16.4, facing: 'south', pattern: HOUSE_MIX, yard: 5, maxDepth: 10, openEvery: 8 },
  { id: 'c3', front: 64.0, facing: 'south', pattern: APT_ROW, yard: 0, maxDepth: 12, from: -33, to: 73, openEvery: 5 },
  { id: 'd1', front: -3.8, facing: 'north', pattern: HOUSE_MIX, yard: 4.5, maxDepth: 10, openEvery: 6 },
  { id: 'd2', front: 32.3, facing: 'south', pattern: HOUSE_MIX, yard: 4.5, maxDepth: 10, openEvery: 6 },
  { id: 'e1', front: 47.8, facing: 'north', pattern: HOUSE_MIX, yard: 5, maxDepth: 12, from: -74, to: 72.5, openEvery: 6 },
  { id: 'e2', front: 161.6, facing: 'south', pattern: HOUSE_MIX, yard: 5, maxDepth: 10, openEvery: 8 },
  { id: 'e3', front: 108.0, facing: 'south', pattern: APT_ROW, yard: 0, maxDepth: 12, from: 83, to: 238, openEvery: 6 },
  { id: 'f1', front: 174.4, facing: 'north', pattern: HOUSE_MIX, yard: 7, maxDepth: 12, openEvery: 9 },
  { id: 'f2', front: 236.5, facing: 'south', pattern: HOUSE_MIX, yard: 6.5, maxDepth: 10, openEvery: 9 },
];

/** Static parking courts (gravel pads; vehicles are out of scope for Stage 3). */
const PARKING_LOTS: readonly NamedRect[] = [
  { id: 'estacionamento-norte', rect: { minX: 86, maxX: 120, minZ: -90, maxZ: -79.2 } },
  { id: 'estacionamento-nascente', rect: { minX: 12, maxX: 44, minZ: 68.5, maxZ: 78.8 } },
  { id: 'estacionamento-largo', rect: { minX: 84, maxX: 116, minZ: 7.5, maxZ: 16.5 } },
  { id: 'estacionamento-sul', rect: { minX: -110, maxX: -70, minZ: 197, maxZ: 212 } },
];

const PATIO_PLANS: readonly { readonly id: string; readonly material: UrbanismGroundMaterial; readonly rect: Rect }[] = [
  { id: 'patio-norte-poente', material: 'grass', rect: { minX: -143, maxX: -47, minZ: -165, maxZ: -148 } },
  { id: 'patio-central-nascente', material: 'grass', rect: { minX: -125.5, maxX: -47, minZ: -86, maxZ: -40 } },
  { id: 'patio-central-poente', material: 'grass', rect: { minX: -143, maxX: -125.5, minZ: -59, maxZ: -40 } },
  { id: 'patio-sul-poente', material: 'grass', rect: { minX: -143, maxX: -121, minZ: 68, maxZ: 142 } },
  { id: 'patio-sul-nascente', material: 'grass', rect: { minX: 84, maxX: 154, minZ: 196, maxZ: 218 } },
  { id: 'patio-sul-centro', material: 'grass', rect: { minX: 20, maxX: 72, minZ: 196, maxZ: 218 } },
  { id: 'patio-norte-aberto-poente', material: 'grass', rect: { minX: -232, maxX: -156, minZ: -232, maxZ: -218 } },
  { id: 'patio-norte-aberto-centro', material: 'soil', rect: { minX: -144, maxX: -60, minZ: -232, maxZ: -218 } },
  { id: 'patio-norte-aberto-c', material: 'grass', rect: { minX: 20, maxX: 72, minZ: -232, maxZ: -218 } },
  { id: 'patio-norte-aberto-d', material: 'soil', rect: { minX: 84, maxX: 154, minZ: -232, maxZ: -218 } },
  { id: 'patio-norte-aberto-e', material: 'grass', rect: { minX: 166, maxX: 232, minZ: -232, maxZ: -218 } },
  { id: 'patio-linear-central', material: 'grass', rect: { minX: -33, maxX: 72, minZ: -50, maxZ: -39.5 } },
];

// --- Sign pool ---------------------------------------------------------------

class SignPool {
  private readonly used = new Set<string>(RESERVED_SIGNS);
  private shopIndex = 0;

  public next(): { readonly sign: string; readonly background: string; readonly foreground: string; readonly bays: number; readonly awning?: FabricKey } {
    const index = this.shopIndex;
    this.shopIndex += 1;
    if (index < SEED_SIGNS.length) {
      return SEED_SIGNS[index];
    }
    const total = SIGN_PREFIXES.length * SIGN_SUFFIXES.length;
    for (let step = 0; step < total; step += 1) {
      const combo = (index * 37 + step * 13 + 11) % total;
      const prefix = SIGN_PREFIXES[combo % SIGN_PREFIXES.length];
      const suffix = SIGN_SUFFIXES[Math.floor(combo / SIGN_PREFIXES.length) % SIGN_SUFFIXES.length];
      const sign = `${prefix} ${suffix}`;
      if (this.used.has(sign)) continue;
      this.used.add(sign);
      const style = SIGN_STYLES[(index + combo) % SIGN_STYLES.length];
      return {
        sign,
        background: style.background,
        foreground: style.foreground,
        bays: 1 + (index % 3),
        awning: index % 4 === 0 ? undefined : AWNINGS[index % AWNINGS.length],
      };
    }
    const fallback = `ESPAÇO PRENDA ${String(index).padStart(2, '0')}`;
    this.used.add(fallback);
    return { sign: fallback, background: '#2c4f6b', foreground: '#fdf2d8', bays: 2, awning: AWNINGS[index % AWNINGS.length] };
  }
}

// --- Building factory ---------------------------------------------------------

type Storefront = NonNullable<BuildingDefinition['storefront']>;

function makeDefinition(
  kind: BuildingKind,
  facing: Facing,
  center: Point2,
  width: number,
  depth: number,
  rng: () => number,
  id: string,
  name: string,
  storefront: Storefront | undefined,
): BuildingDefinition {
  const wall = pick(rng, WALLS);
  const trim = pick(rng, TRIMS);
  const frame = pick(rng, FRAMES);
  const roof = pick(rng, ROOFS);
  const base = { id, name, kind, facing, center, width, depth, wall, trim, frame, roof, provenance: 'procedural-fill' as const };

  if (kind === 'house-single') {
    const roofType = pick(rng, ['gable', 'hip', 'flat', 'gable', 'hip'] as const);
    const columns = rng() < 0.6 ? 2 : 3;
    return {
      ...base,
      floors: 1,
      floorHeight: 3.1,
      wallHeight: 3.5,
      roofType,
      ...(roofType === 'flat' ? {} : { roofRise: round1(0.95 + rng() * 0.4) }),
      windows: {
        columns,
        sideColumns: 1,
        grilles: rng() < 0.65,
        shutters: rng() < 0.45,
      },
      porch: rng() < 0.6,
      ...(rng() < 0.3 ? { waterTank: true } : {}),
    };
  }

  if (kind === 'house-two') {
    const floorHeight = rng() < 0.5 ? 3.0 : 3.1;
    const roofType = pick(rng, ['gable', 'hip', 'gable', 'flat', 'hip'] as const);
    const floors = 2;
    return {
      ...base,
      floors,
      floorHeight,
      wallHeight: round1(0.4 + floors * floorHeight),
      roofType,
      ...(roofType === 'flat' ? {} : { roofRise: round1(1.1 + rng() * 0.35) }),
      windows: {
        columns: rng() < 0.7 ? 2 : 3,
        sideColumns: 1,
        grilles: rng() < 0.6,
        shutters: rng() < 0.4,
        ...(rng() < 0.55 ? { balconies: [1] } : {}),
      },
      porch: rng() < 0.4,
      ...(rng() < 0.35 ? { waterTank: true } : {}),
    };
  }

  if (kind === 'shop') {
    const roofType = pick(rng, ['flat', 'flat', 'hip', 'gable'] as const);
    return {
      ...base,
      floors: 1,
      floorHeight: 3.4,
      wallHeight: 3.8,
      roofType,
      ...(roofType === 'flat' ? {} : { roofRise: 1.0 }),
      windows: {
        columns: rng() < 0.6 ? 2 : 3,
        sideColumns: 1,
        grilles: rng() < 0.5,
        shutters: rng() < 0.3,
      },
      storefront: storefront ?? SEED_SIGNS[0],
    };
  }

  if (kind === 'mixed-use') {
    const floors = rng() < 0.55 ? 2 : 3;
    const floorHeight = 3.2;
    const roofType = pick(rng, ['flat', 'hip', 'gable', 'flat'] as const);
    const columns = Math.max(4, Math.min(6, Math.round(width / 3.2)));
    return {
      ...base,
      floors,
      floorHeight,
      wallHeight: round1(0.4 + floors * floorHeight),
      roofType,
      ...(roofType === 'flat' ? {} : { roofRise: 1.2 }),
      windows: {
        columns,
        sideColumns: 2,
        grilles: rng() < 0.6,
        shutters: false,
        ...(rng() < 0.6 ? { balconies: [floors - 1] } : {}),
      },
      storefront: storefront ?? SEED_SIGNS[0],
      ...(rng() < 0.45 ? { waterTank: true } : {}),
    };
  }

  // apartment
  const floors = pick(rng, [2, 3, 4, 4, 5, 6] as const);
  const floorHeight = 3.0;
  const roofType = rng() < 0.65 ? 'flat' : pick(rng, ['gable', 'hip'] as const);
  const columns = Math.max(4, Math.min(7, Math.round(width / 4)));
  const sideColumns = Math.max(2, Math.min(4, Math.round(depth / 4.5)));
  const allFloors: number[] = [];
  for (let floor = 1; floor < floors; floor += 1) allFloors.push(floor);
  const balconyStyle = rng();
  const balconies = balconyStyle < 0.45
    ? allFloors
    : balconyStyle < 0.75
      ? allFloors.filter((floor) => floor % 2 === 1)
      : [floors - 1];
  return {
    ...base,
    floors,
    floorHeight,
    wallHeight: round1(0.4 + floors * floorHeight),
    roofType,
    ...(roofType === 'flat' ? {} : { roofRise: 1.3 }),
    windows: {
      columns,
      sideColumns,
      grilles: rng() < 0.7,
      shutters: false,
      balconies,
    },
    ...(rng() < 0.5 ? { waterTank: true } : {}),
    ...(rng() < 0.22 ? { rooftopRoom: true } : {}),
    ...(rng() < 0.25 ? { accent: rng() < 0.5 ? ('ceramic' as const) : ('ceramic-blue' as const) } : {}),
  };
}

function dimensionsFor(
  kind: BuildingKind,
  rng: () => number,
  maxDepth: number | undefined,
): { readonly width: number; readonly depth: number } {
  let width: number;
  let depth: number;
  switch (kind) {
    case 'apartment':
      width = pick(rng, [18, 20, 22, 24, 26] as const);
      depth = pick(rng, [11, 12, 13, 14] as const);
      break;
    case 'mixed-use':
      width = pick(rng, [14, 16, 18] as const);
      depth = pick(rng, [10, 11, 12] as const);
      break;
    case 'shop':
      width = pick(rng, [11, 12, 13, 14] as const);
      depth = pick(rng, [8, 9, 10] as const);
      break;
    case 'house-two':
      width = pick(rng, [9.5, 10, 11, 12] as const);
      depth = pick(rng, [8, 9, 10] as const);
      break;
    default:
      width = pick(rng, [9, 9.5, 10, 10.5, 11, 12] as const);
      depth = pick(rng, [8, 8.5, 9, 10] as const);
      break;
  }
  if (maxDepth !== undefined) {
    depth = Math.min(depth, maxDepth);
  }
  return { width, depth };
}

// --- Plot + wall helpers ------------------------------------------------------

interface PlotResult {
  readonly rect: Rect;
  readonly walls: PropertyWallDefinition[];
  readonly gateId: string;
}

/**
 * Walled plot around a house: front wall on the street side with a gate
 * centred on the visible door (derived from resolveBuildingExterior), solid
 * walls on the other three sides, yard extending behind the house.
 */
function buildPlot(def: BuildingDefinition, yard: number, gateMaterial: 'metal-dark' | 'metal-green', wallMaterial: MaterialKey): PlotResult {
  const fp = footprintFor(def.center, def.width, def.depth, def.facing);
  const out = facingOutward(def.facing);
  const sidePad = 1.15;
  const frontPad = 2.2;
  const frontX = out.x > 0 ? fp.maxX + frontPad : fp.minX - frontPad;
  const frontZ = out.z > 0 ? fp.maxZ + frontPad : fp.minZ - frontPad;
  const rect: Rect = {
    minX: out.x > 0 ? fp.minX - yard : out.x < 0 ? fp.minX - frontPad : fp.minX - sidePad,
    maxX: out.x > 0 ? fp.maxX + frontPad : out.x < 0 ? fp.maxX + yard : fp.maxX + sidePad,
    minZ: out.z > 0 ? fp.minZ - yard : out.z < 0 ? fp.minZ - frontPad : fp.minZ - sidePad,
    maxZ: out.z > 0 ? fp.maxZ + frontPad : out.z < 0 ? fp.maxZ + yard : fp.maxZ + sidePad,
  };
  const door = resolveBuildingExterior(def).door;
  const gateHalf = 0.8;
  const { minX, maxX, minZ, maxZ } = rect;
  const segments: { from: Point2; to: Point2 }[] = [];
  type Gate = { from: Point2; to: Point2; material: 'metal-dark' | 'metal-green'; height: number };

  let gate: Gate;
  if (def.facing === 'south') {
    // Front wall on the max-Z edge.
    const gx0 = Math.max(minX + 0.6, door.x - gateHalf);
    const gx1 = Math.min(maxX - 0.6, door.x + gateHalf);
    segments.push({ from: { x: minX, z: maxZ }, to: { x: gx0, z: maxZ } });
    segments.push({ from: { x: gx1, z: maxZ }, to: { x: maxX, z: maxZ } });
    gate = { from: { x: gx0, z: maxZ }, to: { x: gx1, z: maxZ }, material: gateMaterial, height: 1.8 };
  } else if (def.facing === 'north') {
    const gx0 = Math.max(minX + 0.6, door.x - gateHalf);
    const gx1 = Math.min(maxX - 0.6, door.x + gateHalf);
    segments.push({ from: { x: minX, z: minZ }, to: { x: gx0, z: minZ } });
    segments.push({ from: { x: gx1, z: minZ }, to: { x: maxX, z: minZ } });
    gate = { from: { x: gx0, z: minZ }, to: { x: gx1, z: minZ }, material: gateMaterial, height: 1.8 };
  } else if (def.facing === 'east') {
    const gz0 = Math.max(minZ + 0.6, door.z - gateHalf);
    const gz1 = Math.min(maxZ - 0.6, door.z + gateHalf);
    segments.push({ from: { x: maxX, z: minZ }, to: { x: maxX, z: gz0 } });
    segments.push({ from: { x: maxX, z: gz1 }, to: { x: maxX, z: maxZ } });
    gate = { from: { x: maxX, z: gz0 }, to: { x: maxX, z: gz1 }, material: gateMaterial, height: 1.8 };
  } else {
    const gz0 = Math.max(minZ + 0.6, door.z - gateHalf);
    const gz1 = Math.min(maxZ - 0.6, door.z + gateHalf);
    segments.push({ from: { x: minX, z: minZ }, to: { x: minX, z: gz0 } });
    segments.push({ from: { x: minX, z: gz1 }, to: { x: minX, z: maxZ } });
    gate = { from: { x: minX, z: gz0 }, to: { x: minX, z: gz1 }, material: gateMaterial, height: 1.8 };
  }
  // Remaining three sides (back + two sides).
  if (def.facing === 'south') {
    segments.push({ from: { x: minX, z: minZ }, to: { x: maxX, z: minZ } });
    segments.push({ from: { x: minX, z: maxZ }, to: { x: minX, z: minZ } });
    segments.push({ from: { x: maxX, z: maxZ }, to: { x: maxX, z: minZ } });
  } else if (def.facing === 'north') {
    segments.push({ from: { x: maxX, z: maxZ }, to: { x: minX, z: maxZ } });
    segments.push({ from: { x: minX, z: minZ }, to: { x: minX, z: maxZ } });
    segments.push({ from: { x: maxX, z: minZ }, to: { x: maxX, z: maxZ } });
  } else if (def.facing === 'east') {
    segments.push({ from: { x: minX, z: minZ }, to: { x: minX, z: maxZ } });
    segments.push({ from: { x: minX, z: minZ }, to: { x: maxX, z: minZ } });
    segments.push({ from: { x: minX, z: maxZ }, to: { x: maxX, z: maxZ } });
  } else {
    segments.push({ from: { x: maxX, z: minZ }, to: { x: maxX, z: maxZ } });
    segments.push({ from: { x: maxX, z: minZ }, to: { x: minX, z: minZ } });
    segments.push({ from: { x: maxX, z: maxZ }, to: { x: minX, z: maxZ } });
  }
  void frontX;
  void frontZ;
  const wall: PropertyWallDefinition = {
    id: `muro-${def.id}`,
    material: wallMaterial,
    height: 2.0,
    segments,
    gates: [gate],
  };
  return { rect, walls: [wall], gateId: `${wall.id}-gate` };
}

/** Public wrapper so named houses can reuse the same deterministic walled plot. */
export function createPlotForBuilding(
  def: BuildingDefinition,
  yard: number,
  gateMaterial: 'metal-dark' | 'metal-green',
  wallMaterial: MaterialKey,
): { readonly rect: Rect; readonly walls: readonly PropertyWallDefinition[] } {
  const { rect, walls } = buildPlot(def, yard, gateMaterial, wallMaterial);
  return { rect, walls };
}

// --- Generator -----------------------------------------------------------------

interface PlacedEntry {
  readonly footprint: Rect;
  readonly plot: Rect | null;
}

export function createPrendaUrbanism(input: PrendaUrbanismInput): PrendaUrbanism {
  const half = input.halfExtent;
  const district: Rect = { minX: -half, maxX: half, minZ: -half, maxZ: half };
  const roadFootRects = roadCorridorRects(input.roads, half, 0.3);
  const roadPlotRects = roadCorridorRects(input.roads, half, 0.05);

  const namedFootprints: NamedRect[] = input.namedBuildings.map((def) => ({
    id: def.id,
    rect: footprintFor(def.center, def.width, def.depth, def.facing),
  }));

  // Rectangles that generated buildings and plots must never enter.
  const obstacles: NamedRect[] = [
    ...input.reservedRects,
    ...PARKING_LOTS,
    ...PATIO_PLANS.map((patio) => ({ id: patio.id, rect: patio.rect })),
    ...namedFootprints.map((entry) => ({ id: `named-${entry.id}`, rect: expandRect(entry.rect, 2.0) })),
  ];

  const placed: PlacedEntry[] = [];
  const buildings: BuildingDefinition[] = [];
  const propertyWalls: PropertyWallDefinition[] = [];
  const plotRects: NamedRect[] = [];
  const groundPatches: UrbanismGroundPatch[] = [];
  const signPool = new SignPool();
  const counters: Record<string, number> = {};

  const nextNumber = (prefix: string): string => {
    counters[prefix] = (counters[prefix] ?? 0) + 1;
    return String(counters[prefix]).padStart(2, '0');
  };

  const footprintFree = (footprint: Rect): boolean => {
    if (!rectInside(footprint, expandRect(district, -0.8))) return false;
    for (const obstacle of obstacles) {
      if (rectsOverlap(footprint, obstacle.rect)) return false;
    }
    for (const road of roadFootRects) {
      if (rectsOverlap(footprint, road)) return false;
    }
    for (const entry of placed) {
      if (rectsOverlap(footprint, entry.footprint)) return false;
      if (entry.plot && rectsOverlap(footprint, entry.plot)) return false;
    }
    return true;
  };

  const plotFree = (plot: Rect): boolean => {
    if (!rectInside(plot, expandRect(district, -0.35))) return false;
    for (const obstacle of obstacles) {
      if (rectsOverlap(plot, obstacle.rect)) return false;
    }
    for (const road of roadPlotRects) {
      if (rectsOverlap(plot, road)) return false;
    }
    for (const entry of placed) {
      if (rectsOverlap(plot, entry.footprint)) return false;
      if (entry.plot && rectsOverlap(plot, entry.plot)) return false;
    }
    return true;
  };

  for (const row of ROW_PLANS) {
    let cursor = row.from ?? -237.2;
    const end = row.to ?? 237.2;
    let patternIndex = 0;
    let slotsPlaced = 0;
    let guard = 0;

    while (cursor < end && guard < 4000) {
      guard += 1;
      const kind = row.pattern[patternIndex % row.pattern.length];
      const rng = makeRng(Math.floor(buildingHash(`${row.id}:${patternIndex}:${input.seed ?? 0}`) * 0xffffffff));
      const { width, depth } = dimensionsFor(kind, rng, row.maxDepth);
      const centerX = cursor + width / 2;
      const centerZ =
        row.facing === 'south'
          ? row.front - depth / 2
          : row.front + depth / 2;
      const center: Point2 = { x: centerX, z: centerZ };
      const footprint = footprintFor(center, width, depth, row.facing);

      if (!footprintFree(footprint)) {
        cursor += 1.0;
        continue;
      }

      const storefront = kind === 'shop' || kind === 'mixed-use' ? signPool.next() : undefined;
      const prefix = kind === 'apartment' ? 'apt' : kind === 'house-single' ? 'casa' : kind === 'house-two' ? 'sobrado' : kind === 'shop' ? 'loja' : 'misto';
      const number = nextNumber(prefix);
      const id = `urb-${prefix}-${number}`;
      const name =
        kind === 'apartment'
          ? `Bloco ${number}`
          : kind === 'house-single'
            ? `Casa ${number}`
            : kind === 'house-two'
              ? `Sobrado ${number}`
              : kind === 'shop'
                ? storefront!.sign
                : `Edifício ${number} ${storefront!.sign}`;
      const def = makeDefinition(kind, row.facing, center, width, depth, rng, id, name, storefront);

      let plot: Rect | null = null;
      let plotWalls: PropertyWallDefinition[] = [];
      const isHouse = kind === 'house-single' || kind === 'house-two';
      if (isHouse && row.yard > 0) {
        const gateMaterial: 'metal-dark' | 'metal-green' = slotsPlaced % 2 === 0 ? 'metal-green' : 'metal-dark';
        const wallMaterial = WALL_MATERIALS[slotsPlaced % WALL_MATERIALS.length];
        const result = buildPlot(def, row.yard, gateMaterial, wallMaterial);
        if (!plotFree(result.rect)) {
          cursor += 1.0;
          continue;
        }
        plot = result.rect;
        plotWalls = result.walls;
      }

      // Commit the candidate.
      placed.push({ footprint, plot });
      buildings.push(def);
      if (plot) {
        propertyWalls.push(...plotWalls);
        plotRects.push({ id: `quintal-${id}`, rect: plot });
        groundPatches.push({
          id: `quintal-${id}`,
          material: slotsPlaced % 3 === 0 ? 'soil' : 'grass',
          rect: expandRect(plot, -0.35),
          height: 0.018,
        });
      }
      patternIndex += 1;
      slotsPlaced += 1;
      const gap = isHouse ? 4.0 : 3.2;
      cursor += width + gap;
      if (row.openEvery && slotsPlaced % row.openEvery === 0) {
        cursor += 7.0;
      }
    }
  }

  // Parking courts as gravel pads.
  for (const lot of PARKING_LOTS) {
    groundPatches.push({ id: lot.id, material: 'gravel', rect: lot.rect, height: 0.016 });
  }
  // Pátios.
  for (const patio of PATIO_PLANS) {
    groundPatches.push({ id: patio.id, material: patio.material, rect: patio.rect, height: 0.018 });
  }

  // --- Street lighting along the local access streets -------------------------
  const lamps: LampDefinition[] = [];
  const lampBlocked: { readonly rect: Rect }[] = [
    ...namedFootprints,
    ...placed.map((entry) => ({ rect: entry.footprint })),
    ...plotRects,
    ...PARKING_LOTS,
    ...PATIO_PLANS,
    ...input.reservedRects,
  ];
  for (const road of LOCAL_ROADS) {
    const offset = road.width / 2 + road.sidewalkWidth + 0.65;
    for (let along = -222; along <= 222; along += 46) {
      for (const side of [-1, 1] as const) {
        const x = road.axis === 'ns' ? road.center + side * offset : along + (side === 1 ? 0 : 23);
        const z = road.axis === 'ns' ? along + (side === 1 ? 0 : 23) : road.center + side * offset;
        if (Math.abs(x) > half - 3 || Math.abs(z) > half - 3) continue;
        // Not on another road's carriageway/sidewalk.
        const onOtherRoad = roadPlotRects.some((rect) => pointInExpandedRect(x, z, rect, 0.4));
        if (onOtherRoad) continue;
        if (pointInAnyRect(x, z, lampBlocked, 0.6)) continue;
        lamps.push({
          x,
          z,
          rotation: road.axis === 'ns' ? (side < 0 ? Math.PI / 2 : -Math.PI / 2) : side < 0 ? 0 : Math.PI,
          style: 'street',
        });
      }
    }
  }

  // --- Trees and shrubs in pátios and along open edges --------------------------
  const trees: TreeDefinition[] = [];
  const shrubs: ShrubDefinition[] = [];
  let treeVariant = 101;
  let treeBlocked: { readonly rect: Rect }[] = [
    ...namedFootprints.map((entry) => ({ rect: expandRect(entry.rect, 1.2) })),
    ...placed.map((entry) => ({ rect: expandRect(entry.footprint, 1.2) })),
    ...PARKING_LOTS,
    ...input.reservedRects,
  ];
  for (const patio of PATIO_PLANS) {
    const w = patio.rect.maxX - patio.rect.minX;
    const d = patio.rect.maxZ - patio.rect.minZ;
    const cols = Math.max(1, Math.floor(w / 16));
    const rows = Math.max(1, Math.floor(d / 12));
    for (let i = 0; i < cols; i += 1) {
      for (let j = 0; j < rows; j += 1) {
        if ((i + j) % 3 === 2) continue;
        const x = patio.rect.minX + ((i + 0.5) / cols) * w + (((i * 7 + j * 3) % 5) - 2) * 0.9;
        const z = patio.rect.minZ + ((j + 0.5) / rows) * d + (((i * 5 + j * 11) % 5) - 2) * 0.8;
        if (pointInAnyRect(x, z, treeBlocked, 0.6)) continue;
        if (treeBlocked.some((entry) => pointInExpandedRect(x, z, entry.rect, 0.6))) continue;
        // Keep pátio trees off the road corridors as well.
        if (roadPlotRects.some((rect) => pointInExpandedRect(x, z, rect, 2.2))) continue;
        const kind = (i + j) % 4 === 0 ? 'fruit' : (i + j) % 7 === 0 ? 'palm' : 'street';
        trees.push({ x: round2(x), z: round2(z), variant: treeVariant, kind, scale: 0.95 + ((i * 3 + j) % 3) * 0.05 });
        treeVariant += 1;
        if ((i + j) % 2 === 0) {
          shrubs.push({ x: round2(x + 1.8), z: round2(z + 1.1), scale: 0.9 });
        }
      }
    }
  }
  treeBlocked = [];

  // --- Street furniture in the linear pátio ------------------------------------
  const benches: BenchDefinition[] = [];
  const planters: PlanterDefinition[] = [];
  const bollards: BollardDefinition[] = [];
  const linear = PATIO_PLANS.find((patio) => patio.id === 'patio-linear-central');
  if (linear) {
    for (let i = 0; i < 5; i += 1) {
      const x = linear.rect.minX + 12 + i * 19;
      const zMid = (linear.rect.minZ + linear.rect.maxZ) / 2;
      benches.push({ x, z: zMid + (i % 2 === 0 ? -3.0 : 3.0), rotation: i % 2 === 0 ? 0 : Math.PI });
      if (i % 2 === 0) {
        planters.push({ x: x + 6, z: zMid, width: 2.2, depth: 1.0 });
      }
    }
    for (let i = 0; i < 6; i += 1) {
      bollards.push({ x: linear.rect.minX + 4 + i * 18.5, z: linear.rect.maxZ - 0.8 });
    }
  }
  // A few benches/planters along the hospital forecourt edge (clear of row b2 plots).
  benches.push({ x: 102, z: -147.4, rotation: Math.PI });
  benches.push({ x: 138, z: -147.4, rotation: Math.PI });
  planters.push({ x: 110, z: -147.7, width: 2.2, depth: 0.8 });
  planters.push({ x: 130, z: -147.7, width: 2.2, depth: 0.8 });
  bollards.push({ x: 92, z: -147.1 }, { x: 148, z: -147.1 });

  const buildingRects: NamedRect[] = [
    ...namedFootprints.map((entry) => ({ id: entry.id, rect: expandRect(entry.rect, 0.4) })),
    ...buildings.map((def) => ({
      id: def.id,
      rect: expandRect(footprintFor(def.center, def.width, def.depth, def.facing), 0.4),
    })),
  ];

  return {
    buildings,
    propertyWalls,
    groundPatches,
    lamps,
    trees,
    shrubs,
    benches,
    planters,
    bollards,
    parkingLots: PARKING_LOTS,
    buildingRects,
    plotRects,
    patioRects: PATIO_PLANS.map((patio) => ({ id: patio.id, rect: patio.rect })),
    reservedRects: input.reservedRects,
  };
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}
