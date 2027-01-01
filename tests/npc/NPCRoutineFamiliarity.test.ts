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
  const grid = new NavigationGrid({ halfExtent: 40, boxes: world.getBoxes(), circles: world.getCircles(), config: DEFAULT_NAVIGATION_CONFIGURATION });
  return { world, grid };
}

function def(id: string): NPCDefinition {
  return {
    id, name: id, role: 'vendor',
    spawn: { id: 's-'+id, name: 't', x: 0, z: 0, facingYaw: 0, wanderRadius: 8 },
    appearance: { skinColor: 0x8a6248, shirtColor: 0x445566, pantsColor: 0x334455, shoesColor: 0x222222, hairColor: 0x111111 },
  };
}

describe('NPC routine/familiarity', () => {
  it('tracks familiarity between NPCs/player', () => {
    const { world, grid } = makeWorldAndGrid();
    const manager = new NPCManager({ parent: new Group(), world, grid, seatRegistry: new SeatRegistry(), seats: [], definitions: [def('a')] });
    expect(manager.isFamiliar('player', 'a')).toBe(false);
    manager.markFamiliarPublic('player', 'a');
    expect(manager.isFamiliar('player', 'a')).toBe(true);
    manager.dispose();
  });

  it('assigns default routine so NPC can plan by time of day', () => {
    const { world, grid } = makeWorldAndGrid();
    const manager = new NPCManager({ parent: new Group(), world, grid, seatRegistry: new SeatRegistry(), seats: [], definitions: [def('a')] });
    const npc = manager.registry.get('a');
    expect(npc).toBeTruthy();
    // default routine injected
    expect((npc as any).def.routine?.home.x).toBe(0);
    expect((npc as any).def.routine?.work?.label).toBe('comercio');
    manager.dispose();
  });
});
