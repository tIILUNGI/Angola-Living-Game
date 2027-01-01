export interface SeatPoint {
  readonly id: string;
  readonly label: string;
  readonly x: number;
  readonly z: number;
  /** Walkable surface height under the seat (defaults to 0 for legacy points). */
  readonly y?: number;
  readonly yaw: number; // facing direction while seated
  readonly radius: number;
  /** Where player stands up (world coords). */
  readonly standX: number;
  readonly standZ: number;
  /** Walkable surface height under the stand point (defaults to 0). */
  readonly standY?: number;
  readonly standYaw: number;
}

export interface SeatBenchSource {
  readonly x: number;
  readonly z: number;
  readonly rotation: number;
}

/**
 * Builds seat points from bench definitions. The seated pose faces the bench
 * front (local +Z = (sin(rotation), cos(rotation))) and the stand point sits
 * 0.95 m in front of the seat, clear of the bench collider.
 */
export function buildSeatPoints(
  benches: readonly SeatBenchSource[],
  groundHeightAt: (x: number, z: number) => number = () => 0,
  idPrefix = 'bench',
): SeatPoint[] {
  return benches.map((b, i): SeatPoint => {
    const forwardX = Math.sin(b.rotation);
    const forwardZ = Math.cos(b.rotation);
    const standX = b.x + forwardX * 0.95;
    const standZ = b.z + forwardZ * 0.95;
    return {
      id: `${idPrefix}-${i + 1}`,
      label: 'Sentar',
      x: b.x,
      z: b.z,
      y: groundHeightAt(b.x, b.z),
      yaw: b.rotation,
      radius: 1.15,
      standX,
      standZ,
      standY: groundHeightAt(standX, standZ),
      standYaw: b.rotation,
    };
  });
}

export interface SeatOccupant {
  readonly kind: 'player' | 'npc';
  readonly id: string;
}

export interface SeatState {
  readonly seated: boolean;
  readonly seatId: string | null;
  readonly occupant: SeatOccupant | null;
}

/** Simple seat reservation contract for future NPCs. */
export class SeatRegistry {
  private readonly occupants = new Map<string, SeatOccupant>();

  isOccupied(seatId: string): boolean { return this.occupants.has(seatId); }
  getOccupant(seatId: string): SeatOccupant | undefined { return this.occupants.get(seatId); }
  occupy(seatId: string, occupant: SeatOccupant): boolean {
    const current = this.occupants.get(seatId);
    if (current && current.id !== occupant.id) return false;
    this.occupants.set(seatId, occupant);
    return true;
  }
  vacate(seatId: string, occupantId: string): void {
    const current = this.occupants.get(seatId);
    if (current?.id === occupantId) this.occupants.delete(seatId);
  }
}

export class SeatController {
  private points: readonly SeatPoint[] = [];
  private active: { seat: SeatPoint; occupant: SeatOccupant } | null = null;
  private readonly registry: SeatRegistry;
  constructor(registry: SeatRegistry = new SeatRegistry()) {
    this.registry = registry;
  }

  getRegistry(): SeatRegistry { return this.registry; }
  setPoints(points: readonly SeatPoint[]): void { this.points = points; }
  getActive(): { seat: SeatPoint; occupant: SeatOccupant } | null { return this.active; }
  isSeated(): boolean { return this.active !== null; }

  getPrompt(playerX: number, playerZ: number): { seat: SeatPoint; text: string; canSit: boolean; reason?: string } | null {
    if (this.active) {
      return { seat: this.active.seat, text: 'E — Levantar', canSit: true };
    }
    let nearest: SeatPoint | null = null;
    let best = Infinity;
    for (const p of this.points) {
      const d = Math.hypot(playerX - p.x, playerZ - p.z);
      if (d <= p.radius && d < best) { nearest = p; best = d; }
    }
    if (!nearest) return null;
    const occupied = this.registry.isOccupied(nearest.id);
    return { seat: nearest, text: occupied ? 'Banco ocupado' : 'E — Sentar', canSit: !occupied, reason: occupied ? 'Este banco já está ocupado.' : undefined };
  }

  tryToggle(playerX: number, playerZ: number, playerId = 'player'): { kind: 'sat' | 'stood' | 'blocked'; seat: SeatPoint; reason?: string } | null {
    if (this.active) {
      const seat = this.active.seat;
      this.registry.vacate(seat.id, this.active.occupant.id);
      this.active = null;
      return { kind: 'stood', seat };
    }
    const prompt = this.getPrompt(playerX, playerZ);
    if (!prompt) return null;
    if (!prompt.canSit) return { kind: 'blocked', seat: prompt.seat, reason: prompt.reason };
    const occupant: SeatOccupant = { kind: 'player', id: playerId };
    if (!this.registry.occupy(prompt.seat.id, occupant)) return { kind: 'blocked', seat: prompt.seat, reason: 'Este banco já está ocupado.' };
    this.active = { seat: prompt.seat, occupant };
    return { kind: 'sat', seat: prompt.seat };
  }
}
