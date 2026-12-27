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
import { findBuilding, resolveBuildingExterior } from '../../environment/buildings/BuildingEntrance';
import { footprintFor, type Rect } from '../../world/WorldCoordinates';
import { createPlotForBuilding, createPrendaUrbanism, LOCAL_ROADS } from './prendaUrbanism';

export type RefStatus = 'confirmed' | 'approximate' | 'pending';

export interface CatalogEntry {
  readonly id: string;
  readonly name: string;
  readonly kind: string;
  readonly status: RefStatus;
  readonly source?: string;
  readonly notes?: string;
}

export interface GroundPatchDefinition {
  readonly id: string;
  readonly material: 'grass' | 'gravel' | 'soil';
  readonly rect: Rect;
  readonly height: number;
}

/**
 * PRENDA — first real-world district slice for ANGOLA LIFE.
 * 1 unit = 1 metre. +X east, -X west, +Z south, -Z north, +Y up.
 *
 * This is a FIRST SLICE (480 x 480 m) centered on the Hospital do Prenda /
 * Lotes 1-6 cluster (OSM-confirmed area). Positions are APPROXIMATE local
 * projections from public OSM coordinates; they require field/map validation.
 * Elements without confirmed position are kept in the catalog (not fabricated).
 */
export const NEIGHBORHOOD = {
  id: 'prenda',
  name: 'Prenda',
  city: 'Luanda',
  country: 'Angola',
  sizeMeters: 480,
  centerGeo: { lat: -8.8342, lon: 13.2228 },
  description:
    'Primeira fatia jogável do Prenda (Luanda), ancorada no cluster confirmado Hospital do Prenda / Lotes 1–6. Layout viário aproximado; validação geográfica pendente.',
} as const;

export const PLAYER_START = { x: -40, z: 60, facingYaw: Math.PI } as const;

// --- Catalog (all references requested; no fake coordinates) ---
export const LOT_CATALOG: readonly CatalogEntry[] = [
  { id: 'lote-01', name: 'Lote 1', kind: 'lote', status: 'approximate', source: 'OSM/OpenAlfa', notes: 'Edifício nomeado perto da Rua dos Sertanejos / Rua Eng. Francisco Sande Lemos. Posição aproximada.' },
  { id: 'lote-02', name: 'Lote 2', kind: 'lote', status: 'approximate', source: 'OSM/OpenAlfa', notes: 'Posição aproximada no cluster dos lotes.' },
  { id: 'lote-03', name: 'Lote 3', kind: 'lote', status: 'approximate', source: 'OSM/OpenAlfa', notes: 'Posição aproximada no cluster dos lotes.' },
  { id: 'lote-04', name: 'Lote 4', kind: 'lote', status: 'approximate', source: 'OSM/OpenAlfa + responsável', notes: 'Referência prioritária indicada pelo responsável. Posição aproximada.' },
  { id: 'lote-05', name: 'Lote 5', kind: 'lote', status: 'approximate', source: 'OSM/OpenAlfa', notes: 'Posição aproximada.' },
  { id: 'lote-06', name: 'Lote 6', kind: 'lote', status: 'approximate', source: 'OSM/Mapcarta (-8.83455,13.22186)', notes: 'Posição aproximada por projeção local.' },
  { id: 'lote-07', name: 'Lote 7', kind: 'lote', status: 'pending', source: 'responsável', notes: 'Posição não confirmada.' },
  { id: 'lote-08', name: 'Lote 8', kind: 'lote', status: 'pending', source: 'responsável / O País 2016', notes: 'Existência confirmada em notícia; posição não confirmada.' },
  { id: 'lote-09', name: 'Lote 9', kind: 'lote', status: 'pending', source: 'responsável', notes: 'Posição não confirmada.' },
  { id: 'lote-10', name: 'Lote 10', kind: 'lote', status: 'pending', source: 'responsável', notes: 'Posição não confirmada.' },
  { id: 'lote-11', name: 'Lote 11 (Prédio dos Cooperantes)', kind: 'lote', status: 'pending', source: 'O País 2016', notes: 'Existência confirmada em notícia; posição não confirmada.' },
  { id: 'lote-12', name: 'Lote 12', kind: 'lote', status: 'pending', source: 'responsável', notes: 'Posição não confirmada.' },
  { id: 'lote-13', name: 'Lote 13', kind: 'lote', status: 'pending', source: 'responsável', notes: 'Posição não confirmada.' },
  { id: 'lote-14', name: 'Lote 14', kind: 'lote', status: 'pending', source: 'responsável', notes: 'Posição não confirmada.' },
  { id: 'lote-15', name: 'Lote 15', kind: 'lote', status: 'pending', source: 'responsável', notes: 'Posição não confirmada.' },
  { id: 'lote-16', name: 'Lote 16', kind: 'lote', status: 'pending', source: 'responsável', notes: 'Posição não confirmada.' },
  { id: 'lote-17', name: 'Lote 17', kind: 'lote', status: 'pending', source: 'responsável', notes: 'Posição não confirmada.' },
  { id: 'lote-18', name: 'Lote 18', kind: 'lote', status: 'pending', source: 'responsável', notes: 'Posição não confirmada.' },
  { id: 'lote-19', name: 'Lote 19', kind: 'lote', status: 'pending', source: 'responsável', notes: 'Posição não confirmada.' },
  { id: 'lote-20', name: 'Lote 20', kind: 'lote', status: 'pending', source: 'responsável', notes: 'Posição não confirmada.' },
  { id: 'lote-21', name: 'Lote 21', kind: 'lote', status: 'pending', source: 'responsável', notes: 'Posição não confirmada.' },
  { id: 'lote-22', name: 'Lote 22', kind: 'lote', status: 'pending', source: 'responsável / Dossier DW 2016', notes: 'Referência viária pública "até ao Lote 22, no distrito urbano da Maianga"; posição não confirmada.' },
  { id: 'lote-23-lote-sujo', name: 'Lote 23 — Lote Sujo', kind: 'lote-sujo', status: 'pending', source: 'responsável', notes: 'Designação local "Lote Sujo". Posição/natureza urbana não confirmada.' },
  { id: 'lote-24-lote-sujo', name: 'Lote 24 — Lote Sujo', kind: 'lote-sujo', status: 'pending', source: 'responsável', notes: 'Designação local "Lote Sujo". Posição/natureza urbana não confirmada.' },
] as const;

