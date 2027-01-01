/**
 * Stage 3.4.1 - lot placement/config preparation.
 *
 * Geographic provenance is explicit:
 * - Lotes 1-6: approximate (anchored to known cluster in the current slice).
 * - Lotes 7-24 and pending landmarks represented in-world: procedural-fill
 *   (coherent playable placement only; NOT confirmed real geography).
 */
import type { Facing, Rect } from '../../world/WorldCoordinates';

export type LotWorldKind = 'residential' | 'cooperantes' | 'empty-lot';

export interface LotWorldPlacement {
  readonly lotId: string;
  readonly name: string;
  readonly kind: LotWorldKind;
  /** Geographic/catalog status for the real-world reference. */
  readonly geoStatus: 'approximate' | 'pending';
  /** Provenance of the in-world placement. */
  readonly placementProvenance: 'approximate' | 'procedural-fill';
  readonly center: { readonly x: number; readonly z: number };
  readonly width: number;
  readonly depth: number;
  readonly facing: Facing;
  readonly navigable: boolean;
  readonly rooftopAccess: boolean;
  readonly notes: string;
}

export interface LandmarkWorldPlacement {
  readonly id: string;
  readonly name: string;
  readonly kind: 'religion' | 'commerce' | 'reference' | 'street' | 'public-space';
  readonly geoStatus: 'confirmed' | 'approximate' | 'pending';
  readonly placementProvenance: 'approximate' | 'procedural-fill';
  readonly center: { readonly x: number; readonly z: number };
  readonly width: number;
  readonly depth: number;
  readonly facing: Facing;
  readonly navigable: boolean;
  readonly notes: string;
}

