import { BUILDINGS } from '../../data/world/prenda';
import type { BuildingDefinition } from '../../environment/buildings/BuildingDefinitions';
import { findBuilding, resolveBuildingExterior } from '../../environment/buildings/BuildingEntrance';
import { LOTE11_ROOFTOP } from '../../world/properties/Lote11Rooftop';
import { createPlayerHomeInteraction } from '../../world/properties/PlayerHome';
import { createSupermarketInteraction } from '../../world/properties/PublicBuildings';
import { createCantinaInteraction } from '../../world/properties/CantinaMamadou';

/**
 * Player-facing classification of a building's real access.
 *
 * - `interior-access`: has an implemented, enterable interior (real interaction).
 * - `rooftop-access`: has a real accessible rooftop/terrace (Lote 11).
 * - `accessible`: publicly accessible without a separate interior/rooftop state.
 * - `landmark`: named reference building without player access.
 * - `restricted`: no implemented access (private/procedural buildings).
 *
 * The catalog is derived from the gameplay interaction points and the real
 * rooftop configuration, so it can never advertise an access that does not
 * exist in the game.
 */
export type BuildingAccessClass =
  | 'accessible'
  | 'rooftop-access'
  | 'interior-access'
  | 'restricted'
  | 'landmark';

export const BUILDING_ACCESS_LABEL: Readonly<Record<BuildingAccessClass, string>> = {
  accessible: 'Acesso público',
  'rooftop-access': 'Terraço acessível',
  'interior-access': 'Interior acessível',
  restricted: 'Sem acesso',
  landmark: 'Marco de referência',
};

export const BUILDING_ACCESS_SHORT: Readonly<Record<BuildingAccessClass, string>> = {
  accessible: 'Acesso',
  'rooftop-access': 'Terraço',
  'interior-access': 'Interior',
  restricted: 'Restrito',
  landmark: 'Marco',
};

export const BUILDING_ACCESS_COLOR: Readonly<Record<BuildingAccessClass, string>> = {
  accessible: '#62b6ff',
  'rooftop-access': '#f2c14e',
  'interior-access': '#7fd18a',
  restricted: '#6c665d',
  landmark: '#d99a5b',
};

export type AccessibleClass = Exclude<BuildingAccessClass, 'restricted'>;

export interface BuildingAccessEntry {
  readonly id: string;
  readonly buildingId: string;
  readonly name: string;
  readonly accessClass: AccessibleClass;
  readonly accessLabel: string;
  /** Short human explanation shown in the map and world indicator tooltips. */
  readonly detail: string;
  /** World anchor of the door/entrance/stairs (interaction point or stair base). */
  readonly x: number;
  readonly z: number;
  readonly y: number;
  /** Building centre (used by the map to highlight the whole footprint). */
  readonly buildingX: number;
  readonly buildingZ: number;
  readonly interiorId?: string;
  /** Whether the anchor can be used as a walking destination on the map. */
  readonly navigable: boolean;
}

export interface BuildingAccessSource {
  readonly id: string;
  readonly buildingId: string;
  readonly accessClass: AccessibleClass;
  readonly detail: string;
  readonly x: number;
  readonly z: number;
  readonly y?: number;
  readonly interiorId?: string;
  readonly navigable?: boolean;
}

export interface BuildingAccessCatalog {
  /** Non-restricted entries (interiors, rooftop, landmarks) with real anchors. */
  readonly entries: readonly BuildingAccessEntry[];
  readonly byBuildingId: ReadonlyMap<string, BuildingAccessEntry>;
  readonly byId: ReadonlyMap<string, BuildingAccessEntry>;
}

function requireBuilding(buildings: readonly BuildingDefinition[], id: string): BuildingDefinition {
  return findBuilding(buildings, id);
}