export const LANDMARK_CATALOG: readonly CatalogEntry[] = [
  { id: 'campo-do-felicio', name: 'Campo do Felício', kind: 'campo-desportivo', status: 'confirmed', source: 'OSM/Mapcarta (-8.8452664,13.2227626)', notes: 'Existência/posição OSM confirmadas; fora da primeira fatia de 480 m (a sul do cluster). Representar em fatia futura.' },
  { id: 'hospital-do-prenda', name: 'Hospital do Prenda', kind: 'saude', status: 'approximate', source: 'OSM/Wikimapia/Waze (-8.8324045,13.2243206)', notes: 'Posição aproximada por projeção local no recorte atual.' },
  { id: 'igreja-metodista-redentor-do-prenda', name: 'Igreja Metodista da Redentor do Prenda', kind: 'religiao', status: 'pending', source: 'responsável', notes: 'Nome preservado como fornecido; localização não confirmada.' },
  { id: 'posto-15', name: 'Posto 15', kind: 'referencia-local', status: 'pending', source: 'responsável', notes: 'Natureza/localização não confirmada.' },
  { id: 'rua-do-pedrofo', name: 'Rua do Pedrofo', kind: 'rua', status: 'pending', source: 'responsável', notes: 'Nome preservado como fornecido; traçado não confirmado.' },
  { id: 'bangacomo', name: 'Bangaçomo', kind: 'referencia-local', status: 'pending', source: 'responsável', notes: 'Natureza/localização não confirmada.' },
  { id: 'paixao', name: 'Paixão', kind: 'referencia-local', status: 'pending', source: 'responsável', notes: 'Natureza/localização não confirmada.' },
  { id: 'rua-engenheiro-francisco-sales-de-lemos', name: 'Rua Engenheiro Francisco Sales de Lemos', kind: 'rua', status: 'approximate', source: 'responsável (grafia) / OSM "Rua Eng Francisco Sande Lemos"', notes: 'Grafia preservada como fornecida; OSM usa "Sande Lemos" — validar. Traçado aproximado no recorte.' },
  { id: 'supermercado-arreiou-prenda', name: 'Supermercado Arreiou Prenda', kind: 'comercio', status: 'pending', source: 'responsável', notes: 'Localização não confirmada; representado como referência comercial pendente.' },
  { id: 'mesquita-do-prenda', name: 'Mesquita do Prenda', kind: 'religiao', status: 'approximate', source: 'OSM/Mapcarta (perto do Lote 6)', notes: 'Referência OSM; posição aproximada.' },
  { id: 'rua-comandante-arguelles', name: 'Rua Comandante Arguelles', kind: 'rua', status: 'approximate', source: 'OSM (primary)', notes: 'Eixo principal confirmado em OSM; traçado simplificado (aprox. eixo-leste/oeste local) no recorte.' },
  { id: 'rua-sagrada-esperanca', name: 'Rua Sagrada Esperança', kind: 'rua', status: 'confirmed', source: 'OSM (tertiary)', notes: 'Nome confirmado em OSM; no terreno real passa junto ao Campo do Felício (fora da primeira fatia). Não modelada nesta fatia.' },
] as const;

// --- Roads (approximate, axis-aligned simplification of real named roads) ---
const NAMED_ROADS: readonly RoadDefinition[] = [
  { id: 'rua-comandante-arguelles', name: 'Rua Comandante Arguelles', axis: 'ew', center: -120, width: 10, sidewalkWidth: 2.2, kind: 'main', provenance: 'approximate' },
  { id: 'rua-eng-francisco-sales-lemos', name: 'Rua Eng. Francisco Sales de Lemos', axis: 'ns', center: -40, width: 8, sidewalkWidth: 2.0, kind: 'secondary', provenance: 'approximate' },
  { id: 'rua-dos-sertanejos', name: 'Rua dos Sertanejos', axis: 'ew', center: 40, width: 7, sidewalkWidth: 1.8, kind: 'secondary', provenance: 'approximate' },
  { id: 'rua-dos-militares', name: 'Rua dos Militares', axis: 'ns', center: -150, width: 7, sidewalkWidth: 1.8, kind: 'secondary', provenance: 'approximate' },
];

