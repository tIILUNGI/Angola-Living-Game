import type { NavPoint, NavigationStatus } from '../../navigation/NavigationTypes';

export const ELEVATED_NAVIGATION_NOTICE =
  'Estás num piso elevado (terraço). A navegação 2D só funciona ao nível da rua — desce ao rés-do-chão para definir um destino.';

export const DEFAULT_DESTINATION_NAME = 'Destino';

export interface MapInfoInput {
  /** Interior currently loaded (navigation unavailable). */
  readonly interiorName?: string | null;
  /** True while the player stands on an elevated surface. */
  readonly elevated?: boolean;
  /** One-shot message (e.g. click on a pending lot) that takes priority over the nav summary. */
  readonly notice?: string | null;
  /** Optional line describing the selected access. */
  readonly accessLine?: string;
  readonly destination: NavPoint | null;
  readonly destinationLabel?: string | null;
  readonly adjusted?: boolean;
  readonly status: NavigationStatus;
  readonly playerX: number;
  readonly playerZ: number;
  /** Remaining route length in metres (from NavigationController). */
  readonly remainingDistance?: number;
}

/**
 * Text shown in the expanded map's navigation panel. Pure function so the
 * wording (remaining distance, arrival, no route, elevated floor) is testable
 * without a DOM.
 */
export function formatMapNavigationInfo(input: MapInfoInput): string {
  if (input.interiorName) {
    return `Estás dentro de: ${input.interiorName}. A navegação exterior fica indisponível até saíres do edifício.`;
  }
  if (input.elevated) {
    return ELEVATED_NAVIGATION_NOTICE;
  }
  if (input.notice) {
    return input.notice;
  }
  const accessLine = input.accessLine ?? '';
  const prefix = accessLine ? `${accessLine} ` : '';
  if (!input.destination) {
    return accessLine || 'Sem destino selecionado.';
  }
  const label = input.destinationLabel?.trim() || DEFAULT_DESTINATION_NAME;
  if (input.status === 'blocked') {
    return `${prefix}Sem rota pedonal até ${label}: o destino fica fora da zona navegável ou está bloqueado por obstáculos.`;
  }
  if (input.status === 'arrived') {
    return `${prefix}Chegaste a ${label}.`;
  }
  if (input.status === 'active') {
    const remaining = input.remainingDistance
      ?? Math.hypot(input.destination.x - input.playerX, input.destination.z - input.playerZ);
    const adjusted = input.adjusted ? ' Destino ajustado para o ponto navegável mais próximo.' : '';
    return `${prefix}${label} — segue a linha azul no mapa. Distância restante: ${Math.max(0, Math.round(remaining))} m.${adjusted}`;
  }
  return `${prefix}Destino selecionado: ${label}.`;
}
