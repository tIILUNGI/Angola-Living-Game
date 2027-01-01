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
import {
  computeRoadLayout,
  isPolylineRoad,
  subtractIntervals,
  type Interval,
  type RoadDefinition,
} from '../../environment/roads/RoadLayout';
import { findBuilding, resolveBuildingExterior } from '../../environment/buildings/BuildingEntrance';
import { expandRect, footprintFor, pointInRect, type Rect } from '../../world/WorldCoordinates';
import { createPlotForBuilding, createPrendaUrbanism, LOCAL_ROADS } from './prendaUrbanism';
import { LOT_WORLD_PLACEMENTS, LANDMARK_WORLD_PLACEMENTS, lotPlacementRect } from './prendaLots';
import { createLotBuildings } from './prendaLotBuildings';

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
    id: 'cantina-mamadu',
    name: 'Cantina Mamadu',
    kind: 'shop',
    facing: 'north',
    center: { x: -10, z: 114 },
    width: 9,
    depth: 7,
    floors: 1,
    floorHeight: 3.2,
    wallHeight: 3.6,
    wall: 'plaster-yellow',
    plinth: 'concrete-light',
    trim: 'trim-cream',
    frame: 'frame-dark',
    roof: 'roof-zinc',
    roofType: 'flat',
    windows: { columns: 2, sideColumns: 1 },
    storefront: { sign: 'CANTINA MAMADU', background: '#b85a1a', foreground: '#fff7e6', bays: 1, awning: 'fabric-red' },
    entrance: {
      label: 'Entrar na Cantina Mamadu',
      interiorId: 'interior-cantina-mamadu',
      doorLocalX: 0,
      radius: 1.9,
      approachDistance: 1.6,
    },
    provenance: 'procedural-fill',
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
  // Banga Somu (procedural-fill)
  { x: -14, z: 126, rotation: Math.PI / 2 },
  { x: -14, z: 140, rotation: Math.PI / 2 },
  { x: -6, z: 126, rotation: -Math.PI / 2 },
  { x: -6, z: 140, rotation: -Math.PI / 2 },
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
  // Banga Somu (mercado popular / praça, procedural-fill)
  { id: 'banga-somu-1', sign: 'BANGA SOMU', background: '#8a3d1a', x: -24, z: 126, rotation: Math.PI / 2, width: 3.2, depth: 2.2, awning: 'fabric-red', produce: 'vegetables' },
  { id: 'banga-somu-2', sign: 'FUBA E FEIJAO', background: '#6b4a1f', x: -24, z: 134, rotation: Math.PI / 2, width: 3.0, depth: 2.2, awning: 'fabric-cream', produce: 'mixed' },
  { id: 'banga-somu-3', sign: 'FRUTA FRESCA', background: '#2e6a3a', x: -24, z: 142, rotation: Math.PI / 2, width: 3.0, depth: 2.2, awning: 'fabric-green', produce: 'fruit' },
  { id: 'banga-somu-4', sign: 'PEIXE E TOMATE', background: '#2f5f7a', x: 4, z: 126, rotation: -Math.PI / 2, width: 3.2, depth: 2.2, awning: 'fabric-blue', produce: 'vegetables' },
  { id: 'banga-somu-5', sign: 'ROUPA E BAZAR', background: '#7a2f5f', x: 4, z: 134, rotation: -Math.PI / 2, width: 3.0, depth: 2.2, awning: 'fabric-red', produce: 'mixed' },
  { id: 'banga-somu-6', sign: 'MAMADU MERCEARIA', background: '#b85a1a', x: 4, z: 142, rotation: -Math.PI / 2, width: 3.0, depth: 2.2, awning: 'fabric-cream', produce: 'mixed' },
];