// Local access streets are procedural-fill urbanism (not surveyed geography).
export const ROADS: readonly RoadDefinition[] = [...NAMED_ROADS, ...LOCAL_ROADS];

const NAMED_BUILDINGS: readonly BuildingDefinition[] = [
  {
    id: 'hospital-do-prenda',
    name: 'Hospital do Prenda',
    kind: 'mixed-use',
    facing: 'south',
    center: { x: 120, z: -165 },
    width: 46,
    depth: 28,
    floors: 3,
    floorHeight: 3.4,
    wallHeight: 10.6,
    wall: 'plaster-white',
    plinth: 'concrete',
    trim: 'trim-white',
    frame: 'frame-aluminium',
    roof: 'roof-tile-weathered',
    roofType: 'flat',
    windows: { columns: 8, sideColumns: 4, grilles: true },
    storefront: { sign: 'HOSPITAL DO PRENDA', background: '#1f6a4a', foreground: '#f4fbf7', bays: 2 },
    waterTank: true,
    rooftopRoom: true,
    accent: 'ceramic',
    provenance: 'approximate',
  },
  {
    id: 'lote-6',
    name: 'Lote 6',
    kind: 'apartment',
    facing: 'east',
    center: { x: -105, z: 95 },
    width: 28,
    depth: 14,
    floors: 4,
    floorHeight: 3.0,
    wallHeight: 12.4,
    wall: 'plaster-sand',
    trim: 'trim-cream',
    frame: 'frame-dark',
    roof: 'roof-tile-weathered',
    roofType: 'flat',
    windows: { columns: 6, sideColumns: 3, grilles: true, balconies: [1, 2, 3] },
    waterTank: true,
    provenance: 'approximate',
  },
  {
    id: 'lote-4',
    name: 'Lote 4',
    kind: 'apartment',
    facing: 'east',
    center: { x: -105, z: 10 },
    width: 28,
    depth: 14,
    floors: 4,
    floorHeight: 3.0,
    wallHeight: 12.4,
    wall: 'plaster-ochre',
    trim: 'trim-white',
    frame: 'frame-green',
    roof: 'roof-tile-weathered',
    roofType: 'flat',
    windows: { columns: 6, sideColumns: 3, grilles: true, balconies: [1, 2, 3] },
    waterTank: true,
    accent: 'ceramic-blue',
    provenance: 'approximate',
  },
  {
    id: 'lote-5',
    name: 'Lote 5',
    kind: 'apartment',
    facing: 'east',
    center: { x: -105, z: 65 },
    width: 24,
    depth: 13,
    floors: 4,
    floorHeight: 3.0,
    wallHeight: 12.4,
    wall: 'plaster-rose',
    trim: 'trim-cream',
    frame: 'frame-white',
    roof: 'roof-tile-weathered',
    roofType: 'flat',
    windows: { columns: 5, sideColumns: 3, grilles: true, balconies: [1, 2, 3] },
    waterTank: true,
    provenance: 'approximate',
  },
  {
    id: 'lote-3',
    name: 'Lote 3',
    kind: 'apartment',
    facing: 'west',
    center: { x: -195, z: 10 },
    width: 25,
    depth: 14,
    floors: 4,
    floorHeight: 3.0,
    wallHeight: 12.4,
    wall: 'plaster-blue',
    trim: 'trim-white',
    frame: 'frame-aluminium',
    roof: 'roof-tile-weathered',
    roofType: 'flat',
    windows: { columns: 6, sideColumns: 3, grilles: true, balconies: [1, 2, 3] },
    waterTank: true,
    provenance: 'approximate',
  },
  {
    id: 'lote-2',
    name: 'Lote 2',
    kind: 'apartment',
    facing: 'west',
    center: { x: -195, z: 78 },
    width: 27,
    depth: 13,
    floors: 4,
    floorHeight: 3.0,
    wallHeight: 12.4,
    wall: 'plaster-cream',
    trim: 'trim-cream',
    frame: 'frame-dark',
    roof: 'roof-tile-weathered',
    roofType: 'flat',
    windows: { columns: 6, sideColumns: 3, grilles: true, balconies: [1, 2, 3] },
    waterTank: true,
    provenance: 'approximate',
  },
  {
    id: 'lote-1',
    name: 'Lote 1',
    kind: 'apartment',
    facing: 'west',
    center: { x: -195, z: 125 },
    width: 26,
    depth: 14,
    floors: 4,
    floorHeight: 3.0,
    wallHeight: 12.4,
    wall: 'plaster-terracotta',
    trim: 'trim-white',
    frame: 'frame-wood',
    roof: 'roof-tile-weathered',
    roofType: 'flat',
    windows: { columns: 6, sideColumns: 3, grilles: true, balconies: [1, 2, 3] },
    waterTank: true,
    provenance: 'approximate',
  },
  {
    id: 'mesquita-do-prenda',
    name: 'Mesquita do Prenda',
    kind: 'mixed-use',
    facing: 'south',
    center: { x: -100, z: -30 },
    width: 22,
    depth: 16,
    floors: 2,
    floorHeight: 3.6,
    wallHeight: 7.6,
    wall: 'plaster-cream',
    plinth: 'concrete',
    trim: 'trim-white',
    frame: 'frame-green',
    roof: 'roof-tile',
    roofType: 'flat',
    windows: { columns: 4, sideColumns: 2, grilles: false },
    storefront: { sign: 'MESQUITA DO PRENDA', background: '#1f5b3a', foreground: '#f5f0dc', bays: 1 },
    provenance: 'approximate',
  },
  {
    id: 'supermercado-arreiou-prenda',
    name: 'Supermercado Arreiou Prenda',
    kind: 'shop',
    facing: 'north',
    center: { x: 20, z: -85 },
    width: 18,
    depth: 12,
    floors: 1,
    floorHeight: 4.2,
    wallHeight: 4.6,
    wall: 'plaster-white',
    plinth: 'concrete',
    trim: 'trim-grey',
    frame: 'frame-aluminium',
    roof: 'roof-zinc',
    roofType: 'flat',
    windows: { columns: 2, sideColumns: 1 },
    storefront: { sign: 'SUPERMERCADO ARREIOU', background: '#c62828', foreground: '#fff8e6', bays: 2, awning: 'fabric-red' },
    entrance: {
      label: 'Entrar no supermercado',
      interiorId: 'interior-supermercado-arreiou',
      doorLocalX: 0,
      radius: 1.9,
      approachDistance: 1.6,
    },
    provenance: 'approximate',
  },
  {
    id: 'minha-casa',
    name: 'Minha Casa',
    kind: 'house-single',
    facing: 'east',
    center: { x: -132.5, z: -68 },
    width: 10,
    depth: 8,
    floors: 1,
    floorHeight: 3.1,
    wallHeight: 3.5,
    wall: 'plaster-cream',
    plinth: 'concrete-light',
    trim: 'trim-white',
    frame: 'frame-green',
    roof: 'roof-tile',
    roofType: 'hip',
    roofRise: 1.45,
    windows: { columns: 3, sideColumns: 2, grilles: true, shutters: true },
    porch: true,
    entrance: {
      label: 'Entrar em casa',
      interiorId: 'interior-player-home',
      doorLocalX: 0,
      radius: 1.9,
      approachDistance: 1.8,
    },
    provenance: 'procedural-fill',
  },
  {
    id: 'comercio-prenda-1',
    name: 'Comércio local Prenda',
    kind: 'shop',
    facing: 'north',
    center: { x: -10, z: 75 },
    width: 10,
    depth: 8,
    floors: 1,
    floorHeight: 3.4,
    wallHeight: 3.8,
    wall: 'plaster-yellow',
    trim: 'trim-cream',
    frame: 'frame-dark',
    roof: 'roof-zinc',
    roofType: 'flat',
    windows: { columns: 2, sideColumns: 1 },
    storefront: { sign: 'MERCEARIA PRENDA', background: '#2f6b3a', foreground: '#fff6d8', bays: 1, awning: 'fabric-green' },
    provenance: 'approximate',
  },
  {
    id: 'comercio-prenda-2',
    name: 'Salão e serviços Prenda',
    kind: 'shop',
    facing: 'north',
    center: { x: 5, z: 75 },
    width: 9,
    depth: 8,
    floors: 1,
    floorHeight: 3.4,
    wallHeight: 3.8,
    wall: 'plaster-rose',
    trim: 'trim-white',
    frame: 'frame-aluminium',
    roof: 'roof-zinc',
    roofType: 'flat',
    windows: { columns: 2, sideColumns: 1 },
    storefront: { sign: 'SALÃO PRENDA', background: '#6a2e5a', foreground: '#fdeef8', bays: 1, awning: 'fabric-blue' },
    provenance: 'approximate',
  },
  {
    id: 'casa-prenda-1',
    name: 'Casa de bairro 1',
    kind: 'house-single',
    facing: 'south',
    center: { x: 30, z: -160 },
    width: 11,
    depth: 9,
    floors: 1,
    floorHeight: 3.1,
    wallHeight: 3.4,
    wall: 'plaster-cream',
    trim: 'trim-white',
    frame: 'frame-wood',
    roof: 'roof-tile',
    roofType: 'gable',
    roofRise: 1.2,
    windows: { columns: 2, sideColumns: 1, grilles: true, shutters: true },
    porch: true,
    provenance: 'approximate',
  },
  {
    id: 'casa-prenda-2',
    name: 'Casa de bairro 2',
    kind: 'house-single',
    facing: 'south',
    center: { x: 48, z: -160 },
    width: 9,
    depth: 9,
    floors: 1,
    floorHeight: 3.1,
    wallHeight: 3.4,
    wall: 'plaster-green',
    trim: 'trim-cream',
    frame: 'frame-green',
    roof: 'roof-zinc',
    roofType: 'gable',
    roofRise: 1.0,
    windows: { columns: 2, sideColumns: 1, grilles: true, shutters: true },
    porch: true,
    provenance: 'approximate',
  },
  {
    id: 'casa-prenda-3',
    name: 'Casa de bairro 3',
    kind: 'house-two',
    facing: 'south',
    center: { x: 66, z: -160 },
    width: 10,
    depth: 9,
    floors: 2,
    floorHeight: 3.0,
    wallHeight: 6.2,
    wall: 'plaster-terracotta',
    trim: 'trim-white',
    frame: 'frame-wood',
    roof: 'roof-tile',
    roofType: 'hip',
    roofRise: 1.3,
    windows: { columns: 2, sideColumns: 1, grilles: true, balconies: [1] },
    porch: true,
    provenance: 'approximate',
  },
];



