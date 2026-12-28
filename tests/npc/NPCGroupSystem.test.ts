import { describe, expect, it } from 'vitest';
import { Group } from 'three';
import { NPCManager } from '../../src/npc/NPCManager';
import { StaticCollisionWorld } from '../../src/physics/StaticCollisionWorld';
import { NavigationGrid } from '../../src/navigation/NavigationGrid';
import { DEFAULT_NAVIGATION_CONFIGURATION } from '../../src/navigation/NavigationConfiguration';
import type { NPCDefinition } from '../../src/npc/NPCTypes';
import { SeatRegistry } from '../../src/systems/SeatSystem';

function makeWorldAndGrid() {
  const world = new StaticCollisionWorld({ halfExtent: 40, groundY: 0 });
  const grid = new NavigationGrid({
    halfExtent: 40,
    boxes: world.getBoxes(),
    circles: world.getCircles(),
    config: DEFAULT_NAVIGATION_CONFIGURATION,
  });
  return { world, grid };
}

function def(id: string, x: number, z: number): NPCDefinition {
  return {
    id,
    name: id,
    spawn: { id: 'spawn-' + id, name: 'test', x, z, facingYaw: 0, wanderRadius: 8 },
    appearance: { skinColor: 0x8a6248, shirtColor: 0x445566, pantsColor: 0x334455, shoesColor: 0x222222, hairColor: 0x111111 },
    role: 'resident',
  };
}

describe('NPC groups', () => {
  it('forms walking groups and keeps members following leader', () => {
    const { world, grid } = makeWorldAndGrid();
    const parent = new Group();
    const manager = new NPCManager({
      parent,
      world,
      grid,
      seatRegistry: new SeatRegistry(),
      seats: [],
      config: { activeRadius: 100, sleepRadius: 200 },
      definitions: [def('a', 0, 0), def('b', 1.8, 0.2), def('c', -1.6, 0.4)],
    });

    // run until a group forms or timeout
    let formed = false;
    for (let i = 0; i < 240; i += 1) {
      manager.update(0.25, { x: 0, z: 0 });
      const grouped = manager.registry.list().filter((n) => n.getGroupId());
      if (grouped.length >= 2) { formed = true; break; }
    }
    expect(formed).toBe(true);

    const grouped = manager.registry.list().filter((n) => n.getGroupId());
    const leader = grouped.find((n) => n.isGroupLeader());
    expect(leader).toBeTruthy();
    // followers should not be too far after some updates
    for (let i = 0; i < 40; i += 1) manager.update(0.25, { x: 0, z: 0 });
    const leaderAfter = manager.registry.list().find((n) => n.isGroupLeader());
    if (leaderAfter) {
      for (const m of manager.registry.list().filter((n) => n.isGroupFollower())) {
        const d = Math.hypot(m.getPosition().x - leaderAfter.getPosition().x, m.getPosition().z - leaderAfter.getPosition().z);
        expect(d).toBeLessThan(10);
      }
    }

    manager.dispose();
  });
});
