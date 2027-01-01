import type { BuildingDefinition } from '../../environment/buildings/BuildingDefinitions';
import type {
  BenchDefinition,
  BollardDefinition,
  CableSpanDefinition,
  ContainerDefinition,
  KioskDefinition,
  LampDefinition,
  ManholeDefinition,
  MarketStallDefinition,
  PlanterDefinition,
  PlazaDefinition,
  PropertyWallDefinition,
  ShrubDefinition,
  TreeDefinition,
  UtilityPoleDefinition,
} from '../../environment/props/PropSystem';
import type { RoadDefinition } from '../../environment/roads/RoadLayout';

/**
 * BAIRRO NOVA ESPERANÇA — first urban block of ANGOLA LIFE.
 * All values are metres in the district frame: X east(+) / west(-),
 * Z south(+) / north(-), Y up. See docs/STAGE_3_WORLD_DESIGN.md.
 */
export const NEIGHBORHOOD = {
  id: 'bairro-nova-esperanca',
  name: 'Bairro Nova Esperança',
  city: 'Luanda',
  country: 'Angola',
  sizeMeters: 120,
  description:
    'Bairro misto fictício inspirado na diversidade urbana de Luanda: habitação a norte e nas zonas de quintal, comércio de proximidade a sul, via principal a oeste e um largo público no centro.',
} as const;

export const PLAYER_START = { x: -24, z: 12, facingYaw: Math.PI } as const;

/**
 * Road corridors. Asphalt and sidewalk rectangles are derived from these
 * definitions by `computeRoadLayout`, so they can never drift apart.
 */
export const ROADS: readonly RoadDefinition[] = [
  {
    id: 'avenida-principal',
    name: 'Avenida Principal',
    axis: 'ns',
    center: -24,
    width: 12,
    sidewalkWidth: 2.5,
    kind: 'main',
  },
  {
    id: 'rua-dos-muceques',
    name: 'Rua dos Muceques',
    axis: 'ns',
    center: 22,
    width: 8,
    sidewalkWidth: 2.2,
    kind: 'secondary',
  },
  {
    id: 'rua-da-esperanca',
    name: 'Rua da Esperança',
    axis: 'ew',
    center: -8,
    width: 8,
    sidewalkWidth: 2.2,
    kind: 'secondary',
  },
  {
    id: 'rua-do-comercio',
    name: 'Rua do Comércio',
    axis: 'ew',
    center: 30,
    width: 8,
    sidewalkWidth: 2.2,
    kind: 'secondary',
  },
];