export const KIOSK: KioskDefinition = {
  x: -20,
  z: 10,
  rotation: Math.PI / 2,
  width: 3.2,
  depth: 2.4,
  sign: 'QUIOSQUE PRENDA',
  background: '#1f5b3a',
};

export const PLAZA: PlazaDefinition = {
  name: 'Largo do Prenda',
  bounds: { minX: -30, maxX: 10, minZ: 0, maxZ: 30 },
  fountain: { x: -10, z: 15, radius: 2.0 },
};

const BASE_BENCHES: readonly BenchDefinition[] = [
  { x: -14, z: 10, rotation: Math.PI / 2 },
  { x: -6, z: 10, rotation: -Math.PI / 2 },
  { x: -10, z: 6, rotation: 0 },
  { x: -10, z: 24, rotation: Math.PI },
];

const BASE_PLANTERS: readonly PlanterDefinition[] = [
  { x: -18, z: 4, width: 2.2, depth: 1.0 },
  { x: -2, z: 4, width: 2.2, depth: 1.0 },
];

const BASE_BOLLARDS: readonly BollardDefinition[] = [
  { x: -28, z: 2 }, { x: 8, z: 2 }, { x: -28, z: 28 }, { x: 8, z: 28 },
];

export const MARKET_STALLS: readonly MarketStallDefinition[] = [
  { id: 'banca-prenda-1', sign: 'BANCA DO PRENDA', background: '#b53a2a', x: -95, z: 110, rotation: Math.PI, width: 3.4, depth: 2.4, awning: 'fabric-red', produce: 'fruit' },
  { id: 'banca-prenda-2', sign: 'FRESCOS DO PRENDA', background: '#2c6b3f', x: -85, z: 110, rotation: Math.PI, width: 3.4, depth: 2.4, awning: 'fabric-green', produce: 'vegetables' },
];