/** Builds the catalog from building definitions and real gameplay access sources. */
export function buildBuildingAccessCatalog(
  buildings: readonly BuildingDefinition[],
  sources: readonly BuildingAccessSource[],
): BuildingAccessCatalog {
  const entries: BuildingAccessEntry[] = [];
  const byBuildingId = new Map<string, BuildingAccessEntry>();
  const byId = new Map<string, BuildingAccessEntry>();
  for (const source of sources) {
    let building: BuildingDefinition;
    try {
      building = requireBuilding(buildings, source.buildingId);
    } catch {
      continue; // source points at a building that is not built: never invent access
    }
    const entry: BuildingAccessEntry = {
      id: source.id,
      buildingId: building.id,
      name: building.name,
      accessClass: source.accessClass,
      accessLabel: BUILDING_ACCESS_LABEL[source.accessClass],
      detail: source.detail,
      x: source.x,
      z: source.z,
      y: source.y ?? 0,
      buildingX: building.center.x,
      buildingZ: building.center.z,
      interiorId: source.interiorId,
      navigable: source.navigable ?? true,
    };
    entries.push(entry);
    byBuildingId.set(building.id, entry);
    byId.set(entry.id, entry);
  }
  return { entries, byBuildingId, byId };
}

export function getBuildingAccessClass(
  catalog: BuildingAccessCatalog,
  buildingId: string,
): BuildingAccessClass {
  return catalog.byBuildingId.get(buildingId)?.accessClass ?? 'restricted';
}

/**
 * Real access audit for the current Prenda slice:
 * - Minha Casa, Supermercado Arreiou Prenda and Cantina Mamadu are enterable
 *   (their exterior interaction points are the single source of truth).
 * - Lote 11 (Prédio dos Cooperantes) is the first and only building with a
 *   real accessible rooftop (world-integrated deck + staircase).
 * - Hospital do Prenda and Mesquita do Prenda are reference landmarks with no
 *   player access (classified `landmark`, not `accessible`).
 */
export function createPrendaAccessSources(buildings: readonly BuildingDefinition[] = BUILDINGS): BuildingAccessSource[] {
  const home = createPlayerHomeInteraction();
  const market = createSupermarketInteraction();
  const cantina = createCantinaInteraction();

  const landmark = (buildingId: string, detail: string): BuildingAccessSource => {
    const building = requireBuilding(buildings, buildingId);
    const exterior = resolveBuildingExterior(building);
    return {
      id: `access-${buildingId}`,
      buildingId,
      accessClass: 'landmark',
      detail,
      x: exterior.door.x,
      z: exterior.door.z,
      navigable: true,
    };
  };

  return [
    {
      id: 'access-minha-casa',
      buildingId: 'minha-casa',
      accessClass: 'interior-access',
      detail: 'Porta principal · interior explorável (casa do jogador)',
      x: home.x,
      z: home.z,
      interiorId: home.interiorId,
    },
    {
      id: 'access-supermercado-arreiou-prenda',
      buildingId: 'supermercado-arreiou-prenda',
      accessClass: 'interior-access',
      detail: 'Porta principal · interior explorável (supermercado)',
      x: market.x,
      z: market.z,
      interiorId: market.interiorId,
    },
    {
      id: 'access-cantina-mamadu',
      buildingId: 'cantina-mamadu',
      accessClass: 'interior-access',
      detail: 'Porta principal · interior explorável e balcão de compras',
      x: cantina.x,
      z: cantina.z,
      interiorId: cantina.interiorId,
    },
    {
      id: 'access-lote-11-terraco',
      buildingId: 'lote-11-predio-cooperantes',
      accessClass: 'rooftop-access',
      detail: 'Terraço acessível por escadas · 1.º edifício com terraço',
      x: LOTE11_ROOFTOP.stairX,
      z: LOTE11_ROOFTOP.stairZ,
      y: 0,
    },
    landmark('hospital-do-prenda', 'Edifício de referência · sem acesso ao interior'),
    landmark('mesquita-do-prenda', 'Edifício de referência · sem acesso ao interior'),
  ];
}

export const BUILDING_ACCESS_CATALOG: BuildingAccessCatalog = buildBuildingAccessCatalog(
  BUILDINGS,
  createPrendaAccessSources(BUILDINGS),
);

/** First building with a confirmed accessible rooftop (Lote 11). */
export const FIRST_ROOFTOP_BUILDING_ID = 'lote-11-predio-cooperantes';
