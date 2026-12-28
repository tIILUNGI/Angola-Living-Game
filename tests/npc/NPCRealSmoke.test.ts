import { describe, it, expect } from 'vitest';
import { WorldBuilder } from '../../src/world/WorldBuilder';
import { NavigationGrid } from '../../src/navigation/NavigationGrid';
import { DEFAULT_NAVIGATION_CONFIGURATION } from '../../src/navigation/NavigationConfiguration';
import { NPCManager } from '../../src/npc/NPCManager';
import { buildSeatPoints } from '../../src/systems/SeatSystem';
import { WORLD_DATA } from '../../src/data/world/prenda';

describe('npc smoke real world', () => {
  it('spawns in real world', () => {
    const world = new WorldBuilder().build();
    const grid = new NavigationGrid({ halfExtent: 240, boxes: world.collision.getBoxes(), circles: world.collision.getCircles(), config: DEFAULT_NAVIGATION_CONFIGURATION });
    const seats = buildSeatPoints(WORLD_DATA.benches, (x,z)=>world.collision.groundHeightAt(x,z));
    const npcs = new NPCManager({ parent: world.root, world: world.collision, grid, seatRegistry: { isOccupied:()=>false, occupy:()=>true, vacate:()=>{} } as any, seats, config: { maxActive: 10 } });
    expect(npcs.registry.size()).toBeGreaterThan(0);
    console.log('NPCS', npcs.getDebugState({x:0,z:0}));
    for (const n of npcs.registry.list()) console.log(n.id, n.getState(), JSON.stringify(n.getPosition()));
    npcs.dispose();
    world.dispose();
  }, 30000);
});