const BASE_LAMPS: readonly LampDefinition[] = [
  { x: -55, z: -150, rotation: Math.PI / 2, style: 'street' },
  { x: -55, z: -90, rotation: Math.PI / 2, style: 'street' },
  { x: -55, z: -10, rotation: Math.PI / 2, style: 'street' },
  { x: -55, z: 70, rotation: Math.PI / 2, style: 'street' },
  { x: -25, z: -150, rotation: -Math.PI / 2, style: 'street' },
  { x: -25, z: -90, rotation: -Math.PI / 2, style: 'street' },
  { x: -25, z: -10, rotation: -Math.PI / 2, style: 'street' },
  { x: -25, z: 70, rotation: -Math.PI / 2, style: 'street' },
  { x: -165, z: -90, rotation: Math.PI / 2, style: 'street' },
  { x: -165, z: 10, rotation: Math.PI / 2, style: 'street' },
  { x: -165, z: 80, rotation: Math.PI / 2, style: 'street' },
  { x: -135, z: -90, rotation: -Math.PI / 2, style: 'street' },
  { x: -135, z: 10, rotation: -Math.PI / 2, style: 'street' },
  { x: -135, z: 80, rotation: -Math.PI / 2, style: 'street' },
  { x: -120, z: -132, rotation: 0, style: 'street' },
  { x: -10, z: -132, rotation: 0, style: 'street' },
  { x: 90, z: -132, rotation: 0, style: 'street' },
  { x: -120, z: -108, rotation: Math.PI, style: 'street' },
  { x: -10, z: -108, rotation: Math.PI, style: 'street' },
  { x: 90, z: -108, rotation: Math.PI, style: 'street' },
  { x: -120, z: 30, rotation: 0, style: 'street' },
  { x: -10, z: 30, rotation: 0, style: 'street' },
  { x: -120, z: 50, rotation: Math.PI, style: 'street' },
  { x: -10, z: 50, rotation: Math.PI, style: 'street' },
  { x: -14, z: 6, rotation: Math.PI * 0.75, style: 'plaza' },
  { x: -6, z: 6, rotation: -Math.PI * 0.75, style: 'plaza' },
  // Fill lighting (procedural)
  { x: 20, z: -150, rotation: Math.PI / 2, style: 'street' },
  { x: 60, z: -150, rotation: Math.PI / 2, style: 'street' },
  { x: 100, z: -150, rotation: Math.PI / 2, style: 'street' },
  { x: 140, z: -150, rotation: Math.PI / 2, style: 'street' },
  { x: 180, z: -150, rotation: Math.PI / 2, style: 'street' },
  { x: 20, z: -90, rotation: Math.PI / 2, style: 'street' },
  { x: 60, z: -90, rotation: Math.PI / 2, style: 'street' },
  { x: 100, z: -90, rotation: Math.PI / 2, style: 'street' },
  { x: 140, z: -90, rotation: Math.PI / 2, style: 'street' },
  { x: 180, z: -90, rotation: Math.PI / 2, style: 'street' },
  { x: 60, z: 70, rotation: Math.PI / 2, style: 'street' },
  { x: 100, z: 70, rotation: Math.PI / 2, style: 'street' },
  { x: 140, z: 70, rotation: Math.PI / 2, style: 'street' },
  { x: 180, z: 70, rotation: Math.PI / 2, style: 'street' },
  { x: -80, z: 150, rotation: Math.PI / 2, style: 'street' },
  { x: -120, z: 150, rotation: Math.PI / 2, style: 'street' },
  { x: -180, z: 170, rotation: Math.PI / 2, style: 'street' }
];