export const BUILDINGS: readonly BuildingDefinition[] = [
  {
    id: 'mercearia-kiaxi',
    name: 'Edifício Kiaxi (Mercearia Kiaxi)',
    kind: 'mixed-use',
    facing: 'east',
    center: { x: -38, z: -31 },
    width: 12,
    depth: 11,
    floors: 4,
    floorHeight: 3.05,
    wallHeight: 12.55,
    wall: 'plaster-ochre',
    trim: 'trim-cream',
    frame: 'frame-white',
    roof: 'roof-tile-weathered',
    roofType: 'flat',
    windows: { columns: 4, sideColumns: 3, grilles: true, balconies: [1, 3] },
    storefront: {
      sign: 'MERCEARIA KIAXI',
      background: '#a52c1c',
      foreground: '#fff3d6',
      bays: 2,
      awning: 'fabric-cream',
    },
    accent: 'ceramic',
    waterTank: true,
    rooftopRoom: true,
  },
  {
    id: 'casa-dona-luzia',
    name: 'Casa da Dona Luzia',
    kind: 'house-single',
    facing: 'south',
    center: { x: -49.8, z: -22.5 },
    width: 12,
    depth: 10,
    floors: 1,
    floorHeight: 3.1,
    wallHeight: 3.45,
    wall: 'plaster-cream',
    plinth: 'concrete',
    trim: 'trim-white',
    frame: 'frame-wood',
    roof: 'roof-tile',
    roofType: 'hip',
    roofRise: 1.8,
    windows: { columns: 3, sideColumns: 2, shutters: true },
    porch: true,
  },
  {
    id: 'casa-muceques',
    name: 'Casa dos Muceques',
    kind: 'house-two',
    facing: 'south',
    center: { x: -2, z: -27 },
    width: 12,
    depth: 10,
    floors: 2,
    floorHeight: 3,
    wallHeight: 6.35,
    wall: 'plaster-rose',
    plinth: 'concrete',
    trim: 'trim-white',
    frame: 'frame-white',
    roof: 'roof-tile-weathered',
    roofType: 'gable',
    roofRise: 1.55,
    windows: { columns: 3, sideColumns: 2, shutters: true, grilles: true, balconies: [1] },
  },
  {
    id: 'residencial-nova-esperanca',
    name: 'Edifício Nova Esperança',
    kind: 'apartment',
    facing: 'east',
    center: { x: 9.9, z: -43 },
    width: 15,
    depth: 11,
    floors: 5,
    floorHeight: 3,
    wallHeight: 15.35,
    wall: 'plaster-terracotta',
    plinth: 'concrete',
    trim: 'trim-cream',
    frame: 'frame-white',
    roof: 'roof-tile-weathered',
    roofType: 'flat',
    windows: { columns: 4, sideColumns: 3, balconies: [1, 2, 3, 4] },
    waterTank: true,
    rooftopRoom: true,
  },
  {
    id: 'residencial-kaxito',
    name: 'Residencial Kaxito',
    kind: 'apartment',
    facing: 'west',
    center: { x: 33.9, z: -47 },
    width: 14,
    depth: 11,
    floors: 3,
    floorHeight: 3.05,
    wallHeight: 9.5,
    wall: 'plaster-sand',
    plinth: 'concrete',
    trim: 'trim-white',
    frame: 'frame-green',
    roof: 'roof-tile-weathered',
    roofType: 'flat',
    windows: { columns: 4, sideColumns: 3, shutters: true, balconies: [1, 2] },
    waterTank: true,
  },
  {
    id: 'casa-esperanca',
    name: 'Casa Esperança',
    kind: 'house-single',
    facing: 'west',
    center: { x: 36.3, z: -27.5 },
    width: 10,
    depth: 9.6,
    floors: 1,
    floorHeight: 3.15,
    wallHeight: 3.5,
    wall: 'plaster-green',
    plinth: 'concrete',
    trim: 'trim-cream',
    frame: 'frame-wood',
    roof: 'roof-zinc',
    roofType: 'gable',
    roofRise: 1.35,
    windows: { columns: 3, sideColumns: 2, shutters: true, grilles: true },
    porch: true,
  },
  {
    id: 'padaria-muxima',
    name: 'Edifício Muxima (Padaria Muxima)',
    kind: 'mixed-use',
    facing: 'east',
    center: { x: -38, z: 8 },
    width: 12,
    depth: 11,
    floors: 3,
    floorHeight: 3.1,
    wallHeight: 9.65,
    wall: 'plaster-blue',
    trim: 'trim-white',
    frame: 'frame-white',
    roof: 'roof-tile',
    roofType: 'flat',
    windows: { columns: 4, sideColumns: 3, balconies: [1, 2] },
    storefront: {
      sign: 'PADARIA MUXIMA',
      background: '#1c5873',
      foreground: '#fff6df',
      bays: 2,
      awning: 'fabric-red',
    },
    accent: 'ceramic-blue',
    waterTank: true,
  },
  {
    id: 'farmacia-kissama',
    name: 'Farmácia Kissama',
    kind: 'shop',
    facing: 'south',
    center: { x: -49, z: 19.15 },
    width: 11,
    depth: 8.5,
    floors: 1,
    floorHeight: 3.7,
    wallHeight: 4.05,
    wall: 'plaster-white',
    plinth: 'concrete',
    trim: 'trim-grey',
    frame: 'frame-aluminium',
    roof: 'roof-tile',
    roofType: 'flat',
    windows: { columns: 2, sideColumns: 1, grilles: true },
    storefront: {
      sign: 'FARMÁCIA KISSAMA',
      background: '#1c6a4b',
      foreground: '#f7f2df',
      bays: 2,
      awning: 'fabric-green',
    },
    waterTank: true,
  },
  {
    id: 'salao-nzinga',
    name: 'Salão Nzinga',
    kind: 'shop',
    facing: 'west',
    center: { x: 32.6, z: 5 },
    width: 10,
    depth: 8,
    floors: 1,
    floorHeight: 3.7,
    wallHeight: 4.05,
    wall: 'plaster-rose',
    plinth: 'concrete',
    trim: 'trim-white',
    frame: 'frame-aluminium',
    roof: 'roof-tile',
    roofType: 'flat',
    windows: { columns: 2, sideColumns: 1 },
    storefront: {
      sign: 'SALÃO NZINGA',
      background: '#5a2b43',
      foreground: '#fde8c4',
      bays: 1,
      awning: 'fabric-cream',
    },
  },
  {
    id: 'oficina-kubanza',
    name: 'Oficina Kubanza',
    kind: 'shop',
    facing: 'north',
    center: { x: 47.5, z: 42.4 },
    width: 12,
    depth: 9,
    floors: 1,
    floorHeight: 3.9,
    wallHeight: 4.25,
    wall: 'concrete-light',
    plinth: 'concrete',
    trim: 'trim-grey',
    frame: 'frame-dark',
    roof: 'roof-zinc',
    roofType: 'flat',
    windows: { columns: 3, sideColumns: 2 },
    storefront: {
      sign: 'OFICINA KUBANZA',
      background: '#2c333c',
      foreground: '#f2c14e',
      bays: 2,
    },
    waterTank: true,
  },
  {
    id: 'cafe-semba',
    name: 'Edifício Semba (Café Semba)',
    kind: 'mixed-use',
    facing: 'east',
    center: { x: -37.5, z: 48 },
    width: 11,
    depth: 10,
    floors: 3,
    floorHeight: 3,
    wallHeight: 9.35,
    wall: 'plaster-yellow',
    trim: 'trim-white',
    frame: 'frame-green',
    roof: 'roof-tile',
    roofType: 'flat',
    windows: { columns: 3, sideColumns: 3, shutters: true, balconies: [1, 2] },
    storefront: {
      sign: 'CAFÉ SEMBA',
      background: '#7d1f1d',
      foreground: '#ffe8b8',
      bays: 2,
      awning: 'fabric-red',
    },
    accent: 'ceramic',
    waterTank: true,
  },
] as const;

