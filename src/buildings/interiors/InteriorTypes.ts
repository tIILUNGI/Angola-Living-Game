export interface InteriorSpawn {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
}

export type InteriorInteractionKind = 'exit' | 'wardrobe' | 'rest' | 'info' | 'shop';

/** Data-driven interior interaction point in interior local coordinates. */
export interface InteriorInteractionDefinition {
  readonly id: string;
  readonly kind: InteriorInteractionKind;
  /** Prompt text, e.g. "E — Abrir guarda-roupa". */
  readonly prompt: string;
  readonly x: number;
  readonly z: number;
  readonly radius: number;
  /** Optional feedback shown after interacting (rest/info). */
  readonly message?: string;
  /** Optional feedback duration in milliseconds. */
  readonly durationMs?: number;
}

export interface InteriorDefinition {
  readonly id: string;
  readonly name: string;
  /** Local-space spawn when entering. */
  readonly entrySpawn: InteriorSpawn;
  /** Interactions available inside; at least one must be an exit. */
  readonly interactions: readonly InteriorInteractionDefinition[];
  /** Build function name/kind for runtime. */
  readonly kind: 'supermarket' | 'player-house' | 'cantina' | 'terrace';
}

/** Returns the exit interaction of an interior definition. */
export function getExitInteraction(def: InteriorDefinition): InteriorInteractionDefinition {
  const exit = def.interactions.find((interaction) => interaction.kind === 'exit');
  if (!exit) {
    throw new Error(`Interior sem interação de saída: ${def.id}`);
  }
  return exit;
}

/**
 * Resolves the nearest interaction inside its radius. Ties are broken by
 * distance, so overlapping trigger areas remain deterministic.
 */
export function findNearestInteriorInteraction(
  def: InteriorDefinition,
  x: number,
  z: number,
): InteriorInteractionDefinition | null {
  let best: InteriorInteractionDefinition | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const interaction of def.interactions) {
    const distance = Math.hypot(x - interaction.x, z - interaction.z);
    if (distance <= interaction.radius && distance < bestDistance) {
      best = interaction;
      bestDistance = distance;
    }
  }
  return best;
}
