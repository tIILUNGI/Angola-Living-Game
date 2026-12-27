import { canEnterBuilding } from '../access/BuildingAccess';
import type { ActivePrompt, InteractionPoint } from './InteractionTypes';

export interface InteractionState {
  readonly prompt: ActivePrompt | null;
  readonly nearest: InteractionPoint | null;
}

export class InteractionController {
  private points: readonly InteractionPoint[] = [];
  private activeInteriorId: string | null = null;

  public setPoints(points: readonly InteractionPoint[]): void {
    this.points = points;
  }

  public setActiveInterior(interiorId: string | null): void {
    this.activeInteriorId = interiorId;
  }

  public getActiveInteriorId(): string | null {
    return this.activeInteriorId;
  }

  public update(playerX: number, playerZ: number): InteractionState {
    // When inside an interior, interaction is handled by interior exit points.
    let nearest: InteractionPoint | null = null;
    let nearestDist = Infinity;
    for (const point of this.points) {
      if (this.activeInteriorId && point.interiorId !== this.activeInteriorId) {
        // only exit point for active interior matters
        continue;
      }
      if (!this.activeInteriorId && point.interiorId === '__exit__') {
        continue;
      }
      const dx = playerX - point.x;
      const dz = playerZ - point.z;
      const d = Math.hypot(dx, dz);
      if (d <= point.radius && d < nearestDist) {
        nearest = point;
        nearestDist = d;
      }
    }

    if (!nearest) return { prompt: null, nearest: null };

    if (this.activeInteriorId) {
      return {
        nearest,
        prompt: { pointId: nearest.id, text: 'E — Sair', allowed: true },
      };
    }

    const decision = canEnterBuilding(nearest.access);
    return {
      nearest,
      prompt: {
        pointId: nearest.id,
        text: decision.allowed ? `E — ${nearest.label}` : `E — ${nearest.label}`,
        allowed: decision.allowed,
        reason: decision.allowed ? undefined : decision.reason,
      },
    };
  }

  /** Returns the point to act on when E is pressed, or null. */
  public tryInteract(playerX: number, playerZ: number): { point: InteractionPoint; kind: 'enter' | 'exit' | 'denied'; reason?: string } | null {
    const state = this.update(playerX, playerZ);
    if (!state.nearest || !state.prompt) return null;
    if (this.activeInteriorId) {
      return { point: state.nearest, kind: 'exit' };
    }
    const decision = canEnterBuilding(state.nearest.access);
    if (!decision.allowed) {
      return { point: state.nearest, kind: 'denied', reason: decision.reason };
    }
    return { point: state.nearest, kind: 'enter' };
  }
}
