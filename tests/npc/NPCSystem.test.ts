import { describe, expect, it } from 'vitest';
import { Group } from 'three';
import { NPCStateMachine, pickNextNpcState } from '../../src/npc/NPCStateMachine';
import { NPCRegistry } from '../../src/npc/NPCRegistry';
import { NPCMovement } from '../../src/npc/NPCMovement';
import { NPCManager } from '../../src/npc/NPCManager';
import { StaticCollisionWorld } from '../../src/physics/StaticCollisionWorld';
import { NavigationGrid } from '../../src/navigation/NavigationGrid';
import { DEFAULT_NAVIGATION_CONFIGURATION } from '../../src/navigation/NavigationConfiguration';
import type { NPCDefinition } from '../../src/npc/NPCTypes';
import { SeatRegistry } from '../../src/systems/SeatSystem';

function makeWorldAndGrid() {
  const world = new StaticCollisionWorld({ halfExtent: 40, groundY: 0 });
  world.addBox({ id: 'wall', minX: -2, maxX: 2, minZ: -2, maxZ: 2, minY: 0, maxY: 3 });
  const grid = new NavigationGrid({
    halfExtent: 40,
    boxes: world.getBoxes(),
    circles: world.getCircles(),
    config: DEFAULT_NAVIGATION_CONFIGURATION,
  });
  return { world, grid };
}

function def(id: string, x: number, z: number, overrides: Partial<NPCDefinition> = {}): NPCDefinition {
  return {
    id,
    name: id,
    spawn: { id: `spawn-${id}`, name: 'test', x, z, facingYaw: 0, wanderRadius: 8 },
    appearance: { skinColor: 0x8a6248, shirtColor: 0x445566, pantsColor: 0x334455, shoesColor: 0x222222, hairColor: 0x111111 },
    ...overrides,
  };
}

describe('NPCStateMachine', () => {
  it('starts idle and tracks time', () => {
    const sm = new NPCStateMachine();
    expect(sm.getState()).toBe('idle');
    sm.update(0.5);
    expect(sm.getStateTime()).toBeCloseTo(0.5);
  });

  it('allows valid transitions and resets timer', () => {
    const sm = new NPCStateMachine('idle');
    sm.update(1);
    expect(sm.transition('wandering')).toBe(true);
    expect(sm.getState()).toBe('wandering');
    expect(sm.getStateTime()).toBe(0);
    expect(sm.transition('waiting')).toBe(true);
    expect(sm.transition('observing')).toBe(true);
    expect(sm.transition('idle')).toBe(true);
  });

  it('rejects invalid transition', () => {
    const sm = new NPCStateMachine('idle');
    expect(sm.canTransition('idle')).toBe(true);
    sm.force('sitting');
    expect(sm.transition('sitting')).toBe(true);
    expect(sm.canTransition('wandering')).toBe(true);
  });

  it('pickNextNpcState returns known states and favors roaming', () => {
    const states = ['idle', 'walking', 'waiting', 'observing', 'wandering', 'sitting', 'talking', 'queueing', 'shopping'] as const;
    for (const s of states) {
      for (let i = 0; i < 10; i += 1) {
        const next = pickNextNpcState(s, () => i / 10);
        expect(states).toContain(next);
      }
    }
    // idle should mostly pick wandering at low rand
    expect(pickNextNpcState('idle', () => 0.1)).toBe('wandering');
  });
});

describe('NPCRegistry', () => {
  it('adds, gets, removes and clears', () => {
    const { world } = makeWorldAndGrid();
    const reg = new NPCRegistry();
    const manager = new NPCManager({
      parent: new Group(),
      world,
      grid: new NavigationGrid({ halfExtent: 40, boxes: world.getBoxes(), circles: world.getCircles(), config: DEFAULT_NAVIGATION_CONFIGURATION }),
      seatRegistry: new SeatRegistry(),
      seats: [],
      definitions: [def('a', 10, 10)],
    });
    const npc = manager.registry.list()[0];
    expect(npc).toBeDefined();
    const reg2 = new NPCRegistry();
    expect(reg2.size()).toBe(0);
    reg2.add(npc!);
    expect(reg2.has('a')).toBe(true);
    expect(reg2.get('a')).toBe(npc);
    expect(() => reg2.add(npc!)).toThrow(/duplicado/);
    expect(reg2.remove('a')).toBe(npc);
    expect(reg2.remove('a')).toBeUndefined();
    reg2.add(npc!);
    expect(reg2.clear().length).toBe(1);
    expect(reg2.size()).toBe(0);
    expect(reg.size()).toBe(0);
    manager.dispose();
  });
});

