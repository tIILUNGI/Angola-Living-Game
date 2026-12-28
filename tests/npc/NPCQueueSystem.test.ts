import { describe, expect, it } from 'vitest';
import { NPCQueueSystem, type QueueServicePoint } from '../../src/npc/NPCQueueSystem';

function makeGrid(walkable = true) {
  return {
    isWalkableWorld: (_x: number, _z: number) => walkable,
    findNearestWalkable: (x: number, z: number) => ({ x, z }),
  } as any;
}

const point: QueueServicePoint = {
  id: 'cantina',
  label: 'Cantina',
  serviceX: 0,
  serviceZ: 0,
  faceX: 0,
  faceZ: 1,
  queueDirX: 0,
  queueDirZ: -1,
  spacing: 1,
  maxSlots: 3,
  serviceSecondsMin: 2,
  serviceSecondsMax: 2,
  roleBias: ['customer'],
};

describe('NPCQueueSystem', () => {
  it('assigns physical slots in order and advances when front leaves', () => {
    const q = new NPCQueueSystem([point], makeGrid(true));
    const a = q.join('cantina', 'npc-a');
    const b = q.join('cantina', 'npc-b');
    const c = q.join('cantina', 'npc-c');
    expect(a?.slotIndex).toBe(0);
    expect(b?.slotIndex).toBe(1);
    expect(c?.slotIndex).toBe(2);
    expect(a?.x).toBeCloseTo(0);
    expect(a?.z).toBeCloseTo(0);
    expect(b?.z).toBeCloseTo(-1);
    expect(c?.z).toBeCloseTo(-2);

    // front is being served
    expect(q.isServing('npc-a')).toBe(true);
    expect(q.isServing('npc-b')).toBe(false);

    // finish service by advancing time
    q.update(2.1);
    expect(q.hasQueue('npc-a')).toBe(false);
    expect(q.hasQueue('npc-b')).toBe(true);
    expect(q.getSlotIndex('npc-b')).toBe(0);
    expect(q.isServing('npc-b')).toBe(true);
    const b2 = q.getAssignment('npc-b');
    expect(b2?.z).toBeCloseTo(0);
  });

  it('respects capacity and rejects when full', () => {
    const q = new NPCQueueSystem([point], makeGrid(true));
    expect(q.join('cantina', 'a')).not.toBeNull();
    expect(q.join('cantina', 'b')).not.toBeNull();
    expect(q.join('cantina', 'c')).not.toBeNull();
    expect(q.canJoin('cantina')).toBe(false);
    expect(q.join('cantina', 'd')).toBeNull();
    expect(q.getQueueLength('cantina')).toBe(3);
  });

  it('removes members and compacts slots', () => {
    const q = new NPCQueueSystem([point], makeGrid(true));
    q.join('cantina', 'a');
    q.join('cantina', 'b');
    q.join('cantina', 'c');
    q.leave('b');
    expect(q.getQueueLength('cantina')).toBe(2);
    expect(q.getSlotIndex('c')).toBe(1);
    expect(q.hasQueue('b')).toBe(false);
  });

  it('clear removes all queue state', () => {
    const q = new NPCQueueSystem([point], makeGrid(true));
    q.join('cantina', 'a');
    q.join('cantina', 'b');
    q.clear();
    expect(q.getQueueLength('cantina')).toBe(0);
    expect(q.hasQueue('a')).toBe(false);
  });
});
