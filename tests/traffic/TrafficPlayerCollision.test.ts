import { describe, expect, it } from 'vitest';
import { TrafficSystem } from '../../src/traffic/TrafficSystem';

function makeGraph() {
  const nodes = [
    { id: 0, x: 0, z: 0, edges: [0] },
    { id: 1, x: 0, z: 20, edges: [0,1] },
    { id: 2, x: 0, z: 40, edges: [1] },
  ] as any;
  const edges = [
    { id: 0, a: 0, b: 1 },
    { id: 1, a: 1, b: 2 },
  ] as any;
  return { nodes, edges } as any;
}

function makeWorld() {
  return {
    groundHeightAt: () => 0,
    getBoxes: () => [],
    getCircles: () => [],
  } as any;
}

describe('TrafficSystem player collision safety', () => {
  it('stops before reaching a player standing on the road', () => {
    const g = makeGraph();
    const lights = { nearestIntersection: () => null, getSignalForApproach: () => 'green' } as any;
    const parent = { add: () => {}, remove: () => {} } as any;
    const traffic = new TrafficSystem({ graph: g, lights, parent, worldY: 0 });
    (traffic as any).quality = { maxVehicles: 1, spawnInterval: 999, updateDistance: 500 };
    (traffic as any).spawnOne(0, 0);
    const vehicles = (traffic as any).vehicles;
    expect(vehicles.length).toBe(1);
    const v = vehicles[0];
    v.vehicle.setKinematicPose(0, 5, 0, 6, 0.016, 0);
    v.route = [{x:0,z:0},{x:0,z:20},{x:0,z:40}];
    v.routeIndex = 1;
    v.speed = 6;
    const world = makeWorld();
    const player = { x: 0, z: 20, radius: 0.38 };
    for (let i=0;i<600;i++) traffic.update(1/60, player, world, []);
    const p = v.vehicle.physics.pose;
    const distToPlayer = Math.hypot(p.x - player.x, p.z - player.z);
    expect(distToPlayer).toBeGreaterThan(1.5);
    expect(p.z).toBeLessThan(19.0);
  });
});