// Slots for 7-24/landmarks were selected deterministically against current
// building/road occupancy (procedural-fill, not real geography).
export const LOT_WORLD_PLACEMENTS: readonly LotWorldPlacement[] = [
  { lotId: 'lote-01', name: 'Lote 1', kind: 'residential', geoStatus: 'approximate', placementProvenance: 'approximate', center: { x: -195, z: 125 }, width: 26, depth: 14, facing: 'west', navigable: true, rooftopAccess: false, notes: 'Posicao aproximada no cluster conhecido; representacao jogavel.' },
  { lotId: 'lote-02', name: 'Lote 2', kind: 'residential', geoStatus: 'approximate', placementProvenance: 'approximate', center: { x: -195, z: 78 }, width: 27, depth: 13, facing: 'west', navigable: true, rooftopAccess: false, notes: 'Posicao aproximada no cluster conhecido; representacao jogavel.' },
  { lotId: 'lote-03', name: 'Lote 3', kind: 'residential', geoStatus: 'approximate', placementProvenance: 'approximate', center: { x: -195, z: 10 }, width: 25, depth: 14, facing: 'west', navigable: true, rooftopAccess: false, notes: 'Posicao aproximada no cluster conhecido; representacao jogavel.' },
  { lotId: 'lote-04', name: 'Lote 4', kind: 'residential', geoStatus: 'approximate', placementProvenance: 'approximate', center: { x: -105, z: 10 }, width: 28, depth: 14, facing: 'east', navigable: true, rooftopAccess: false, notes: 'Referencia prioritaria; posicao aproximada; representacao jogavel.' },
  { lotId: 'lote-05', name: 'Lote 5', kind: 'residential', geoStatus: 'approximate', placementProvenance: 'approximate', center: { x: -105, z: 65 }, width: 24, depth: 13, facing: 'east', navigable: true, rooftopAccess: false, notes: 'Posicao aproximada no cluster conhecido; representacao jogavel.' },
  { lotId: 'lote-06', name: 'Lote 6', kind: 'residential', geoStatus: 'approximate', placementProvenance: 'approximate', center: { x: -105, z: 95 }, width: 28, depth: 14, facing: 'east', navigable: true, rooftopAccess: false, notes: 'Posicao aproximada no cluster conhecido; representacao jogavel.' },

  { lotId: 'lote-07', name: 'Lote 7', kind: 'residential', geoStatus: 'pending', placementProvenance: 'procedural-fill', center: { x: -170, z: -60 }, width: 24, depth: 13, facing: 'east', navigable: true, rooftopAccess: false, notes: 'Localizacao real pendente; colocacao procedural-fill coerente na fatia.' },
  { lotId: 'lote-08', name: 'Lote 8', kind: 'residential', geoStatus: 'pending', placementProvenance: 'procedural-fill', center: { x: -186, z: -40 }, width: 24, depth: 13, facing: 'east', navigable: true, rooftopAccess: false, notes: 'Existencia referenciada; localizacao real pendente; colocacao procedural-fill.' },
  { lotId: 'lote-09', name: 'Lote 9', kind: 'residential', geoStatus: 'pending', placementProvenance: 'procedural-fill', center: { x: -170, z: 138 }, width: 24, depth: 13, facing: 'east', navigable: true, rooftopAccess: false, notes: 'Localizacao real pendente; colocacao procedural-fill coerente na fatia.' },
  { lotId: 'lote-10', name: 'Lote 10', kind: 'residential', geoStatus: 'pending', placementProvenance: 'procedural-fill', center: { x: -170, z: 198 }, width: 24, depth: 13, facing: 'east', navigable: true, rooftopAccess: false, notes: 'Localizacao real pendente; colocacao procedural-fill coerente na fatia.' },
  { lotId: 'lote-11', name: 'Lote 11 (Predio dos Cooperantes)', kind: 'cooperantes', geoStatus: 'pending', placementProvenance: 'procedural-fill', center: { x: 146, z: -44 }, width: 34, depth: 18, facing: 'west', navigable: true, rooftopAccess: true, notes: 'Predio dos Cooperantes; localizacao real pendente; representacao propria procedural-fill (acesso a terraco previsto).' },
  { lotId: 'lote-12', name: 'Lote 12', kind: 'residential', geoStatus: 'pending', placementProvenance: 'procedural-fill', center: { x: 172, z: -40 }, width: 24, depth: 13, facing: 'west', navigable: true, rooftopAccess: false, notes: 'Localizacao real pendente; colocacao procedural-fill coerente na fatia.' },
  { lotId: 'lote-13', name: 'Lote 13', kind: 'residential', geoStatus: 'pending', placementProvenance: 'procedural-fill', center: { x: 148, z: 60 }, width: 24, depth: 13, facing: 'west', navigable: true, rooftopAccess: false, notes: 'Localizacao real pendente; colocacao procedural-fill coerente na fatia.' },
  { lotId: 'lote-14', name: 'Lote 14', kind: 'residential', geoStatus: 'pending', placementProvenance: 'procedural-fill', center: { x: 132, z: 70 }, width: 24, depth: 13, facing: 'west', navigable: true, rooftopAccess: false, notes: 'Localizacao real pendente; colocacao procedural-fill coerente na fatia.' },
  { lotId: 'lote-15', name: 'Lote 15', kind: 'residential', geoStatus: 'pending', placementProvenance: 'procedural-fill', center: { x: 148, z: 124 }, width: 24, depth: 13, facing: 'west', navigable: true, rooftopAccess: false, notes: 'Localizacao real pendente; colocacao procedural-fill coerente na fatia.' },
  { lotId: 'lote-16', name: 'Lote 16', kind: 'residential', geoStatus: 'pending', placementProvenance: 'procedural-fill', center: { x: 132, z: 136 }, width: 24, depth: 13, facing: 'west', navigable: true, rooftopAccess: false, notes: 'Localizacao real pendente; colocacao procedural-fill coerente na fatia.' },
  { lotId: 'lote-17', name: 'Lote 17', kind: 'residential', geoStatus: 'pending', placementProvenance: 'procedural-fill', center: { x: 190, z: 142 }, width: 22, depth: 12, facing: 'north', navigable: true, rooftopAccess: false, notes: 'Localizacao real pendente; colocacao procedural-fill coerente na fatia.' },
  { lotId: 'lote-18', name: 'Lote 18', kind: 'residential', geoStatus: 'pending', placementProvenance: 'procedural-fill', center: { x: 190, z: 120 }, width: 22, depth: 12, facing: 'north', navigable: true, rooftopAccess: false, notes: 'Localizacao real pendente; colocacao procedural-fill coerente na fatia.' },
  { lotId: 'lote-19', name: 'Lote 19', kind: 'residential', geoStatus: 'pending', placementProvenance: 'procedural-fill', center: { x: 190, z: 86 }, width: 22, depth: 12, facing: 'north', navigable: true, rooftopAccess: false, notes: 'Localizacao real pendente; colocacao procedural-fill coerente na fatia.' },
  { lotId: 'lote-20', name: 'Lote 20', kind: 'residential', geoStatus: 'pending', placementProvenance: 'procedural-fill', center: { x: 190, z: 60 }, width: 22, depth: 12, facing: 'north', navigable: true, rooftopAccess: false, notes: 'Localizacao real pendente; colocacao procedural-fill coerente na fatia.' },
  { lotId: 'lote-21', name: 'Lote 21', kind: 'residential', geoStatus: 'pending', placementProvenance: 'procedural-fill', center: { x: 190, z: 14 }, width: 22, depth: 12, facing: 'north', navigable: true, rooftopAccess: false, notes: 'Localizacao real pendente; colocacao procedural-fill coerente na fatia.' },
  { lotId: 'lote-22', name: 'Lote 22', kind: 'residential', geoStatus: 'pending', placementProvenance: 'procedural-fill', center: { x: 218, z: -34 }, width: 22, depth: 12, facing: 'north', navigable: true, rooftopAccess: false, notes: 'Localizacao real pendente; colocacao procedural-fill coerente na fatia.' },

  { lotId: 'lote-23-lote-sujo', name: 'Lote 23 - Lote Sujo', kind: 'empty-lot', geoStatus: 'pending', placementProvenance: 'procedural-fill', center: { x: -62, z: 142 }, width: 26, depth: 18, facing: 'south', navigable: true, rooftopAccess: false, notes: 'Lote Sujo: terreno vazio (sem edificio convencional). Localizacao real pendente; colocacao procedural-fill.' },
  { lotId: 'lote-24-lote-sujo', name: 'Lote 24 - Lote Sujo', kind: 'empty-lot', geoStatus: 'pending', placementProvenance: 'procedural-fill', center: { x: 98, z: 138 }, width: 28, depth: 20, facing: 'south', navigable: true, rooftopAccess: false, notes: 'Lote Sujo: terreno vazio (sem edificio convencional). Localizacao real pendente; colocacao procedural-fill.' },
];

