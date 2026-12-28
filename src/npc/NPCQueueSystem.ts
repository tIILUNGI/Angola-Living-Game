import type { NavigationGrid } from '../navigation/NavigationGrid';

export interface QueueServicePoint {
  readonly id: string;
  readonly label: string;
  /** World position of the service/attendant spot (front of queue). */
  readonly serviceX: number;
  readonly serviceZ: number;
  /** Direction customers should face when waiting/being served (toward attendant/stall). */
  readonly faceX: number;
  readonly faceZ: number;
  /** Direction queue extends backward from service spot (normalized internally). */
  readonly queueDirX: number;
  readonly queueDirZ: number;
  readonly spacing: number;
  readonly maxSlots: number;
  readonly serviceSecondsMin: number;
  readonly serviceSecondsMax: number;
  /** Optional role bias for who prefers this point. */
  readonly roleBias?: readonly string[];
  /** Zone name for debugging. */
  readonly zone?: string;
}

export interface QueueSlotAssignment {
  readonly pointId: string;
  readonly slotIndex: number;
  readonly x: number;
  readonly z: number;
  readonly faceX: number;
  readonly faceZ: number;
}

interface QueueMember {
  npcId: string;
  slotIndex: number;
  joinedAt: number;
}

interface QueueState {
  point: QueueServicePoint;
  members: QueueMember[]; // ordered by slotIndex
  servingNpcId: string | null;
  serviceUntil: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function len(x: number, z: number): number {
  return Math.hypot(x, z);
}

export class NPCQueueSystem {
  private readonly queues = new Map<string, QueueState>();
  private readonly byNpc = new Map<string, string>(); // npcId -> pointId
  private now = 0;

  private readonly grid: NavigationGrid;
  public constructor(points: readonly QueueServicePoint[], grid: NavigationGrid) {
    this.grid = grid;
    for (const p of points) {
      this.queues.set(p.id, { point: p, members: [], servingNpcId: null, serviceUntil: 0 });
    }
  }

  public update(dt: number): void {
    this.now += Math.max(0, dt);
    for (const q of this.queues.values()) {
      // release finished service
      if (q.servingNpcId && this.now >= q.serviceUntil) {
        this.leave(q.servingNpcId);
      }
      // ensure front is marked serving when present
      this.ensureServing(q);
    }
  }

  public getPoint(pointId: string): QueueServicePoint | null {
    return this.queues.get(pointId)?.point ?? null;
  }

  public getPoints(): readonly QueueServicePoint[] {
    return Array.from(this.queues.values()).map((q) => q.point);
  }

  public getAssignment(npcId: string): QueueSlotAssignment | null {
    const pointId = this.byNpc.get(npcId);
    if (!pointId) return null;
    const q = this.queues.get(pointId);
    if (!q) return null;
    const m = q.members.find((mm) => mm.npcId === npcId);
    if (!m) return null;
    return this.slotAssignment(q.point, m.slotIndex);
  }

  public getSlotIndex(npcId: string): number {
    const pointId = this.byNpc.get(npcId);
    if (!pointId) return -1;
    const q = this.queues.get(pointId);
    if (!q) return -1;
    return q.members.find((m) => m.npcId === npcId)?.slotIndex ?? -1;
  }

  public isServing(npcId: string): boolean {
    const pointId = this.byNpc.get(npcId);
    if (!pointId) return false;
    return this.queues.get(pointId)?.servingNpcId === npcId;
  }

  public hasQueue(npcId: string): boolean {
    return this.byNpc.has(npcId);
  }

  public canJoin(pointId: string): boolean {
    const q = this.queues.get(pointId);
    if (!q) return false;
    return q.members.length < q.point.maxSlots;
  }

  public join(pointId: string, npcId: string): QueueSlotAssignment | null {
    const q = this.queues.get(pointId);
    if (!q) return null;
    if (this.byNpc.has(npcId)) {
      const existing = this.getAssignment(npcId);
      if (existing && existing.pointId === pointId) return existing;
      this.leave(npcId);
    }
    if (q.members.length >= q.point.maxSlots) return null;
    const slotIndex = this.nextSlotIndex(q);
    q.members.push({ npcId, slotIndex, joinedAt: this.now });
    q.members.sort((a, b) => a.slotIndex - b.slotIndex);
    this.byNpc.set(npcId, pointId);
    this.ensureServing(q);
    return this.slotAssignment(q.point, slotIndex);
  }

  public leave(npcId: string): void {
    const pointId = this.byNpc.get(npcId);
    if (!pointId) return;
    const q = this.queues.get(pointId);
    this.byNpc.delete(npcId);
    if (!q) return;
    const wasServing = q.servingNpcId === npcId;
    q.members = q.members.filter((m) => m.npcId !== npcId);
    if (wasServing) {
      q.servingNpcId = null;
      q.serviceUntil = 0;
    }
    this.compact(q);
    this.ensureServing(q);
  }