/** Front property walls + closed metal gates (interiors/yards open in a later stage). */
export const PROPERTY_WALLS: readonly PropertyWallDefinition[] = [
  {
    id: 'muro-casa-dona-luzia',
    material: 'plaster-cream',
    height: 1.85,
    segments: [
      { from: { x: -56.2, z: -14.8 }, to: { x: -50.3, z: -14.8 } },
      { from: { x: -48.1, z: -14.8 }, to: { x: -42.0, z: -14.8 } },
      { from: { x: -56.2, z: -14.8 }, to: { x: -56.2, z: -24.5 } },
      { from: { x: -42.0, z: -14.8 }, to: { x: -42.0, z: -24.5 } },
    ],
    gates: [{ from: { x: -50.3, z: -14.8 }, to: { x: -48.1, z: -14.8 }, material: 'metal-dark', height: 1.85 }],
  },
  {
    id: 'muro-casa-muceques',
    material: 'plaster-sand',
    height: 1.9,
    segments: [
      { from: { x: -10.2, z: -14.9 }, to: { x: -1.4, z: -14.9 } },
      { from: { x: 1.4, z: -14.9 }, to: { x: 6.2, z: -14.9 } },
      { from: { x: -10.2, z: -14.9 }, to: { x: -10.2, z: -33.5 } },
      { from: { x: 6.2, z: -14.9 }, to: { x: 6.2, z: -33.5 } },
      { from: { x: -10.2, z: -33.5 }, to: { x: 6.2, z: -33.5 } },
    ],
    gates: [{ from: { x: -1.4, z: -14.9 }, to: { x: 1.4, z: -14.9 }, material: 'metal-dark', height: 1.9 }],
  },
  {
    id: 'muro-casa-esperanca',
    material: 'plaster-sand',
    height: 1.8,
    segments: [
      { from: { x: 28.8, z: -35.5 }, to: { x: 28.8, z: -29.0 } },
      { from: { x: 28.8, z: -26.5 }, to: { x: 28.8, z: -19.5 } },
      { from: { x: 28.8, z: -35.5 }, to: { x: 43.5, z: -35.5 } },
      { from: { x: 28.8, z: -19.5 }, to: { x: 43.5, z: -19.5 } },
      { from: { x: 43.5, z: -35.5 }, to: { x: 43.5, z: -19.5 } },
    ],
    gates: [{ from: { x: 28.8, z: -29.0 }, to: { x: 28.8, z: -26.5 }, material: 'metal-green', height: 1.8 }],
  },
];