export const UTILITY_POLES: readonly UtilityPoleDefinition[] = [
  { x: -145, z: -180 }, { x: -145, z: -100 }, { x: -145, z: -20 }, { x: -145, z: 60 }, { x: -145, z: 140 },
];

export const CABLE_SPANS: readonly CableSpanDefinition[] = UTILITY_POLES.slice(0, -1).map((pole, index) => ({
  from: { x: pole.x, z: pole.z },
  to: { x: UTILITY_POLES[index + 1].x, z: UTILITY_POLES[index + 1].z },
  height: 6.15,
  sag: 0.55,
}));

export const CONTAINERS: readonly ContainerDefinition[] = [
  { x: -175, z: 120, rotation: 0.1, material: 'container-green' },
  { x: 60, z: -70, rotation: Math.PI / 2, material: 'container-blue' },
];

export const MANHOLES: readonly ManholeDefinition[] = [
  { x: -40, z: -60 }, { x: -40, z: 0 }, { x: -90, z: -120 }, { x: 20, z: -120 }, { x: -150, z: 40 },
];

const BASE_TREES: readonly TreeDefinition[] = [
  { x: -22, z: 8, variant: 1, kind: 'street' },
  { x: 4, z: 20, variant: 2, kind: 'street' },
  { x: -24, z: 26, variant: 3, kind: 'fruit' },
  { x: -110, z: -60, variant: 4, kind: 'street' },
  { x: -170, z: -50, variant: 5, kind: 'fruit' },
  { x: -180, z: 120, variant: 6, kind: 'street', scale: 1.1 },
  { x: -70, z: 120, variant: 7, kind: 'fruit' },
  { x: 80, z: -170, variant: 8, kind: 'street' },
  { x: 160, z: -190, variant: 9, kind: 'palm', scale: 1.0 },
  { x: 30, z: -180, variant: 10, kind: 'fruit' },
  { x: 60, z: -150, variant: 11, kind: 'street' },
  { x: -200, z: -20, variant: 12, kind: 'street' },
  { x: -70, z: -60, variant: 13, kind: 'fruit' },
  // Procedural fill vegetation
  { x: 90, z: -100, variant: 14, kind: 'street', scale: 1.0 },
  { x: 150, z: -100, variant: 15, kind: 'street', scale: 0.95 },
  { x: 200, z: -100, variant: 16, kind: 'fruit', scale: 1.0 },
  { x: 60, z: 60, variant: 17, kind: 'street', scale: 1.0 },
  { x: 140, z: 60, variant: 18, kind: 'fruit', scale: 0.95 },
  { x: 200, z: 60, variant: 19, kind: 'street', scale: 1.0 },
  { x: 60, z: 140, variant: 20, kind: 'street', scale: 1.0 },
  { x: 140, z: 140, variant: 21, kind: 'fruit', scale: 1.0 },
  { x: 200, z: 140, variant: 22, kind: 'palm', scale: 1.0 },
  { x: -200, z: 160, variant: 23, kind: 'street', scale: 1.0 },
  { x: -100, z: 190, variant: 24, kind: 'fruit', scale: 0.95 },
  { x: -70, z: -170, variant: 25, kind: 'street', scale: 1.0 },
  { x: -200, z: -175, variant: 26, kind: 'fruit', scale: 1.0 },
  { x: 20, z: -200, variant: 27, kind: 'street', scale: 0.9 },
  { x: -10, z: 120, variant: 28, kind: 'street', scale: 1.0 },
  { x: 220, z: -60, variant: 29, kind: 'palm', scale: 0.95 },
  { x: 220, z: 180, variant: 30, kind: 'street', scale: 1.0 },
  { x: -220, z: -100, variant: 31, kind: 'street', scale: 1.0 },
  { x: -220, z: 200, variant: 32, kind: 'fruit', scale: 1.0 }
];

const BASE_SHRUBS: readonly ShrubDefinition[] = [
  { x: -18, z: 4, scale: 0.9 }, { x: -2, z: 4, scale: 0.9 }, { x: -90, z: 118, scale: 1.0 }, { x: 120, z: -145, scale: 1.1 },
  { x: 95, z: -100, scale: 0.9 }, { x: 155, z: -100, scale: 1.0 }, { x: 65, z: 60, scale: 0.9 },
  { x: 145, z: 60, scale: 1.0 }, { x: 65, z: 140, scale: 0.9 }, { x: 145, z: 140, scale: 1.0 },
  { x: -200, z: 180, scale: 1.0 }, { x: -100, z: 180, scale: 0.9 }, { x: 20, z: -200, scale: 0.8 }
];

