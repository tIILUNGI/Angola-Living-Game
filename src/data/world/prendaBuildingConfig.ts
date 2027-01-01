/**
 * Stage 3.4.1 - building access/rooftop configuration.
 * Rooftop access is explicit per building; default is closed.
 */
export interface BuildingAccessConfig {
  readonly buildingId: string;
  readonly rooftopAccess: boolean;
  readonly publicInterior: boolean;
  readonly notes?: string;
}

export const BUILDING_ACCESS_CONFIG: readonly BuildingAccessConfig[] = [
  { buildingId: 'minha-casa', rooftopAccess: false, publicInterior: true, notes: 'Casa do jogador (interior implementado).' },
  { buildingId: 'supermercado-arreiou-prenda', rooftopAccess: false, publicInterior: true, notes: 'Supermercado (interior implementado).' },
  { buildingId: 'lote-11-predio-cooperantes', rooftopAccess: true, publicInterior: false, notes: 'Predio dos Cooperantes: acesso a terraco previsto (Fase 3.4.6).' },
];

export function getBuildingAccessConfig(buildingId: string): BuildingAccessConfig | undefined {
  return BUILDING_ACCESS_CONFIG.find((c) => c.buildingId === buildingId);
}
