import type { SeatPoint } from '../systems/SeatSystem';

export type NPCActivityPointType = 'bench' | 'plaza' | 'commerce' | 'street' | 'work';

export interface NPCActivityPoint {
  readonly id: string;
  readonly type: NPCActivityPointType;
  readonly x: number;
  readonly z: number;
  readonly facingYaw: number;
  readonly radius: number;
  readonly capacity: number;
  readonly allowed: readonly ('phone' | 'reading' | 'resting' | 'observing' | 'eating_drinking' | 'working')[];
  readonly label?: string;
  readonly seatId?: string;
}

export class NPCActivityPointRegistry {
  private readonly occupants = new Map<string, Set<string>>();

  public isAvailable(point: NPCActivityPoint): boolean {
    const set = this.occupants.get(point.id);
    return (set?.size ?? 0) < point.capacity;
  }

  public occupy(pointId: string, npcId: string, capacity = 1): boolean {
    const set = this.occupants.get(pointId) ?? new Set<string>();
    if (set.has(npcId)) return true;
    if (set.size >= capacity) return false;
    set.add(npcId);
    this.occupants.set(pointId, set);
    return true;
  }

  public vacate(pointId: string, npcId: string): void {
    const set = this.occupants.get(pointId);
    if (!set) return;
    set.delete(npcId);
    if (set.size === 0) this.occupants.delete(pointId);
  }

  public clear(): void {
    this.occupants.clear();
  }

  public getOccupantCount(pointId: string): number {
    return this.occupants.get(pointId)?.size ?? 0;
  }
}

export function buildBenchActivityPoints(seats: readonly SeatPoint[]): NPCActivityPoint[] {
  return seats.map((s) => ({
    id: `activity-${s.id}`,
    type: 'bench' as const,
    x: s.x,
    z: s.z,
    facingYaw: s.yaw,
    radius: s.radius,
    capacity: 1,
    allowed: ['resting'] as const,
    label: s.label,
    seatId: s.id,
  }));
}

export const PRENDA_ACTIVITY_POINTS: readonly Omit<NPCActivityPoint, 'seatId'>[] = [
  { id: 'act-praca-1', type: 'plaza', x: -10, z: 18, facingYaw: 0, radius: 1.2, capacity: 1, allowed: ['phone', 'reading', 'observing'], label: 'Largo do Prenda' },
  { id: 'act-praca-2', type: 'plaza', x: -22, z: 8, facingYaw: Math.PI * 0.3, radius: 1.2, capacity: 1, allowed: ['phone', 'observing'], label: 'Largo do Prenda' },
  { id: 'act-praca-3', type: 'plaza', x: -2, z: 10, facingYaw: Math.PI, radius: 1.2, capacity: 1, allowed: ['reading', 'observing'], label: 'Largo do Prenda' },
  { id: 'act-banga-1', type: 'commerce', x: -18, z: 142, facingYaw: Math.PI / 2, radius: 1.2, capacity: 1, allowed: ['observing', 'eating_drinking', 'phone'], label: 'Banga Somu' },
  { id: 'act-banga-2', type: 'commerce', x: 2, z: 140, facingYaw: -Math.PI / 2, radius: 1.2, capacity: 1, allowed: ['observing', 'eating_drinking'], label: 'Banga Somu' },
  { id: 'act-cantina-1', type: 'commerce', x: -4, z: 102, facingYaw: Math.PI, radius: 1.2, capacity: 1, allowed: ['observing', 'eating_drinking', 'phone'], label: 'Cantina Mamadu' },
  { id: 'act-cantina-2', type: 'commerce', x: -16, z: 102, facingYaw: Math.PI, radius: 1.2, capacity: 1, allowed: ['observing', 'eating_drinking'], label: 'Cantina Mamadu' },
  { id: 'act-work-cantina', type: 'work', x: -10, z: 109.5, facingYaw: Math.PI, radius: 1.0, capacity: 1, allowed: ['working'], label: 'Cantina Mamadu' },
  { id: 'act-work-banga', type: 'work', x: -22.5, z: 126, facingYaw: Math.PI / 2, radius: 1.0, capacity: 1, allowed: ['working'], label: 'Banga Somu' },
  { id: 'act-street-1', type: 'street', x: -52, z: 20, facingYaw: 0, radius: 1.2, capacity: 1, allowed: ['phone', 'observing'], label: 'Rua dos Sertanejos' },
  { id: 'act-street-2', type: 'street', x: 120, z: -56, facingYaw: Math.PI, radius: 1.2, capacity: 1, allowed: ['phone', 'observing'], label: 'Rua do Lote 11' },
];