const BASE_GROUND_PATCHES: readonly GroundPatchDefinition[] = [
  { id: 'quintal-lote-4', material: 'grass', height: 0.018, rect: { minX: -125, maxX: -85, minZ: -3, maxZ: 23 } },
  { id: 'pátio-hospital', material: 'gravel', height: 0.016, rect: { minX: 90, maxX: 150, minZ: -182, maxZ: -148 } },
  { id: 'zona-mercado-prenda', material: 'gravel', height: 0.016, rect: { minX: -105, maxX: -75, minZ: 102, maxZ: 120 } },
  // Named exterior pads added in Stage 3.3.1.
  { id: 'caminho-minha-casa', material: 'gravel', height: 0.024, rect: { minX: -129, maxX: -125.6, minZ: -68.5, maxZ: -67.5 } },
  { id: 'patio-supermercado', material: 'gravel', height: 0.022, rect: { minX: 4, maxX: 36, minZ: -93.0, maxZ: -90.6 } },
];

// --- Procedural urbanism (deterministic, marked procedural-fill) -------------
// Landmark geometry above is hand-authored; everything below is generated block
// fill that must never overlap landmarks, roads, the plaza, the market, parking
// courts, the hospital forecourt or the fixed base trees.
const URBANISM = createPrendaUrbanism({
  halfExtent: NEIGHBORHOOD.sizeMeters / 2,
  namedBuildings: NAMED_BUILDINGS,
  roads: ROADS,
  seed: 331,
  reservedRects: [
    { id: 'largo-do-prenda', rect: PLAZA.bounds },
    { id: 'quintal-lote-4', rect: { minX: -125, maxX: -85, minZ: -3, maxZ: 23 } },
    { id: 'zona-mercado-prenda', rect: { minX: -106, maxX: -74, minZ: 101, maxZ: 121 } },
    { id: 'quintal-lotes-5-6', rect: { minX: -123, maxX: -87, minZ: 49, maxZ: 112 } },
    { id: 'comercio-prenda', rect: { minX: -16, maxX: 11, minZ: 66, maxZ: 84 } },
    { id: 'casas-prenda', rect: { minX: 23, maxX: 74, minZ: -167, maxZ: -150 } },
    { id: 'patio-hospital', rect: { minX: 88, maxX: 152, minZ: -184, maxZ: -146 } },
    { id: 'contentor-centro', rect: { minX: 55, maxX: 65, minZ: -74.5, maxZ: -65.5 } },
    { id: 'contentor-poente', rect: { minX: -180, maxX: -170, minZ: 115, maxZ: 125 } },
    ...BASE_TREES.map((tree, index) => ({
      id: `arvore-base-${index + 1}`,
      rect: { minX: tree.x - 2.2, maxX: tree.x + 2.2, minZ: tree.z - 2.2, maxZ: tree.z + 2.2 },
    })),
  ],
});

// Walled quintais for the named ground-level houses. The gate is derived from the
// same door anchor used by the building factory (createPlotForBuilding).
const NAMED_PLOTS = [
  { id: 'minha-casa', ...createPlotForBuilding(findBuilding(NAMED_BUILDINGS, 'minha-casa'), 8, 'metal-green', 'plaster-cream') },
  { id: 'casa-prenda-1', ...createPlotForBuilding(findBuilding(NAMED_BUILDINGS, 'casa-prenda-1'), 5, 'metal-dark', 'plaster-sand') },
  { id: 'casa-prenda-2', ...createPlotForBuilding(findBuilding(NAMED_BUILDINGS, 'casa-prenda-2'), 5, 'metal-green', 'plaster-white') },
  { id: 'casa-prenda-3', ...createPlotForBuilding(findBuilding(NAMED_BUILDINGS, 'casa-prenda-3'), 5, 'metal-dark', 'plaster-sand') },
] as const;

export const BUILDINGS: readonly BuildingDefinition[] = [...NAMED_BUILDINGS, ...URBANISM.buildings];

/** Footprints (and walled plots) that fixed street furniture must stay clear of. */
const OCCUPIED_RECTS: readonly Rect[] = [
  ...BUILDINGS.map((def) => footprintFor(def.center, def.width, def.depth, def.facing)),
  ...URBANISM.plotRects.map((entry) => entry.rect),
  ...NAMED_PLOTS.map((plot) => plot.rect),
];
const isOccupied = (x: number, z: number, pad = 0.45): boolean =>
  OCCUPIED_RECTS.some((rect) => x >= rect.minX - pad && x <= rect.maxX + pad && z >= rect.minZ - pad && z <= rect.maxZ + pad);

// Exterior lighting for the two enterable buildings.
const NAMED_LAMPS: readonly LampDefinition[] = [
  { x: -125.1, z: -69.3, rotation: Math.PI / 2, style: 'plaza' },
  { x: 10.4, z: -92.4, rotation: -Math.PI / 2, style: 'plaza' },
  { x: 29.6, z: -92.4, rotation: Math.PI / 2, style: 'plaza' },
];

