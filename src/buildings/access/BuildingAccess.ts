export type BuildingAccessKind = 'public' | 'private' | 'player-home';

export interface BuildingAccessRule {
  readonly id: string;
  readonly kind: BuildingAccessKind;
  /** Human label shown in prompts. */
  readonly label: string;
  /** Whether this building currently has an implemented interior. */
  readonly interiorImplemented: boolean;
}

export type AccessDecision =
  | { readonly allowed: true }
  | { readonly allowed: false; readonly reason: string };

export function canEnterBuilding(rule: BuildingAccessRule): AccessDecision {
  if (!rule.interiorImplemented) {
    return { allowed: false, reason: 'Este local ainda não está disponível.' };
  }
  if (rule.kind === 'private') {
    return { allowed: false, reason: 'Casa privada. Não podes entrar sem permissão.' };
  }
  return { allowed: true };
}