  public getQueueLength(pointId: string): number {
    return this.queues.get(pointId)?.members.length ?? 0;
  }

  public clear(): void {
    for (const q of this.queues.values()) {
      q.members = [];
      q.servingNpcId = null;
      q.serviceUntil = 0;
    }
    this.byNpc.clear();
  }

  private nextSlotIndex(q: QueueState): number {
    const used = new Set(q.members.map((m) => m.slotIndex));
    for (let i = 0; i < q.point.maxSlots; i += 1) {
      if (!used.has(i)) return i;
    }
    return q.members.length;
  }

  private compact(q: QueueState): void {
    // Re-pack members to front (slot 0 is service) preserving order of arrival/slot
    q.members.sort((a, b) => a.slotIndex - b.slotIndex || a.joinedAt - b.joinedAt);
    q.members = q.members.map((m, idx) => ({ ...m, slotIndex: idx }));
  }

  private ensureServing(q: QueueState): void {
    if (q.members.length === 0) {
      q.servingNpcId = null;
      q.serviceUntil = 0;
      return;
    }
    q.members.sort((a, b) => a.slotIndex - b.slotIndex);
    const front = q.members[0];
    if (!front) return;
    if (q.servingNpcId === front.npcId) return;
    // Front slot reached service: start service timer when they become front.
    q.servingNpcId = front.npcId;
    const dur = q.point.serviceSecondsMin + (q.point.serviceSecondsMax - q.point.serviceSecondsMin) * this.pseudoRandom(front.npcId, q.point.id);
    q.serviceUntil = this.now + clamp(dur, 1.5, 12);
  }

  private pseudoRandom(npcId: string, pointId: string): number {
    let h = 2166136261;
    const s = `${npcId}|${pointId}|${Math.floor(this.now / 10)}`;
    for (let i = 0; i < s.length; i += 1) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return ((h >>> 0) % 1000) / 1000;
  }

  private slotAssignment(point: QueueServicePoint, slotIndex: number): QueueSlotAssignment {
    const d = len(point.queueDirX, point.queueDirZ) || 1;
    const dx = point.queueDirX / d;
    const dz = point.queueDirZ / d;
    let x = point.serviceX + dx * point.spacing * slotIndex;
    let z = point.serviceZ + dz * point.spacing * slotIndex;
    // keep slot on walkable area when possible
    if (!this.grid.isWalkableWorld(x, z)) {
      const near = this.grid.findNearestWalkable(x, z, 4);
      if (near) { x = near.x; z = near.z; }
    }
    return { pointId: point.id, slotIndex, x, z, faceX: point.faceX, faceZ: point.faceZ };
  }
}

export const PRENDA_QUEUE_POINTS: readonly QueueServicePoint[] = [
  {
    id: 'cantina-mamadu-front',
    label: 'Cantina Mamadu',
    serviceX: -10,
    serviceZ: 110.2,
    faceX: -10,
    faceZ: 114,
    queueDirX: 0,
    queueDirZ: -1,
    spacing: 0.85,
    maxSlots: 4,
    serviceSecondsMin: 3,
    serviceSecondsMax: 6,
    roleBias: ['customer', 'resident', 'worker', 'student'],
    zone: 'cantina',
  },
  {
    id: 'banga-somu-1',
    label: 'Banga Somu - Banca 1',
    serviceX: -21.5,
    serviceZ: 126,
    faceX: -24,
    faceZ: 126,
    queueDirX: 1,
    queueDirZ: 0,
    spacing: 0.85,
    maxSlots: 3,
    serviceSecondsMin: 2.5,
    serviceSecondsMax: 5,
    roleBias: ['customer', 'resident', 'visitor'],
    zone: 'banga-somu',
  },
  {
    id: 'banga-somu-2',
    label: 'Banga Somu - Banca 2',
    serviceX: -21.5,
    serviceZ: 134,
    faceX: -24,
    faceZ: 134,
    queueDirX: 1,
    queueDirZ: 0,
    spacing: 0.85,
    maxSlots: 3,
    serviceSecondsMin: 2.5,
    serviceSecondsMax: 5,
    roleBias: ['customer', 'resident', 'visitor'],
    zone: 'banga-somu',
  },
  {
    id: 'banga-somu-5',
    label: 'Banga Somu - Banca 5',
    serviceX: 1.5,
    serviceZ: 134,
    faceX: 4,
    faceZ: 134,
    queueDirX: -1,
    queueDirZ: 0,
    spacing: 0.85,
    maxSlots: 3,
    serviceSecondsMin: 2.5,
    serviceSecondsMax: 5,
    roleBias: ['customer', 'resident', 'student'],
    zone: 'banga-somu',
  },
];