export const KIOSK: KioskDefinition = {
  x: 11.2,
  z: 17.8,
  rotation: -Math.PI / 2,
  width: 3.2,
  depth: 2.4,
  sign: 'QUIOSQUE DA PRAÇA',
  background: '#1f5d52',
};

export const PLAZA = {
  name: 'Largo da Esperança',
  bounds: { minX: -15.5, maxX: 15.8, minZ: -1.8, maxZ: 23.8 },
  fountain: { x: 0, z: 10.5, radius: 2.45 },
} as const;

export const BENCHES: readonly BenchDefinition[] = [
  { x: -4.9, z: 10.5, rotation: Math.PI / 2 },
  { x: 4.9, z: 10.5, rotation: -Math.PI / 2 },
  { x: 0, z: 5.6, rotation: 0 },
  { x: 0, z: 15.4, rotation: Math.PI },
];

export const PLANTERS: readonly PlanterDefinition[] = [
  { x: -6.6, z: 3.0, width: 2.4, depth: 1.1 },
  { x: 6.2, z: 3.0, width: 2.4, depth: 1.1 },
  { x: -6.4, z: 15.6, width: 2.2, depth: 1.1 },
];

export const BOLLARDS: readonly BollardDefinition[] = [
  { x: -14.2, z: 0.0 },
  { x: 14.5, z: 0.0 },
  { x: -14.2, z: 22.0 },
  { x: 14.5, z: 22.0 },
  { x: -2.8, z: 0.3 },
  { x: 2.8, z: 0.3 },
];

export const MARKET_STALLS: readonly MarketStallDefinition[] = [
  {
    id: 'banca-dona-marta',
    sign: 'BANCA DA DONA MARTA',
    background: '#b53a2a',
    x: -7.0,
    z: 45.5,
    rotation: Math.PI,
    width: 3.4,
    depth: 2.4,
    awning: 'fabric-red',
    produce: 'fruit',
  },
  {
    id: 'banca-legumes',
    sign: 'LEGUMES DA TERRA',
    background: '#2c6b3f',
    x: 1.5,
    z: 47.6,
    rotation: Math.PI,
    width: 3.4,
    depth: 2.4,
    awning: 'fabric-green',
    produce: 'vegetables',
  },
  {
    id: 'banca-sr-antonio',
    sign: 'BANCA DO SR. ANTÓNIO',
    background: '#1f4f78',
    x: 9.2,
    z: 45.2,
    rotation: Math.PI,
    width: 3.4,
    depth: 2.4,
    awning: 'fabric-blue',
    produce: 'mixed',
  },
];

export const LAMPS: readonly LampDefinition[] = [
  { x: -31.2, z: -52, rotation: Math.PI / 2, style: 'street' },
  { x: -31.2, z: -32, rotation: Math.PI / 2, style: 'street' },
  { x: -31.2, z: 6, rotation: Math.PI / 2, style: 'street' },
  { x: -31.2, z: 18, rotation: Math.PI / 2, style: 'street' },
  { x: -31.2, z: 48, rotation: Math.PI / 2, style: 'street' },
  { x: -16.8, z: -46, rotation: -Math.PI / 2, style: 'street' },
  { x: -16.8, z: -26, rotation: -Math.PI / 2, style: 'street' },
  { x: -16.8, z: 4, rotation: -Math.PI / 2, style: 'street' },
  { x: -16.8, z: 20, rotation: -Math.PI / 2, style: 'street' },
  { x: -16.8, z: 52, rotation: -Math.PI / 2, style: 'street' },
  { x: 16.9, z: -48, rotation: Math.PI / 2, style: 'street' },
  { x: 16.9, z: -24, rotation: Math.PI / 2, style: 'street' },
  { x: 16.9, z: 8, rotation: Math.PI / 2, style: 'street' },
  { x: 16.9, z: 44, rotation: Math.PI / 2, style: 'street' },
  { x: -46, z: -13.2, rotation: 0, style: 'street' },
  { x: -2, z: -13.2, rotation: 0, style: 'street' },
  { x: 44, z: -13.2, rotation: 0, style: 'street' },
  { x: -40, z: -2.8, rotation: Math.PI, style: 'street' },
  { x: 8, z: -2.8, rotation: Math.PI, style: 'street' },
  { x: 52, z: -2.8, rotation: Math.PI, style: 'street' },
  { x: -48, z: 24.8, rotation: 0, style: 'street' },
  { x: -8, z: 24.8, rotation: 0, style: 'street' },
  { x: 38, z: 24.8, rotation: 0, style: 'street' },
  { x: -46, z: 35.2, rotation: Math.PI, style: 'street' },
  { x: 6, z: 35.2, rotation: Math.PI, style: 'street' },
  { x: 46, z: 35.2, rotation: Math.PI, style: 'street' },
  // Largo da Esperança: shorter decorative lanterns around the fountain.
  { x: -3.2, z: 3.2, rotation: Math.PI * 0.75, style: 'plaza' },
  { x: 3.2, z: 3.2, rotation: -Math.PI * 0.75, style: 'plaza' },
  { x: -3.2, z: 17.8, rotation: Math.PI * 0.25, style: 'plaza' },
  { x: 3.2, z: 17.8, rotation: -Math.PI * 0.25, style: 'plaza' },
];