export const LANDMARK_WORLD_PLACEMENTS: readonly LandmarkWorldPlacement[] = [
  { id: 'igreja-metodista-redentor-do-prenda', name: 'Igreja Metodista da Redentor do Prenda', kind: 'religion', geoStatus: 'pending', placementProvenance: 'procedural-fill', center: { x: 132, z: -104 }, width: 20, depth: 14, facing: 'south', navigable: true, notes: 'Nome preservado; localizacao real pendente; representacao procedural-fill.' },
  { id: 'posto-15', name: 'Posto 15', kind: 'reference', geoStatus: 'pending', placementProvenance: 'procedural-fill', center: { x: -26, z: -150 }, width: 10, depth: 8, facing: 'south', navigable: true, notes: 'Referencia local; localizacao real pendente; representacao procedural-fill.' },
  { id: 'rua-do-pedrofo', name: 'Rua do Pedrofo', kind: 'street', geoStatus: 'pending', placementProvenance: 'procedural-fill', center: { x: -70, z: 120 }, width: 80, depth: 6, facing: 'south', navigable: true, notes: 'Nome preservado; tracado real pendente; via jogavel procedural-fill.' },
  { id: 'banga-somu', name: 'Banga Somu', kind: 'public-space', geoStatus: 'pending', placementProvenance: 'procedural-fill', center: { x: -10, z: 134 }, width: 42, depth: 28, facing: 'south', navigable: true, notes: 'Tambem referido como Bangacomo; localizacao real pendente; praca/mercado procedural-fill.' },
  { id: 'paixao', name: 'Paixao', kind: 'reference', geoStatus: 'pending', placementProvenance: 'procedural-fill', center: { x: 68, z: 120 }, width: 10, depth: 8, facing: 'south', navigable: true, notes: 'Referencia local; localizacao real pendente; representacao procedural-fill.' },
  { id: 'cantina-mamadu', name: 'Cantina Mamadu', kind: 'commerce', geoStatus: 'pending', placementProvenance: 'procedural-fill', center: { x: -10, z: 114 }, width: 9, depth: 7, facing: 'north', navigable: true, notes: 'Comercio local procedural-fill integrado ao espaco Banga Somu.' },
];

export function lotPlacementRect(p: LotWorldPlacement): Rect {
  const swap = p.facing === 'east' || p.facing === 'west';
  const hx = (swap ? p.depth : p.width) / 2;
  const hz = (swap ? p.width : p.depth) / 2;
  return { minX: p.center.x - hx, maxX: p.center.x + hx, minZ: p.center.z - hz, maxZ: p.center.z + hz };
}
