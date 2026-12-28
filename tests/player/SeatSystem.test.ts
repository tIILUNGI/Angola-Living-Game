import { describe, expect, it } from 'vitest';
import { buildSeatPoints, SeatController } from '../../src/systems/SeatSystem';

const seat = { id: 'bench-1', label: 'Sentar', x: 0, z: 0, yaw: 0, radius: 1.2, standX: 0, standZ: 1, standYaw: 0 };

describe('SeatController', () => {
  it('sits and stands restoring stand point contract', () => {
    const c = new SeatController();
    c.setPoints([seat]);
    expect(c.isSeated()).toBe(false);
    expect(c.getPrompt(0.2, 0.1)?.text).toContain('Sentar');
    const sat = c.tryToggle(0.2, 0.1);
    expect(sat?.kind).toBe('sat');
    expect(c.isSeated()).toBe(true);
    expect(c.getPrompt(0, 0)?.text).toContain('Levantar');
    const stood = c.tryToggle(0, 0);
    expect(stood?.kind).toBe('stood');
    expect(stood?.seat.standZ).toBe(1);
    expect(c.isSeated()).toBe(false);
  });

  it('blocks second occupant (NPC/player contract)', () => {
    const c = new SeatController();
    c.setPoints([seat]);
    expect(c.getRegistry().occupy('bench-1', { kind: 'npc', id: 'npc-1' })).toBe(true);
    const res = c.tryToggle(0, 0, 'player');
    expect(res?.kind).toBe('blocked');
    expect(c.isSeated()).toBe(false);
  });

  it('ignores arbitrary coordinates while seated (stand-up always targets the recorded seat)', () => {
    const c = new SeatController();
    c.setPoints([seat]);
    expect(c.tryToggle(0.1, 0.1)?.kind).toBe('sat');
    // E while seated must stand the player up regardless of where the caller
    // thinks the player is (Game calls tryToggle(0, 0) while seated).
    const stood = c.tryToggle(0, 0);
    expect(stood?.kind).toBe('stood');
    expect(stood?.seat.id).toBe('bench-1');
    expect(stood?.seat.standX).toBe(0);
    expect(stood?.seat.standZ).toBe(1);
    expect(c.isSeated()).toBe(false);
    // Releasing the seat frees it for the next occupant/cycle.
    expect(c.getRegistry().isOccupied('bench-1')).toBe(false);
    expect(c.tryToggle(0.1, 0.1)?.kind).toBe('sat');
    expect(c.tryToggle(0, 0)?.kind).toBe('stood');
  });
});

describe('buildSeatPoints', () => {
  const flat = () => 0;

  it('builds one seat per bench with a stand point 0.95 m in front (yaw 0)', () => {
    const points = buildSeatPoints([{ x: 10, z: 20, rotation: 0 }], flat);
    expect(points).toHaveLength(1);
    const p = points[0];
    expect(p.id).toBe('bench-1');
    expect(p.label).toBe('Sentar');
    expect(p.x).toBe(10);
    expect(p.z).toBe(20);
    expect(p.yaw).toBe(0);
    expect(p.radius).toBe(1.15);
    expect(p.y).toBe(0);
    expect(p.standX).toBeCloseTo(10, 6);
    expect(p.standZ).toBeCloseTo(20.95, 6);
    expect(p.standY).toBe(0);
    expect(p.standYaw).toBe(0);
  });

  it('follows the bench front direction for every orientation', () => {
    const benches = [
      { x: 0, z: 0, rotation: Math.PI / 2 }, // faces +X
      { x: 0, z: 0, rotation: -Math.PI / 2 }, // faces -X
      { x: 0, z: 0, rotation: Math.PI }, // faces -Z
    ];
    const points = buildSeatPoints(benches, flat, 'b');
    expect(points.map((p) => p.id)).toEqual(['b-1', 'b-2', 'b-3']);
    expect(points[0].standX).toBeCloseTo(0.95, 6);
    expect(points[0].standZ).toBeCloseTo(0, 6);
    expect(points[1].standX).toBeCloseTo(-0.95, 6);
    expect(points[1].standZ).toBeCloseTo(0, 6);
    expect(points[2].standX).toBeCloseTo(0, 6);
    expect(points[2].standZ).toBeCloseTo(-0.95, 6);
    for (const p of points) {
      expect(Math.hypot(p.standX - p.x, p.standZ - p.z)).toBeCloseTo(0.95, 6);
      expect(p.standYaw).toBe(p.yaw);
    }
  });

  it('samples the walkable ground height at both the seat and the stand point', () => {
    const calls: Array<[number, number]> = [];
    const ground = (x: number, z: number): number => {
      calls.push([x, z]);
      return x > 5 ? 0.12 : 0;
    };
    const points = buildSeatPoints([
      { x: 5.2, z: 3, rotation: Math.PI / 2 }, // stand at 6.15
      { x: 4.2, z: 3, rotation: Math.PI / 2 }, // seat below 5, stand at 5.15 (above)
    ], ground);
    expect(points[0].y).toBe(0.12);
    expect(points[0].standY).toBe(0.12);
    expect(points[1].y).toBe(0);
    expect(points[1].standY).toBe(0.12);
    expect(calls).toContainEqual([5.2, 3]);
    expect(calls).toContainEqual([6.15, 3]);
    expect(calls).toContainEqual([4.2, 3]);
    expect(calls).toContainEqual([5.15, 3]);
  });

  it('defaults ground height to 0 for legacy callers', () => {
    const points = buildSeatPoints([{ x: 1, z: 2, rotation: 1 }]);
    expect(points[0].y).toBe(0);
    expect(points[0].standY).toBe(0);
  });
});
