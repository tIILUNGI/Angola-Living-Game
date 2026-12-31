import { Group, Mesh, MeshStandardMaterial, CylinderGeometry, BoxGeometry, SphereGeometry } from 'three';
import type { RoadGraph } from '../navigation/RoadGraph';

export type TrafficLightPhase = 'ns-green' | 'ns-yellow' | 'all-red-1' | 'ew-green' | 'ew-yellow' | 'all-red-2';
export type SignalColor = 'green' | 'yellow' | 'red';

export interface TrafficIntersection {
  readonly id: string;
  readonly nodeId: number;
  readonly x: number;
  readonly z: number;
  readonly hasNS: boolean;
  readonly hasEW: boolean;
}

export interface TrafficLightState {
  readonly intersectionId: string;
  readonly phase: TrafficLightPhase;
  readonly ns: SignalColor;
  readonly ew: SignalColor;
  readonly pedestrianNS: 'walk' | 'wait';
  readonly pedestrianEW: 'walk' | 'wait';
  readonly timeInPhase: number;
}

interface InternalIntersection extends TrafficIntersection {
  phase: TrafficLightPhase;
  timer: number;
}

const PHASE_DURATIONS: Record<TrafficLightPhase, number> = {
  'ns-green': 14,
  'ns-yellow': 3,
  'all-red-1': 1.5,
  'ew-green': 14,
  'ew-yellow': 3,
  'all-red-2': 1.5,
};

const PHASE_ORDER: TrafficLightPhase[] = ['ns-green', 'ns-yellow', 'all-red-1', 'ew-green', 'ew-yellow', 'all-red-2'];

function colorsFor(phase: TrafficLightPhase): Pick<TrafficLightState, 'ns' | 'ew' | 'pedestrianNS' | 'pedestrianEW'> {
  switch (phase) {
    case 'ns-green': return { ns: 'green', ew: 'red', pedestrianNS: 'wait', pedestrianEW: 'walk' };
    case 'ns-yellow': return { ns: 'yellow', ew: 'red', pedestrianNS: 'wait', pedestrianEW: 'wait' };
    case 'all-red-1': return { ns: 'red', ew: 'red', pedestrianNS: 'wait', pedestrianEW: 'wait' };
    case 'ew-green': return { ns: 'red', ew: 'green', pedestrianNS: 'walk', pedestrianEW: 'wait' };
    case 'ew-yellow': return { ns: 'red', ew: 'yellow', pedestrianNS: 'wait', pedestrianEW: 'wait' };
    case 'all-red-2': return { ns: 'red', ew: 'red', pedestrianNS: 'wait', pedestrianEW: 'wait' };
  }
}

function dirKind(dx: number, dz: number): 'ns' | 'ew' {
  return Math.abs(dz) >= Math.abs(dx) ? 'ns' : 'ew';
}

export class TrafficLightSystem {
  public readonly group = new Group();
  private readonly intersections: InternalIntersection[] = [];
  private readonly meshes = new Map<string, { ns: Mesh[]; ew: Mesh[]; pedNS: Mesh; pedEW: Mesh }>();

  public constructor(graph: RoadGraph) {
    this.group.name = 'traffic-lights';
    this.buildIntersections(graph);
    this.buildMeshes();
  }

  private buildIntersections(graph: RoadGraph): void {
    const candidates: InternalIntersection[] = [];
    for (const node of graph.nodes) {
      if (node.edges.length < 3) continue;
      let hasNS = false;
      let hasEW = false;
      for (const ei of node.edges) {
        const e = graph.edges[ei];
        if (!e) continue;
        const other = graph.nodes[e.a === node.id ? e.b : e.a];
        if (!other) continue;
        const k = dirKind(other.x - node.x, other.z - node.z);
        if (k === 'ns') hasNS = true; else hasEW = true;
      }
      if (!(hasNS && hasEW)) continue;
      candidates.push({ id: `tl-${node.id}`, nodeId: node.id, x: node.x, z: node.z, hasNS, hasEW, phase: 'ns-green', timer: 0 });
    }
    candidates.sort((a, b) => (Math.abs(a.x) + Math.abs(a.z)) - (Math.abs(b.x) + Math.abs(b.z)));
    const picked: InternalIntersection[] = [];
    for (const c of candidates) {
      if (picked.some((p) => Math.hypot(p.x - c.x, p.z - c.z) < 34)) continue;
      picked.push(c);
      if (picked.length >= 6) break;
    }
    picked.forEach((p, i) => { p.phase = i % 2 === 0 ? 'ns-green' : 'ew-green'; p.timer = (i * 3) % 10; });
    this.intersections.push(...picked);
  }