export const PROPERTY_WALLS: readonly PropertyWallDefinition[] = [
  ...NAMED_PLOTS.flatMap((plot) => plot.walls),
  ...URBANISM.propertyWalls,
];
export const BENCHES: readonly BenchDefinition[] = [...BASE_BENCHES, ...URBANISM.benches];
export const PLANTERS: readonly PlanterDefinition[] = [...BASE_PLANTERS, ...URBANISM.planters];
export const BOLLARDS: readonly BollardDefinition[] = [...BASE_BOLLARDS, ...URBANISM.bollards];
export const LAMPS: readonly LampDefinition[] = [
  ...BASE_LAMPS.filter((lamp) => !isOccupied(lamp.x, lamp.z)),
  ...NAMED_LAMPS.filter((lamp) => !OCCUPIED_RECTS.some((r) => lamp.x > r.minX && lamp.x < r.maxX && lamp.z > r.minZ && lamp.z < r.maxZ)),
  ...URBANISM.lamps,
];
export const TREES: readonly TreeDefinition[] = [...BASE_TREES, ...URBANISM.trees];
export const SHRUBS: readonly ShrubDefinition[] = [
  ...BASE_SHRUBS.filter((shrub) => !isOccupied(shrub.x, shrub.z)),
  ...URBANISM.shrubs,
];
export const GROUND_PATCHES: readonly GroundPatchDefinition[] = [
  ...BASE_GROUND_PATCHES,
  ...NAMED_PLOTS.map((plot) => ({
    id: `quintal-${plot.id}`,
    material: 'grass' as const,
    height: 0.018,
    rect: { minX: plot.rect.minX + 0.35, maxX: plot.rect.maxX - 0.35, minZ: plot.rect.minZ + 0.35, maxZ: plot.rect.maxZ - 0.35 },
  })),
  ...URBANISM.groundPatches,
];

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
  readonly groundPatches?: readonly GroundPatchDefinition[];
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
  groundPatches: GROUND_PATCHES,
};









export interface MapPoiDefinition {
  readonly id: string;
  readonly name: string;
  readonly kind: 'landmark' | 'lote' | 'public' | 'commerce' | 'property';
  readonly status: RefStatus;
  /** Spatial provenance shown as a badge/colour on the map. */
  readonly provenance?: 'confirmed' | 'approximate' | 'procedural-fill';
  readonly x: number;
  readonly z: number;
  readonly navigable: boolean;
  readonly notes?: string;
}

/** Identity entry for a lot on the map panel (separated from physical geometry). */
export interface MapLotEntry {
  readonly id: string;
  readonly name: string;
  readonly kind: 'lote' | 'lote-sujo';
  readonly status: RefStatus;
  /** Present only when a real/approximate position exists in the current slice. */
  readonly x?: number;
  readonly z?: number;
  readonly navigable: boolean;
  readonly notes?: string;
}

/** Walkable approach point in front of a named building, derived from its door. */
function exteriorApproach(buildingId: string): { readonly x: number; readonly z: number } {
  const { approach } = resolveBuildingExterior(findBuilding(BUILDINGS, buildingId));
  return { x: Math.round(approach.x * 100) / 100, z: Math.round(approach.z * 100) / 100 };
}

const LOT_BUILDING_IDS: Readonly<Record<string, string>> = {
  'lote-01': 'lote-1',
  'lote-02': 'lote-2',
  'lote-03': 'lote-3',
  'lote-04': 'lote-4',
  'lote-05': 'lote-5',
  'lote-06': 'lote-6',
};

// Only lots with a localised building in the current slice are navigable, and
// their marker sits on the walkable approach point in front of the door.
export const MAP_LOT_CATALOG: readonly MapLotEntry[] = LOT_CATALOG.map((lot) => {
  const buildingId = LOT_BUILDING_IDS[lot.id];
  const pos = buildingId ? exteriorApproach(buildingId) : undefined;
  return {
    id: lot.id,
    name: lot.name,
    kind: lot.kind === 'lote-sujo' ? 'lote-sujo' : 'lote',
    status: pos ? lot.status : 'pending',
    x: pos?.x,
    z: pos?.z,
    navigable: Boolean(pos),
    notes: pos ? lot.notes : (lot.notes ?? 'Posição não confirmada; sem marcador espacial.'),
  };
});

export const MAP_POIS: readonly MapPoiDefinition[] = [
  { id: 'poi-minha-casa', name: 'Minha Casa', kind: 'property', status: 'approximate', provenance: 'procedural-fill', ...exteriorApproach('minha-casa'), navigable: true, notes: 'Propriedade do jogador; posição procedural-fill na fatia atual (ponto de abordagem da porta).' },
  { id: 'poi-hospital-do-prenda', name: 'Hospital do Prenda', kind: 'landmark', status: 'approximate', provenance: 'approximate', ...exteriorApproach('hospital-do-prenda'), navigable: true, notes: 'Posição aproximada na fatia (OSM/Wikimapia); ponto de abordagem da entrada.' },
  { id: 'poi-mesquita-do-prenda', name: 'Mesquita do Prenda', kind: 'landmark', status: 'approximate', provenance: 'approximate', ...exteriorApproach('mesquita-do-prenda'), navigable: true, notes: 'Posição aproximada (OSM/Mapcarta); ponto de abordagem da entrada.' },
  { id: 'poi-supermercado-arreiou-prenda', name: 'Supermercado Arreiou Prenda', kind: 'commerce', status: 'pending', provenance: 'procedural-fill', ...exteriorApproach('supermercado-arreiou-prenda'), navigable: true, notes: 'Localização real pendente; posição procedural-fill na fatia para o supermercado jogável (ponto de abordagem da porta).' },
  { id: 'poi-largo-do-prenda', name: 'Largo do Prenda', kind: 'public', status: 'approximate', provenance: 'procedural-fill', x: -10, z: 20.8, navigable: true, notes: 'Espaço público da fatia; ponto livre junto à fonte.' },
];



