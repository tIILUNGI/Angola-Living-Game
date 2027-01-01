import { describe, expect, it } from 'vitest';
import { NavigationManager } from '../../src/navigation/NavigationManager';
import { NavigationGrid } from '../../src/navigation/NavigationGrid';
import { DEFAULT_NAVIGATION_CONFIGURATION } from '../../src/navigation/NavigationConfiguration';
import { ROADS } from '../../src/data/world/prenda';
import { buildRoadGraph, snapToRoad } from '../../src/navigation/RoadGraph';
import { findRoadPath } from '../../src/navigation/RoadPathfinder';

const HALF = 240;

function makeGrid() {
  return new NavigationGrid({
    halfExtent: HALF,
    boxes: [],
    circles: [],
    config: DEFAULT_NAVIGATION_CONFIGURATION,
  });
}

describe('RoadGraph / vehicle navigation', () => {
  it('builds a road graph with nodes and edges from Prenda roads', () => {
    const graph = buildRoadGraph(ROADS, HALF);
    expect(graph.nodes.length).toBeGreaterThan(10);
    expect(graph.edges.length).toBeGreaterThan(10);
    // edges connect valid nodes
    for (const e of graph.edges) {
      expect(e.a).toBeGreaterThanOrEqual(0);
      expect(e.b).toBeLessThan(graph.nodes.length);
      expect(e.length).toBeGreaterThan(0);
    }
  });

  it('snaps points to nearest road segment', () => {
    const graph = buildRoadGraph(ROADS, HALF);
    // Point near Rua dos Sertanejos (EW, center z=40)
    const snap = snapToRoad(graph, { x: -30, z: 45 });
    expect(snap.distance).toBeLessThan(20);
    expect(snap.point.z).toBeGreaterThan(35);
    expect(snap.point.z).toBeLessThan(45);
  });

  it('finds a vehicle route that stays on roads', () => {
    const graph = buildRoadGraph(ROADS, HALF);
    const path = findRoadPath(graph, { x: -30, z: 41.6 }, { x: 100, z: 41.6 });
    expect(path).not.toBeNull();
    expect(path!.length).toBeGreaterThanOrEqual(2);
    // start and end near requested positions
    expect(Math.hypot(path![0]!.x - (-30), path![0]!.z - 41.6)).toBeLessThan(10);
    const last = path![path!.length - 1]!;
    expect(Math.hypot(last.x - 100, last.z - 41.6)).toBeLessThan(15);
  });
});

describe('NavigationManager', () => {
  it('defaults to pedestrian mode and can set destination', () => {
    const mgr = new NavigationManager(makeGrid(), ROADS, HALF);
    expect(mgr.getMode()).toBe('pedestrian');
    const st = mgr.setDestination({ x: -20, z: 20 }, { x: -30, z: 20 }, 'Praça');
    expect(st.destinationLabel).toBe('Praça');
    expect(st.status === 'active' || st.status === 'arrived' || st.status === 'blocked').toBe(true);
  });

  it('switches to vehicle mode and computes road route', () => {
    const mgr = new NavigationManager(makeGrid(), ROADS, HALF);
    mgr.setDestination({ x: 80, z: 40 }, { x: -30, z: 41.6 }, 'Leste');
    const st = mgr.update({ x: -30, z: 41.6 }, 'vehicle');
    expect(st.mode).toBe('vehicle');
    expect(st.status === 'active' || st.status === 'arrived').toBe(true);
    expect(st.route.length).toBeGreaterThanOrEqual(2);
    // route points should be on/near roads (z near 40 for this EW route)
    const mid = st.route[Math.floor(st.route.length / 2)]!;
    expect(Math.abs(mid.z - 40)).toBeLessThan(20);
  });

  it('auto-recalculates when mode changes (pedestrian -> vehicle)', () => {
    const mgr = new NavigationManager(makeGrid(), ROADS, HALF);
    mgr.setDestination({ x: 60, z: 40 }, { x: -30, z: 41.6 }, 'Destino');
    mgr.update({ x: -30, z: 41.6 }, 'pedestrian');
    const ped = mgr.getState();
    const veh = mgr.update({ x: -30, z: 41.6 }, 'vehicle');
    expect(veh.mode).toBe('vehicle');
    expect(veh.destination).not.toBeNull();
    // routes may differ (road graph vs grid)
    expect(veh.route.length).toBeGreaterThan(0);
    expect(ped.mode).toBe('pedestrian');
  });

  it('recalculates after deviation in vehicle mode', () => {
    const mgr = new NavigationManager(makeGrid(), ROADS, HALF);
    mgr.setDestination({ x: 80, z: 40 }, { x: -30, z: 41.6 }, 'Leste');
    mgr.update({ x: -30, z: 41.6 }, 'vehicle');
    // simulate deviation far away then update
    const st = mgr.update({ x: -30, z: 120 }, 'vehicle');
    expect(st.mode).toBe('vehicle');
    // should either recompute route or mark blocked/active; must not crash
    expect(['active', 'blocked', 'arrived']).toContain(st.status);
  });

  it('reports arrival', () => {
    const mgr = new NavigationManager(makeGrid(), ROADS, HALF);
    mgr.setDestination({ x: -30, z: 41.6 }, { x: -30, z: 41.6 }, 'Aqui');
    const st = mgr.update({ x: -30, z: 41.6 }, 'vehicle');
    expect(st.status).toBe('arrived');
    expect(st.instruction).toContain('Chegou');
  });

  it('cancel clears route', () => {
    const mgr = new NavigationManager(makeGrid(), ROADS, HALF);
    mgr.setDestination({ x: 60, z: 40 }, { x: -30, z: 41.6 }, 'X');
    mgr.cancel();
    const st = mgr.getState();
    expect(st.status).toBe('idle');
    expect(st.destination).toBeNull();
    expect(st.route.length).toBe(0);
  });
});
