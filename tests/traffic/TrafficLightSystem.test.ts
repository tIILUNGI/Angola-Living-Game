import { describe, expect, it } from 'vitest';
import { TrafficLightSystem } from '../../src/traffic/TrafficLightSystem';
import type { RoadGraph } from '../../src/navigation/RoadGraph';

function makeGraph(): RoadGraph {
  const nodes = [
    { id: 0, x: 0, z: 0, edges: [0,1,2,3] },
    { id: 1, x: 0, z: -20, edges: [0] },
    { id: 2, x: 0, z: 20, edges: [1] },
    { id: 3, x: -20, z: 0, edges: [2] },
    { id: 4, x: 20, z: 0, edges: [3] },
  ];
  const edges = [
    { id: 0, a: 0, b: 1, length: 20, roadId: 'r1', roadName: 'N' },
    { id: 1, a: 0, b: 2, length: 20, roadId: 'r1', roadName: 'S' },
    { id: 2, a: 0, b: 3, length: 20, roadId: 'r2', roadName: 'W' },
    { id: 3, a: 0, b: 4, length: 20, roadId: 'r2', roadName: 'E' },
  ];
  return { nodes, edges };
}

describe('TrafficLightSystem', () => {
  it('creates an intersection for a cross node', () => {
    const tl = new TrafficLightSystem(makeGraph());
    expect(tl.getIntersections().length).toBe(1);
    const st = tl.getStates()[0]!;
    expect(['ns-green','ew-green']).toContain(st.phase);
  });

  it('cycles phases over time', () => {
    const tl = new TrafficLightSystem(makeGraph());
    const before = tl.getStates()[0]!.phase;
    tl.update(15);
    const after = tl.getStates()[0]!.phase;
    expect(after).not.toBe(before);
  });

  it('returns valid pedestrian/vehicle signals', () => {
    const tl = new TrafficLightSystem(makeGraph());
    const id = tl.getIntersections()[0]!.id;
    const s = tl.getState(id)!;
    expect(['green','yellow','red']).toContain(s.ns);
    expect(['green','yellow','red']).toContain(s.ew);
    expect(['walk','wait']).toContain(s.pedestrianNS);
  });
});