export const UTILITY_POLES: readonly UtilityPoleDefinition[] = [
  { x: 27.25, z: -56 },
  { x: 27.25, z: -38 },
  { x: 27.25, z: -24 },
  { x: 27.25, z: 4 },
  { x: 27.25, z: 20 },
  { x: 27.25, z: 40 },
  { x: 27.25, z: 56 },
];

export const CABLE_SPANS: readonly CableSpanDefinition[] = UTILITY_POLES.slice(0, -1).map(
  (pole, index) => ({
    from: { x: pole.x, z: pole.z },
    to: { x: UTILITY_POLES[index + 1].x, z: UTILITY_POLES[index + 1].z },
    height: 6.15,
    sag: 0.55,
  }),
);

export const CONTAINERS: readonly ContainerDefinition[] = [
  { x: -46.5, z: -38.8, rotation: 0.15, material: 'container-green' },
  { x: 12.8, z: 52.0, rotation: Math.PI / 2, material: 'container-blue' },
  { x: 34.5, z: 48.5, rotation: Math.PI / 2, material: 'container-rust' },
];

export const MANHOLES: readonly ManholeDefinition[] = [
  { x: -24, z: 4 },
  { x: -24, z: 40 },
  { x: -7, z: -8 },
  { x: 22, z: 15 },
  { x: 45, z: -8 },
  { x: -45, z: -8 },
  { x: 40, z: 30 },
  { x: -20, z: 30 },
];

export const TREES: readonly TreeDefinition[] = [
  // Largo da Esperança
  { x: -11.0, z: 4.2, variant: 1, kind: 'street' },
  { x: 10.8, z: 4.2, variant: 2, kind: 'street' },
  { x: -11.0, z: 20.3, variant: 3, kind: 'fruit' },
  { x: -5.2, z: 21.2, variant: 4, kind: 'fruit' },
  { x: 6.0, z: 21.3, variant: 5, kind: 'fruit' },
  { x: -13.2, z: 14.8, variant: 6, kind: 'palm', scale: 1.05 },
  { x: 13.6, z: 9.2, variant: 7, kind: 'palm', scale: 0.95 },
  // Mercado (bloco sul-central)
  { x: 12.8, z: 56.2, variant: 8, kind: 'street', scale: 1.1 },
  { x: -11.8, z: 56.2, variant: 9, kind: 'street' },
  { x: 13.4, z: 41.0, variant: 10, kind: 'fruit' },
  // Sudoeste, atrás do Café Semba
  { x: -54.5, z: 42.5, variant: 11, kind: 'fruit' },
  { x: -56.8, z: 49.5, variant: 12, kind: 'street', scale: 1.12 },
  { x: -46.0, z: 57.0, variant: 13, kind: 'street' },
  { x: -51.0, z: 39.0, variant: 14, kind: 'fruit' },
  // Noroeste
  { x: -48.5, z: -31.5, variant: 15, kind: 'fruit' },
  { x: -57.0, z: -35.0, variant: 16, kind: 'street', scale: 1.1 },
  { x: -46.5, z: -39.5, variant: 17, kind: 'street' },
  { x: -56.5, z: -53.0, variant: 18, kind: 'fruit' },
  { x: -38.0, z: -42.0, variant: 19, kind: 'street' },
  { x: -52.0, z: -56.0, variant: 20, kind: 'street', scale: 1.15 },
  // Norte-central
  { x: -12.8, z: -52.0, variant: 21, kind: 'street' },
  { x: -12.8, z: -34.0, variant: 22, kind: 'fruit' },
  { x: 11.2, z: -33.3, variant: 23, kind: 'fruit' },
  { x: 11.8, z: -20.5, variant: 24, kind: 'street', scale: 0.9 },
  // Nordeste
  { x: 47.0, z: -29.5, variant: 25, kind: 'fruit' },
  { x: 49.0, z: -23.0, variant: 26, kind: 'fruit' },
  { x: 54.0, z: -45.5, variant: 27, kind: 'street' },
  { x: 57.5, z: -26.5, variant: 28, kind: 'street', scale: 1.1 },
  { x: 56.5, z: -55.0, variant: 29, kind: 'fruit' },
  { x: 45.0, z: -55.5, variant: 30, kind: 'street' },
  // Este-central
  { x: 41.0, z: 4.5, variant: 31, kind: 'fruit' },
  { x: 48.0, z: 12.0, variant: 32, kind: 'street' },
  { x: 56.0, z: 4.0, variant: 33, kind: 'street', scale: 1.08 },
  { x: 57.0, z: 19.0, variant: 34, kind: 'fruit' },
  // Sudeste, quintal da Oficina Kubanza
  { x: 46.2, z: 54.4, variant: 35, kind: 'fruit' },
  { x: 52.8, z: 51.8, variant: 36, kind: 'street', scale: 1.05 },
  { x: 38.4, z: 55.0, variant: 37, kind: 'fruit', scale: 0.95 },
];