  private makeLamp(color: number): Mesh {
    return new Mesh(new SphereGeometry(0.11, 10, 10), new MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.15, roughness: 0.35, metalness: 0.1 }));
  }

  private buildCrosswalk(x:number,z:number,axis:'ns'|'ew'): void {
    const mat = new MeshStandardMaterial({ color: 0xf0eee8, roughness: 0.9, metalness: 0.02 });
    const stripes = 6;
    for (let i=0;i<stripes;i++){
      const t = (i-(stripes-1)/2)*0.9;
      const geo = axis==='ns' ? new BoxGeometry(0.55, 0.02, 2.8) : new BoxGeometry(2.8, 0.02, 0.55);
      const m = new Mesh(geo, mat);
      m.position.set(axis==='ns'? x + t : x, 0.03, axis==='ns'? z : z + t);
      m.receiveShadow = true;
      this.group.add(m);
    }
  }

  private buildMeshes(): void {
    const poleMat = new MeshStandardMaterial({ color: 0x3a3d42, roughness: 0.6, metalness: 0.35 });
    for (const it of this.intersections) {
      // Crosswalks on each approach (visual aid / stop reference).
      this.buildCrosswalk(it.x, it.z - 6.2, 'ns');
      this.buildCrosswalk(it.x, it.z + 6.2, 'ns');
      this.buildCrosswalk(it.x - 6.2, it.z, 'ew');
      this.buildCrosswalk(it.x + 6.2, it.z, 'ew');

      const local = new Group();
      // Place at sidewalk corner (offset from road center) instead of middle of intersection.
      const cornerOffsetX = 6.2;
      const cornerOffsetZ = 6.2;
      local.position.set(it.x + cornerOffsetX, 0, it.z + cornerOffsetZ);
      local.rotation.y = Math.PI; // face toward intersection

      const pole = new Mesh(new CylinderGeometry(0.06, 0.07, 3.2, 10), poleMat);
      pole.position.y = 1.6;
      pole.castShadow = true;
      local.add(pole);

      const head = new Mesh(new BoxGeometry(0.32, 0.82, 0.28), poleMat);
      head.position.set(0, 3.0, 0.12);
      head.castShadow = true;
      local.add(head);

      const red = this.makeLamp(0x7a1e1e); red.position.set(0, 3.28, 0.27); local.add(red);
      const yellow = this.makeLamp(0x7a6518); yellow.position.set(0, 3.0, 0.27); local.add(yellow);
      const green = this.makeLamp(0x1f6a3a); green.position.set(0, 2.72, 0.27); local.add(green);

      // pedestrian mini head (facing crossing)
      const pedBox = new Mesh(new BoxGeometry(0.24, 0.34, 0.2), poleMat);
      pedBox.position.set(-0.45, 1.9, 0.08);
      local.add(pedBox);
      const pedRed = this.makeLamp(0x7a1e1e); pedRed.position.set(-0.45, 1.98, 0.2); pedRed.scale.setScalar(0.7); local.add(pedRed);
      const pedGreen = this.makeLamp(0x1f6a3a); pedGreen.position.set(-0.45, 1.82, 0.2); pedGreen.scale.setScalar(0.7); local.add(pedGreen);

      // small arm pointing toward intersection for readability
      const arm = new Mesh(new BoxGeometry(0.08, 0.08, 0.7), poleMat);
      arm.position.set(0, 2.8, -0.2);
      arm.castShadow = true;
      local.add(arm);

      this.group.add(local);
      this.meshes.set(it.id, { ns: [red, yellow, green], ew: [red, yellow, green], pedNS: pedGreen, pedEW: pedRed });
    }
  }

  public update(dt: number): void {
    for (const it of this.intersections) {
      it.timer += dt;
      const dur = PHASE_DURATIONS[it.phase];
      if (it.timer >= dur) {
        it.timer -= dur;
        const idx = PHASE_ORDER.indexOf(it.phase);
        it.phase = PHASE_ORDER[(idx + 1) % PHASE_ORDER.length]!;
      }
      this.syncVisual(it);
    }
  }

  private setLamp(mesh: Mesh, on: boolean, onColor: number, offColor: number): void {
    const mat = mesh.material as MeshStandardMaterial;
    mat.color.setHex(on ? onColor : offColor);
    mat.emissive.setHex(on ? onColor : offColor);
    mat.emissiveIntensity = on ? 2.2 : 0.08;
  }

  private syncVisual(it: InternalIntersection): void {
    const m = this.meshes.get(it.id);
    if (!m) return;
    const c = colorsFor(it.phase);
    this.setLamp(m.ns[0]!, c.ns === 'red', 0xff4a4a, 0x4a1e1e);
    this.setLamp(m.ns[1]!, c.ns === 'yellow', 0xffd35a, 0x5a4a18);
    this.setLamp(m.ns[2]!, c.ns === 'green', 0x58e08a, 0x1f4a2a);
    this.setLamp(m.pedNS, c.pedestrianEW === 'walk', 0x58e08a, 0x1f4a2a);
    this.setLamp(m.pedEW, c.pedestrianEW !== 'walk', 0xff4a4a, 0x4a1e1e);
  }

  public getIntersections(): readonly TrafficIntersection[] { return this.intersections; }

  public getState(intersectionId: string): TrafficLightState | null {
    const it = this.intersections.find((i) => i.id === intersectionId);
    if (!it) return null;
    return { intersectionId: it.id, phase: it.phase, ...colorsFor(it.phase), timeInPhase: it.timer };
  }

  public getStates(): TrafficLightState[] {
    return this.intersections.map((it) => ({ intersectionId: it.id, phase: it.phase, ...colorsFor(it.phase), timeInPhase: it.timer }));
  }

  public getSignalForApproach(intersectionId: string, approachDir: 'ns' | 'ew'): SignalColor {
    const s = this.getState(intersectionId);
    if (!s) return 'green';
    return approachDir === 'ns' ? s.ns : s.ew;
  }

  public getPedestrianSignal(intersectionId: string, crossingAxis: 'ns' | 'ew'): 'walk' | 'wait' {
    const s = this.getState(intersectionId);
    if (!s) return 'wait';
    return crossingAxis === 'ns' ? s.pedestrianNS : s.pedestrianEW;
  }

  public nearestIntersection(x: number, z: number, maxDist: number): TrafficIntersection | null {
    let best: TrafficIntersection | null = null;
    let bd = maxDist;
    for (const it of this.intersections) {
      const d = Math.hypot(x - it.x, z - it.z);
      if (d < bd) { bd = d; best = it; }
    }
    return best;
  }
}