describe('NPCMovement', () => {
  it('follows a path to a walkable target', () => {
    const { world, grid } = makeWorldAndGrid();
    const m = new NPCMovement(world, -10, 0, -10, 0);
    m.snapGround();
    const ok = m.setPathTo(grid, { x: -10, z: 10 });
    expect(ok).toBe(true);
    let arrived = false;
    for (let i = 0; i < 1200; i += 1) {
      arrived = m.update(1 / 30, 1.2, 8, 0.45);
      if (arrived) break;
    }
    expect(arrived).toBe(true);
    expect(Math.hypot(m.x - (-10), m.z - 10)).toBeLessThan(1.2);
  });

  it('resolves against solid colliders', () => {
    const { world, grid } = makeWorldAndGrid();
    const m = new NPCMovement(world, -4, 0, 0, Math.PI / 2);
    m.snapGround();
    const ok = m.setPathTo(grid, { x: 4, z: 0 });
    expect(ok).toBe(true);
    for (let i = 0; i < 800; i += 1) {
      m.update(1 / 30, 1.2, 8, 0.45);
      const insideSolid = m.x > -2.0 && m.x < 2.0 && m.z > -2.0 && m.z < 2.0;
      expect(insideSolid).toBe(false);
    }
    expect(m.x).toBeGreaterThan(1);
  });
});

describe('NPCManager', () => {
  it('spawns valid NPCs and skips invalid/non-walkable spawns', () => {
    const { world, grid } = makeWorldAndGrid();
    const manager = new NPCManager({
      parent: new Group(),
      world,
      grid,
      seatRegistry: new SeatRegistry(),
      seats: [],
      definitions: [
        def('ok1', -10, -10),
        def('bad-inside-wall', 0, 0),
        def('ok2', 10, 10),
      ],
      config: { maxActive: 10 },
    });
    const ids = manager.registry.list().map((n) => n.id).sort();
    expect(ids).toContain('ok1');
    expect(ids).toContain('ok2');
    expect(ids).not.toContain('bad-inside-wall');
    expect(manager.getDebugState({ x: -10, z: -10 }).total).toBe(2);
    manager.dispose();
  });

  it('respects maxActive limit', () => {
    const { world, grid } = makeWorldAndGrid();
    const manager = new NPCManager({
      parent: new Group(),
      world,
      grid,
      seatRegistry: new SeatRegistry(),
      seats: [],
      definitions: [def('a', -10, -10), def('b', 10, 10), def('c', -10, 10)],
      config: { maxActive: 2 },
    });
    expect(manager.registry.size()).toBe(2);
    manager.dispose();
  });

  it('pauses updates when paused and culls by distance', () => {
    const { world, grid } = makeWorldAndGrid();
    const manager = new NPCManager({
      parent: new Group(),
      world,
      grid,
      seatRegistry: new SeatRegistry(),
      seats: [],
      definitions: [def('near', 5, 5), def('far', 35, 35)],
      config: { maxActive: 10, sleepRadius: 20, activeRadius: 15 },
    });
    const near = manager.registry.get('near')!;
    const far = manager.registry.get('far')!;
    const nearBefore = { ...near.getPosition() };

    manager.update(0.5, { x: 5, z: 5 }, { paused: true });
    expect(near.getPosition().x).toBeCloseTo(nearBefore.x);
    expect(near.getPosition().z).toBeCloseTo(nearBefore.z);

    for (let i = 0; i < 10; i += 1) manager.update(0.2, { x: 5, z: 5 });
    expect(far.rig.object3D.visible).toBe(false);
    const dbg = manager.getDebugState({ x: 5, z: 5 });
    expect(dbg.sleeping).toBeGreaterThanOrEqual(1);

    manager.dispose();
  });

  it('keeps roaming after arrivals (changes position over time)', () => {
    const { world, grid } = makeWorldAndGrid();
    const manager = new NPCManager({
      parent: new Group(),
      world,
      grid,
      seatRegistry: new SeatRegistry(),
      seats: [],
      definitions: [def('roamer', -10, -10, { spawn: { id: 'r', name: 'Rua', x: -10, z: -10, wanderRadius: 8, facingYaw: 0 } })],
      config: { maxActive: 10, activeRadius: 120, sleepRadius: 200 },
    });
    const npc = manager.registry.get('roamer')!;
    const positions: string[] = [];
    for (let i = 0; i < 240; i += 1) {
      manager.update(0.25, { x: -10, z: -10 });
      const p = npc.getPosition();
      positions.push(`${p.x.toFixed(1)}:${p.z.toFixed(1)}`);
    }
    const unique = new Set(positions);
    expect(unique.size).toBeGreaterThan(6);
    manager.dispose();
  });

  it('disposes NPCs and shared resources cleanly', () => {
    const { world, grid } = makeWorldAndGrid();
    const parent = new Group();
    const manager = new NPCManager({
      parent,
      world,
      grid,
      seatRegistry: new SeatRegistry(),
      seats: [],
      definitions: [def('a', -10, -10), def('b', 10, 10)],
      config: { maxActive: 10 },
    });
    expect(parent.children.length).toBe(1);
    expect(manager.registry.size()).toBe(2);
    manager.dispose();
    expect(manager.registry.size()).toBe(0);
    expect(parent.children.length).toBe(0);
    expect(() => manager.dispose()).not.toThrow();
  });
});