const BASE_LAMPS: readonly LampDefinition[] = [
  { x: -55, z: -150, rotation: Math.PI / 2, style: 'street' },
  { x: -55, z: -90, rotation: Math.PI / 2, style: 'street' },
  { x: -55, z: -6.55, rotation: Math.PI / 2, style: 'street' },
  { x: -55, z: 70, rotation: Math.PI / 2, style: 'street' },
  { x: -25, z: -150, rotation: -Math.PI / 2, style: 'street' },
  { x: -25, z: -90, rotation: -Math.PI / 2, style: 'street' },
  { x: -25, z: -6.55, rotation: -Math.PI / 2, style: 'street' },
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
  { x: -180, z: 171.45, rotation: Math.PI / 2, style: 'street' }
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
  // Relocated off the carriageway (were on via-local-nascente / middle of the
  // via-local-poente x via-local-norte-1 crossroads) to nearby free verges.
  { x: 84, z: -172, variant: 8, kind: 'street' },
  { x: 155, z: -183.5, variant: 9, kind: 'palm', scale: 1.0 },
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

// Banga Somu - habitações populares densas ao redor (procedural-fill, respeitoso)
// Small houses placed around the public market space; no walled plots so circulation stays open.
const BANGA_SOMU_HOUSES: readonly BuildingDefinition[] = [
  { id: 'banga-somu-casa-1', name: 'Casa popular Banga Somu 1', kind: 'house-single', facing: 'south', center: { x: -54, z: 156 }, width: 8, depth: 7, floors: 1, floorHeight: 3.0, wallHeight: 3.3, wall: 'plaster-sand', plinth: 'concrete-light', trim: 'trim-cream', frame: 'frame-wood', roof: 'roof-zinc', roofType: 'flat', roofRise: 0, windows: { columns: 2, sideColumns: 1, grilles: true }, provenance: 'procedural-fill' },
  { id: 'banga-somu-casa-2', name: 'Casa popular Banga Somu 2', kind: 'house-single', facing: 'south', center: { x: -28, z: 158 }, width: 7.5, depth: 6.5, floors: 1, floorHeight: 3.0, wallHeight: 3.2, wall: 'plaster-cream', plinth: 'concrete', trim: 'trim-white', frame: 'frame-dark', roof: 'roof-tile-weathered', roofType: 'gable', roofRise: 0.8, windows: { columns: 2, sideColumns: 1, grilles: true }, provenance: 'procedural-fill' },
  { id: 'banga-somu-casa-3', name: 'Casa popular Banga Somu 3', kind: 'house-single', facing: 'south', center: { x: -16, z: 156 }, width: 7, depth: 6.5, floors: 1, floorHeight: 3.0, wallHeight: 3.2, wall: 'plaster-ochre', plinth: 'concrete-light', trim: 'trim-cream', frame: 'frame-wood', roof: 'roof-zinc', roofType: 'flat', roofRise: 0, windows: { columns: 2, sideColumns: 1, grilles: true }, provenance: 'procedural-fill' },
  { id: 'banga-somu-casa-4', name: 'Casa popular Banga Somu 4', kind: 'house-single', facing: 'south', center: { x: 20, z: 156 }, width: 7.5, depth: 6.5, floors: 1, floorHeight: 3.0, wallHeight: 3.2, wall: 'plaster-blue', plinth: 'concrete', trim: 'trim-white', frame: 'frame-green', roof: 'roof-zinc', roofType: 'flat', roofRise: 0, windows: { columns: 2, sideColumns: 1, grilles: true }, provenance: 'procedural-fill' },
  { id: 'banga-somu-casa-5', name: 'Casa popular Banga Somu 5', kind: 'house-single', facing: 'north', center: { x: -54, z: 122 }, width: 7, depth: 6.5, floors: 1, floorHeight: 3.0, wallHeight: 3.2, wall: 'plaster-rose', plinth: 'concrete-light', trim: 'trim-cream', frame: 'frame-dark', roof: 'roof-tile-weathered', roofType: 'gable', roofRise: 0.8, windows: { columns: 2, sideColumns: 1, grilles: true }, provenance: 'procedural-fill' },
  { id: 'banga-somu-casa-6', name: 'Casa popular Banga Somu 6', kind: 'house-single', facing: 'north', center: { x: 20, z: 122 }, width: 7, depth: 6.5, floors: 1, floorHeight: 3.0, wallHeight: 3.2, wall: 'plaster-green', plinth: 'concrete', trim: 'trim-white', frame: 'frame-wood', roof: 'roof-zinc', roofType: 'flat', roofRise: 0, windows: { columns: 2, sideColumns: 1, grilles: true }, provenance: 'procedural-fill' },
];

// --- Procedural urbanism (deterministic, marked procedural-fill) -------------
// Landmark geometry above is hand-authored; everything below is generated block
// fill that must never overlap landmarks, roads, the plaza, the market, parking
// courts, the hospital forecourt or the fixed base trees.
const LOT_BUILDINGS = createLotBuildings(LOT_WORLD_PLACEMENTS);
const RESERVED_LOT_RECTS = LOT_WORLD_PLACEMENTS
  .filter((p) => p.kind === 'empty-lot')
  .map((p) => ({ id: p.lotId, rect: lotPlacementRect(p) }));
const RESERVED_LANDMARK_RECTS = LANDMARK_WORLD_PLACEMENTS.map((p) => ({
  id: p.id,
  rect: {
    minX: p.center.x - p.width / 2 - 2,
    maxX: p.center.x + p.width / 2 + 2,
    minZ: p.center.z - p.depth / 2 - 2,
    maxZ: p.center.z + p.depth / 2 + 2,
  },
}));

const URBANISM = createPrendaUrbanism({
  halfExtent: NEIGHBORHOOD.sizeMeters / 2,
  namedBuildings: [...NAMED_BUILDINGS, ...LOT_BUILDINGS, ...BANGA_SOMU_HOUSES],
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
    ...RESERVED_LOT_RECTS,
    ...RESERVED_LANDMARK_RECTS,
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

const LOT_PLOTS = LOT_BUILDINGS
  .filter((b) => b.id !== 'lote-11-predio-cooperantes')
  .map((b, i) => ({ id: b.id, ...createPlotForBuilding(b, 3.5, i % 2 === 0 ? 'metal-dark' : 'metal-green', i % 3 === 0 ? 'plaster-sand' : 'plaster-cream') }));

const COOPERANTES_PLOT = (() => {
  const b = LOT_BUILDINGS.find((x) => x.id === 'lote-11-predio-cooperantes');
  return b ? [{ id: b.id, ...createPlotForBuilding(b, 4.5, 'metal-dark', 'concrete-light') }] : [];
})();

function makeEmptyLotWall(id: string, rect: {minX:number;maxX:number;minZ:number;maxZ:number}, gateSide: 'south'|'north'|'east'|'west', material: 'plaster-sand'|'plaster-cream'|'concrete-light'): PropertyWallDefinition {
  const {minX,maxX,minZ,maxZ}=rect;
  const gateW = 1.8;
  const cx=(minX+maxX)/2, cz=(minZ+maxZ)/2;
  const segments = [] as {from:{x:number;z:number}; to:{x:number;z:number}}[];
  const gates = [] as {from:{x:number;z:number}; to:{x:number;z:number}; material:'metal-dark'|'metal-green'; height:number}[];
  const addGate = (from:{x:number;z:number}, to:{x:number;z:number}) => { gates.push({from,to,material:'metal-dark',height:1.7}); };
  // south side
  if(gateSide==='south'){ segments.push({from:{x:minX,z:maxZ},to:{x:cx-gateW/2,z:maxZ}}); addGate({x:cx-gateW/2,z:maxZ},{x:cx+gateW/2,z:maxZ}); segments.push({from:{x:cx+gateW/2,z:maxZ},to:{x:maxX,z:maxZ}}); }
  else segments.push({from:{x:minX,z:maxZ},to:{x:maxX,z:maxZ}});
  // north
  if(gateSide==='north'){ segments.push({from:{x:maxX,z:minZ},to:{x:cx+gateW/2,z:minZ}}); addGate({x:cx+gateW/2,z:minZ},{x:cx-gateW/2,z:minZ}); segments.push({from:{x:cx-gateW/2,z:minZ},to:{x:minX,z:minZ}}); }
  else segments.push({from:{x:maxX,z:minZ},to:{x:minX,z:minZ}});
  // west
  if(gateSide==='west'){ segments.push({from:{x:minX,z:maxZ},to:{x:minX,z:cz+gateW/2}}); addGate({x:minX,z:cz+gateW/2},{x:minX,z:cz-gateW/2}); segments.push({from:{x:minX,z:cz-gateW/2},to:{x:minX,z:minZ}}); }
  else segments.push({from:{x:minX,z:maxZ},to:{x:minX,z:minZ}});
  // east
  if(gateSide==='east'){ segments.push({from:{x:maxX,z:minZ},to:{x:maxX,z:cz-gateW/2}}); addGate({x:maxX,z:cz-gateW/2},{x:maxX,z:cz+gateW/2}); segments.push({from:{x:maxX,z:cz+gateW/2},to:{x:maxX,z:maxZ}}); }
  else segments.push({from:{x:maxX,z:minZ},to:{x:maxX,z:maxZ}});
  return { id, material, height: 1.8, segments, gates };
}

const EMPTY_LOT_WALLS: readonly PropertyWallDefinition[] = [
  makeEmptyLotWall('muro-lote-23-sujo', lotPlacementRect(LOT_WORLD_PLACEMENTS.find(p=>p.lotId==='lote-23-lote-sujo')!), 'south', 'plaster-sand'),
  makeEmptyLotWall('muro-lote-24-sujo', lotPlacementRect(LOT_WORLD_PLACEMENTS.find(p=>p.lotId==='lote-24-lote-sujo')!), 'south', 'concrete-light'),
];

export const BUILDINGS: readonly BuildingDefinition[] = [...NAMED_BUILDINGS, ...LOT_BUILDINGS, ...BANGA_SOMU_HOUSES, ...URBANISM.buildings];

/** Footprints (and walled plots) that fixed street furniture must stay clear of. */
const OCCUPIED_RECTS: readonly Rect[] = [
  ...BUILDINGS.map((def) => footprintFor(def.center, def.width, def.depth, def.facing)),
  ...URBANISM.plotRects.map((entry) => entry.rect),
  ...NAMED_PLOTS.map((plot) => plot.rect),
  ...LOT_PLOTS.map((plot) => plot.rect),
  ...COOPERANTES_PLOT.map((plot) => plot.rect),
  ...RESERVED_LOT_RECTS.map((r) => r.rect),
  ...RESERVED_LANDMARK_RECTS.map((r) => r.rect),
];
const isOccupied = (x: number, z: number, pad = 0.45): boolean =>
  OCCUPIED_RECTS.some((rect) => x >= rect.minX - pad && x <= rect.maxX + pad && z >= rect.minZ - pad && z <= rect.maxZ + pad);

// Exterior lighting for the two enterable buildings.
const NAMED_LAMPS: readonly LampDefinition[] = [
  { x: -125.1, z: -69.3, rotation: Math.PI / 2, style: 'plaza' },
  { x: 10.4, z: -92.4, rotation: -Math.PI / 2, style: 'plaza' },
  { x: 29.6, z: -92.4, rotation: Math.PI / 2, style: 'plaza' },
];

/**
 * Plot walls are axis-aligned rectangles around houses. A few lots sit close
 * enough to a road that their yard wall (or front wall) lands inside the
 * asphalt / sidewalk corridor. Every wall segment (and gate) is clipped
 * against the road corridor rectangles so no wall crosses a carriageway, a
 * crosswalk or a sidewalk.
 */
function clipWallsToRoadCorridors(
  walls: readonly PropertyWallDefinition[],
  roads: readonly RoadDefinition[],
  halfExtent: number,
): PropertyWallDefinition[] {
  const layout = computeRoadLayout(roads, halfExtent);
  const corridors: Rect[] = [
    ...layout.asphalt.map((piece) => piece.rect),
    ...layout.sidewalks.map((piece) => piece.rect),
    ...layout.curbs.map((piece) => piece.rect),
    ...roads.filter(isPolylineRoad).map((road) => {
      const xs = road.points.map((p) => p.x);
      const zs = road.points.map((p) => p.z);
      const pad = road.width / 2 + road.sidewalkWidth;
      return {
        minX: Math.min(...xs) - pad,
        maxX: Math.max(...xs) + pad,
        minZ: Math.min(...zs) - pad,
        maxZ: Math.max(...zs) + pad,
      };
    }),
  ];

  const clipSegment = (
    from: { x: number; z: number },
    to: { x: number; z: number },
  ): Array<{ from: { x: number; z: number }; to: { x: number; z: number } }> => {
    const vertical = Math.abs(from.x - to.x) < 1e-6;
    const horizontal = Math.abs(from.z - to.z) < 1e-6;
    if (!vertical && !horizontal) return [{ from, to }];
    let pieces: Interval[] = vertical
      ? [{ min: Math.min(from.z, to.z), max: Math.max(from.z, to.z) }]
      : [{ min: Math.min(from.x, to.x), max: Math.max(from.x, to.x) }];
    // Small clearance so wall ends never even touch the corridor boundary.
    const clearance = 0.06;
    for (const rect of corridors) {
      const fixed = vertical ? from.x : from.z;
      const lo = (vertical ? rect.minX : rect.minZ) - clearance;
      const hi = (vertical ? rect.maxX : rect.maxZ) + clearance;
      if (fixed <= lo || fixed >= hi) continue;
      const cut: Interval = vertical
        ? { min: rect.minZ - clearance, max: rect.maxZ + clearance }
        : { min: rect.minX - clearance, max: rect.maxX + clearance };
      pieces = pieces.flatMap((piece) => subtractIntervals(piece, [cut]));
    }
    const minLen = 0.12;
    return pieces
      .filter((piece) => piece.max - piece.min > minLen)
      .map((piece) => (vertical
        ? { from: { x: from.x, z: piece.min }, to: { x: from.x, z: piece.max } }
        : { from: { x: piece.min, z: from.z }, to: { x: piece.max, z: from.z } }));
  };

  const clipped: PropertyWallDefinition[] = [];
  for (const wall of walls) {
    const segments: { from: { x: number; z: number }; to: { x: number; z: number } }[] = [];
    for (const seg of wall.segments) {
      segments.push(...clipSegment(seg.from, seg.to));
    }
    const gates: { from: { x: number; z: number }; to: { x: number; z: number }; material: 'metal-dark' | 'metal-green'; height: number }[] = [];
    for (const gate of wall.gates) {
      for (const piece of clipSegment(gate.from, gate.to)) {
        gates.push({ ...gate, from: piece.from, to: piece.to });
      }
    }
    if (segments.length === 0 && gates.length === 0) continue;
    clipped.push({ ...wall, segments, gates });
  }
  return clipped;
}

export const PROPERTY_WALLS: readonly PropertyWallDefinition[] = clipWallsToRoadCorridors(
  [
    ...NAMED_PLOTS.flatMap((plot) => plot.walls),
    ...LOT_PLOTS.flatMap((plot) => plot.walls),
    ...COOPERANTES_PLOT.flatMap((plot) => plot.walls),
    ...EMPTY_LOT_WALLS,
    ...URBANISM.propertyWalls,
  ],
  ROADS,
  NEIGHBORHOOD.sizeMeters / 2,
);
export const BENCHES: readonly BenchDefinition[] = [...BASE_BENCHES, ...URBANISM.benches];
export const PLANTERS: readonly PlanterDefinition[] = [...BASE_PLANTERS, ...URBANISM.planters];
export const BOLLARDS: readonly BollardDefinition[] = [...BASE_BOLLARDS, ...URBANISM.bollards];
export const LAMPS: readonly LampDefinition[] = [
  ...BASE_LAMPS.filter((lamp) => !isOccupied(lamp.x, lamp.z)),
  ...NAMED_LAMPS.filter((lamp) => !OCCUPIED_RECTS.some((r) => lamp.x > r.minX && lamp.x < r.maxX && lamp.z > r.minZ && lamp.z < r.maxZ)),
  ...URBANISM.lamps,
];
export const TREES: readonly TreeDefinition[] = [
  ...BASE_TREES.filter((tree) => !BUILDINGS.some((b) => {
    const fp = footprintFor(b.center, b.width, b.depth, b.facing);
    return pointInRect(tree.x, tree.z, expandRect(fp, 1.0));
  })),
  ...URBANISM.trees,
];
const EMPTY_LOT_SHRUBS: readonly ShrubDefinition[] = [
  // Lote 23 - Lote Sujo (mais seco/irregular)
  { x: -68, z: 138, scale: 0.9 }, { x: -60, z: 145, scale: 0.7 }, { x: -72, z: 147, scale: 0.8 }, { x: -55, z: 140, scale: 0.6 },
  // Lote 24 - Lote Sujo (mais verde/vegetacao espontanea)
  { x: 92, z: 135, scale: 1.0 }, { x: 100, z: 142, scale: 0.9 }, { x: 106, z: 134, scale: 0.8 }, { x: 96, z: 146, scale: 0.7 },
];

export const SHRUBS: readonly ShrubDefinition[] = [
  ...BASE_SHRUBS.filter((shrub) => !isOccupied(shrub.x, shrub.z)),
  ...EMPTY_LOT_SHRUBS,
  ...URBANISM.shrubs,
];
const EMPTY_LOT_PATCHES: readonly GroundPatchDefinition[] = [
  { id: 'lote-23-sujo-solo', material: 'soil', height: 0.016, rect: { minX: -74.5, maxX: -49.5, minZ: 133.5, maxZ: 150.5 } },
  { id: 'lote-23-sujo-cascalho', material: 'gravel', height: 0.02, rect: { minX: -70, maxX: -58, minZ: 136, maxZ: 145 } },
  { id: 'lote-24-sujo-solo', material: 'soil', height: 0.015, rect: { minX: 84.5, maxX: 111.5, minZ: 128.5, maxZ: 147.5 } },
  { id: 'lote-24-sujo-relva', material: 'grass', height: 0.018, rect: { minX: 90, maxX: 106, minZ: 132, maxZ: 144 } },
  // Banga Somu (praça/mercado popular, procedural-fill)
  { id: 'banga-somu-piso', material: 'gravel', height: 0.018, rect: { minX: -30, maxX: 10, minZ: 120, maxZ: 148 } },
  { id: 'banga-somu-circulacao', material: 'soil', height: 0.014, rect: { minX: -32, maxX: 12, minZ: 118, maxZ: 150 } },
  // Rua do Pedrofo (referência viária procedural-fill - faixa de terra batida)
  { id: 'rua-do-pedrofo-faixa', material: 'gravel', height: 0.012, rect: { minX: -110, maxX: -30, minZ: 117, maxZ: 123 } },
];

export const GROUND_PATCHES: readonly GroundPatchDefinition[] = [
  ...BASE_GROUND_PATCHES,
  ...NAMED_PLOTS.map((plot) => ({
    id: `quintal-${plot.id}`,
    material: 'grass' as const,
    height: 0.018,
    rect: { minX: plot.rect.minX + 0.35, maxX: plot.rect.maxX - 0.35, minZ: plot.rect.minZ + 0.35, maxZ: plot.rect.maxZ - 0.35 },
  })),
  ...LOT_PLOTS.map((plot) => ({
    id: `quintal-${plot.id}`,
    material: 'grass' as const,
    height: 0.018,
    rect: { minX: plot.rect.minX + 0.35, maxX: plot.rect.maxX - 0.35, minZ: plot.rect.minZ + 0.35, maxZ: plot.rect.maxZ - 0.35 },
  })),
  ...EMPTY_LOT_PATCHES,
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
  readonly staircases?: readonly { readonly id: string; readonly x: number; readonly z: number; readonly rotation: number; readonly steps?: number }[];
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
  staircases: [
    // Lote 11 - Prédio dos Cooperantes (acesso ao terraço; procedural-fill).
    // Moved from the east yard strip (x 157.06..159.94) that overlapped the
    // via-local-poente carriageway/sidewalk to the open strip just north of the
    // Lote 11 plot wall (plot north wall z=-62.15, building north wall z=-61),
    // where the foot is reached on foot from the via-local-poente sidewalk.
    { id: 'lote-11-rooftop-stairs', x: 147.5, z: -63.2, rotation: Math.PI / 2, steps: 10 },
  ],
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
  /** Placement provenance in the playable slice. */
  readonly provenance?: 'confirmed' | 'approximate' | 'procedural-fill';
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

// All 24 lots get a world placement (approximate for 1-6, procedural-fill for
// 7-24). This makes every lot visible/navigable in the playable slice while the
// catalog keeps geographic status/provenance explicit (no fake real coords).
const LOT_PLACEMENT_BY_ID = new Map(LOT_WORLD_PLACEMENTS.map((lot) => [lot.lotId, lot]));
export const MAP_LOT_CATALOG: readonly MapLotEntry[] = LOT_CATALOG.map((lot) => {
  const buildingId = LOT_BUILDING_IDS[lot.id];
  const placement = LOT_PLACEMENT_BY_ID.get(lot.id);
  const pos = buildingId ? exteriorApproach(buildingId) : placement ? { x: placement.center.x, z: placement.center.z } : undefined;
  const provenance = placement?.placementProvenance ?? (pos ? 'approximate' : 'procedural-fill');
  return {
    id: lot.id,
    name: lot.name,
    kind: lot.kind === 'lote-sujo' ? 'lote-sujo' : 'lote',
    status: lot.status,
    provenance,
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
  { id: 'poi-banga-somu', name: 'Banga Somu', kind: 'public', status: 'pending', provenance: 'procedural-fill', x: -10, z: 134, navigable: true, notes: 'Tambem referido como Bangacomo; localizacao real pendente. Praca/mercado popular procedural-fill.' },
  { id: 'poi-cantina-mamadu', name: 'Cantina Mamadu', kind: 'commerce', status: 'pending', provenance: 'procedural-fill', ...exteriorApproach('cantina-mamadu'), navigable: true, notes: 'Comercio local procedural-fill integrado ao espaco Banga Somu.' },
  { id: 'poi-igreja-metodista-redentor-do-prenda', name: 'Igreja Metodista da Redentor do Prenda', kind: 'landmark', status: 'pending', provenance: 'procedural-fill', x: 132, z: -104, navigable: true, notes: 'Nome preservado; localizacao real pendente; representacao procedural-fill.' },
  { id: 'poi-posto-15', name: 'Posto 15', kind: 'landmark', status: 'pending', provenance: 'procedural-fill', x: -26, z: -150, navigable: true, notes: 'Referencia local; localizacao real pendente; representacao procedural-fill.' },
  { id: 'poi-rua-do-pedrofo', name: 'Rua do Pedrofo', kind: 'landmark', status: 'pending', provenance: 'procedural-fill', x: -70, z: 120, navigable: true, notes: 'Nome preservado; tracado real pendente; referencia viaria procedural-fill.' },
  { id: 'poi-paixao', name: 'Paixao', kind: 'landmark', status: 'pending', provenance: 'procedural-fill', x: 68, z: 120, navigable: true, notes: 'Referencia local; localizacao real pendente; representacao procedural-fill.' },
];



