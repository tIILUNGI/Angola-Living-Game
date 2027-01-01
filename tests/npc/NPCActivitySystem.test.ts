import { describe, expect, it } from 'vitest';
import { Group } from 'three';
import { NPCActivityPointRegistry, buildBenchActivityPoints } from '../../src/npc/NPCActivityPoints';
import { NPCManager } from '../../src/npc/NPCManager';
import { StaticCollisionWorld } from '../../src/physics/StaticCollisionWorld';
import { NavigationGrid } from '../../src/navigation/NavigationGrid';
import { DEFAULT_NAVIGATION_CONFIGURATION } from '../../src/navigation/NavigationConfiguration';
import { SeatRegistry } from '../../src/systems/SeatSystem';
import type { NPCDefinition } from '../../src/npc/NPCTypes';

function makeWorldAndGrid() {
  const world = new StaticCollisionWorld({ halfExtent: 40, groundY: 0 });
  const grid = new NavigationGrid({ halfExtent: 40, boxes: world.getBoxes(), circles: world.getCircles(), config: DEFAULT_NAVIGATION_CONFIGURATION });
  return { world, grid };
}

function def(id: string, x = 0, z = 0): NPCDefinition {
  return {
    id, name: id, role: 'resident',
    spawn: { id: 's-'+id, name: 't', x, z, facingYaw: 0, wanderRadius: 6, canSit: true },
    appearance: { skinColor: 0x8a6248, shirtColor: 0x445566, pantsColor: 0x334455, shoesColor: 0x222222, hairColor: 0x111111 },
    personality: { sociability: 0.5, movement: 0.2, talkativeness: 0.2, sitsOften: 0.9, commerceInterest: 0.1, curiosity: 0.8, individualActivityInterest: 0.9, restFrequency: 0.9 },
  };
}

describe('NPC activities', () => {
  it('activity point registry respects capacity', () => {
    const reg = new NPCActivityPointRegistry();
    const p = { id: 'p1', type: 'plaza' as const, x: 0, z: 0, facingYaw: 0, radius: 1, capacity: 1, allowed: ['phone'] as const };
    expect(reg.isAvailable(p)).toBe(true);
    expect(reg.occupy(p.id, 'npc1', p.capacity)).toBe(true);
    expect(reg.isAvailable(p)).toBe(false);
    expect(reg.occupy(p.id, 'npc2', p.capacity)).toBe(false);
    reg.vacate(p.id, 'npc1');
    expect(reg.isAvailable(p)).toBe(true);
  });

  it('builds bench activity points from seats', () => {
    const pts = buildBenchActivityPoints([{ id: 'bench-1', label: 'Sentar', x: 1, z: 2, yaw: 0, radius: 1, standX: 1, standZ: 3, standYaw: 0 }]);
    expect(pts[0].id).toBe('activity-bench-1');
    expect(pts[0].allowed).toContain('resting');
    expect(pts[0].seatId).toBe('bench-1');
  });

  it('NPC can start and finish an activity', () => {
    const { world, grid } = makeWorldAndGrid();
    const manager = new NPCManager({ parent: new Group(), world, grid, seatRegistry: new SeatRegistry(), seats: [], definitions: [def('a', 0, 0)] });
    const npc = manager.registry.get('a')!;
    expect(npc.canStartActivity()).toBe(true);
    const started = npc.beginActivity('phone', 'point-1', 2, 0);
    expect(started).toBe(true);
    expect(npc.getActivityKind()).toBe('phone');
    const ended = npc.tickActivity(2.1);
    expect(ended?.kind).toBe('phone');
    expect(npc.getActivityKind()).toBe(null);
    manager.dispose();
  });
});