export const SHRUBS: readonly ShrubDefinition[] = [
  { x: -53.5, z: -19.0 },
  { x: -45.5, z: -19.4 },
  { x: -3.5, z: -19.2, scale: 1.1 },
  { x: 0.8, z: -19.2 },
  { x: -34.0, z: -19.6 },
  { x: 11.6, z: -31.0 },
  { x: 10.8, z: -29.8, scale: 0.8 },
  { x: 38.6, z: -21.2 },
  { x: 37.4, z: -33.4 },
  { x: 44.5, z: -21.0 },
  { x: 42.5, z: 9.0 },
  { x: 54.0, z: 9.5, scale: 1.15 },
  { x: -44.5, z: 57.5 },
  { x: -52.0, z: 53.5 },
  { x: -55.5, z: 55.0 },
  { x: 14.6, z: 42.5, scale: 0.8 },
  { x: -14.2, z: 55.5, scale: 0.9 },
  { x: 41.2, z: 48.2, scale: 0.9 },
  { x: 55.6, z: 46.2, scale: 1.05 },
];

/** Complete Stage 3 world definition consumed by WorldBuilder. */
export interface WorldData {
  readonly neighborhood: typeof NEIGHBORHOOD;
  readonly playerStart: typeof PLAYER_START;
  readonly roads: readonly RoadDefinition[];
  readonly buildings: readonly BuildingDefinition[];
  readonly propertyWalls: readonly PropertyWallDefinition[];
  readonly kiosk: KioskDefinition;
  readonly plaza: PlazaDefinition;
  readonly benches: readonly BenchDefinition[];
  readonly planters: readonly PlanterDefinition[];
  readonly bollards: readonly BollardDefinition[];
  readonly marketStalls: readonly MarketStallDefinition[];
  readonly lamps: readonly LampDefinition[];
  readonly utilityPoles: readonly UtilityPoleDefinition[];
  readonly cableSpans: readonly CableSpanDefinition[];
  readonly containers: readonly ContainerDefinition[];
  readonly manholes: readonly ManholeDefinition[];
  readonly trees: readonly TreeDefinition[];
  readonly shrubs: readonly ShrubDefinition[];
}

export const WORLD_DATA: WorldData = {
  neighborhood: NEIGHBORHOOD,
  playerStart: PLAYER_START,
  roads: ROADS,
  buildings: BUILDINGS,
  propertyWalls: PROPERTY_WALLS,
  kiosk: KIOSK,
  plaza: PLAZA,
  benches: BENCHES,
  planters: PLANTERS,
  bollards: BOLLARDS,
  marketStalls: MARKET_STALLS,
  lamps: LAMPS,
  utilityPoles: UTILITY_POLES,
  cableSpans: CABLE_SPANS,
  containers: CONTAINERS,
  manholes: MANHOLES,
  trees: TREES,
  shrubs: SHRUBS,
};
