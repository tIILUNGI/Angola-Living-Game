import { describe, expect, it } from 'vitest';
import {
  BUILDING_ACCESS_COLOR,
  BUILDING_ACCESS_LABEL,
  BUILDING_ACCESS_SHORT,
  type BuildingAccessEntry,
} from '../../src/buildings/access/BuildingAccessCatalog';
import {
  drawExpandedMap,
  drawMinimap,
  type DynamicMapState,
  type MapWorldData,
} from '../../src/interface/map/MapRenderer';

interface RecordedCall {
  readonly method: string;
  readonly fillStyle?: string;
  readonly strokeStyle?: string;
  readonly font?: string;
  readonly globalAlpha?: number;
  readonly path?: readonly string[];
  readonly text?: string;
  readonly args?: readonly number[];
}

interface MockState {
  fillStyle: string;
  strokeStyle: string;
  lineWidth: number;
  font: string;
  textAlign: string;
  textBaseline: string;
  globalAlpha: number;
  lineJoin: string;
  lineCap: string;
  [key: string]: unknown;
}

/** Minimal recording 2D context: enough for MapRenderer, no real canvas needed. */
function createRecordingContext(size: number): { ctx: CanvasRenderingContext2D; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const state: MockState = {
    fillStyle: '#000000',
    strokeStyle: '#000000',
    lineWidth: 1,
    font: '10px sans-serif',
    textAlign: 'start',
    textBaseline: 'alphabetic',
    globalAlpha: 1,
    lineJoin: 'miter',
    lineCap: 'butt',
  };
  const stack: MockState[] = [];
  let path: string[] = [];
  const api: Record<string, unknown> = {
    canvas: { width: size, height: size },
    beginPath() { path = []; },
    moveTo(x: number, y: number) { path.push(`M${x.toFixed(2)},${y.toFixed(2)}`); },
    lineTo(x: number, y: number) { path.push(`L${x.toFixed(2)},${y.toFixed(2)}`); },
    arc(_x: number, _y: number, radius: number) { path.push(`A${radius}`); },
    closePath() { path.push('Z'); },
    fill() {
      calls.push({ method: 'fill', fillStyle: state.fillStyle, globalAlpha: state.globalAlpha, path: [...path] });
    },
    stroke() {
      calls.push({ method: 'stroke', strokeStyle: state.strokeStyle, path: [...path] });
    },
    fillRect(x: number, y: number, w: number, h: number) {
      calls.push({ method: 'fillRect', fillStyle: state.fillStyle, globalAlpha: state.globalAlpha, args: [x, y, w, h] });
    },
    strokeRect(x: number, y: number, w: number, h: number) {
      calls.push({ method: 'strokeRect', strokeStyle: state.strokeStyle, args: [x, y, w, h] });
    },
    fillText(text: string, x: number, y: number) {
      calls.push({ method: 'fillText', fillStyle: state.fillStyle, font: state.font, text, args: [x, y] });
    },
    clearRect() { /* no-op */ },
    save() { stack.push({ ...state }); },
    restore() {
      const previous = stack.pop();
      if (previous) Object.assign(state, previous);
    },
    translate() { /* no-op */ },
    rotate() { /* no-op */ },
    clip() { /* no-op */ },
    createRadialGradient() {
      return { addColorStop() { /* no-op */ } };
    },
  };
  const ctx = new Proxy(api, {
    get(target, prop: string) {
      if (prop in target) return target[prop];
      return state[prop];
    },
    set(_target, prop: string, value) {
      state[prop] = value;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, calls };
}

function entry(partial: Partial<BuildingAccessEntry> & Pick<BuildingAccessEntry, 'id' | 'name' | 'accessClass' | 'x' | 'z'>): BuildingAccessEntry {
  return {
    buildingId: `b-${partial.id}`,
    accessLabel: BUILDING_ACCESS_LABEL[partial.accessClass],
    detail: `${BUILDING_ACCESS_LABEL[partial.accessClass]} (teste)`,
    y: 0,
    buildingX: partial.x,
    buildingZ: partial.z,
    navigable: true,
    ...partial,
  };
}

// Three real-access classes near the origin + one far-away landmark (outside
// the minimap radius) + one restricted building (never tinted/marked).
const ENTRIES: readonly BuildingAccessEntry[] = [
  entry({ id: 'a-interior', name: 'Casa Teste', accessClass: 'interior-access', x: 4, z: 0, buildingX: 0, buildingZ: 0 }),
  entry({
    id: 'a-rooftop',
    name: 'Lote 11 (Prédio dos Cooperantes)',
    accessClass: 'rooftop-access',
    x: -5,
    z: 0,
    buildingX: -10,
    buildingZ: 0,
  }),
  entry({ id: 'a-landmark', name: 'Hospital Teste', accessClass: 'landmark', x: 0, z: 8, buildingX: 0, buildingZ: 14 }),
  entry({ id: 'a-far', name: 'Marco Longe', accessClass: 'landmark', x: 500, z: 500, buildingX: 500, buildingZ: 500 }),
];

const WORLD: MapWorldData = {
  size: 480,
  roads: [],
  plaza: { minX: 200, maxX: 210, minZ: 200, maxZ: 210 },
  pois: [],
  lots: [],
  buildings: [
    { id: 'b-interior', x: 0, z: 0, width: 8, depth: 6, facing: 'south', kind: 'house', accessClass: 'interior-access' },
    { id: 'b-rooftop', x: -10, z: 0, width: 10, depth: 8, facing: 'south', kind: 'apartment', accessClass: 'rooftop-access' },
    { id: 'b-landmark', x: 0, z: 14, width: 10, depth: 8, facing: 'south', kind: 'public', accessClass: 'landmark' },
    { id: 'b-restricted', x: 500, z: 500, width: 8, depth: 6, facing: 'south', kind: 'house', accessClass: 'restricted' },
  ],
  accessEntries: ENTRIES,
};

const STATE: DynamicMapState = { playerX: 0, playerZ: 0, playerYaw: 0, destination: null, route: [] };

const INTERIOR_COLOR = BUILDING_ACCESS_COLOR['interior-access'];
const ROOFTOP_COLOR = BUILDING_ACCESS_COLOR['rooftop-access'];
const LANDMARK_COLOR = BUILDING_ACCESS_COLOR.landmark;

describe('MapRenderer — building access identification', () => {
  it('tints and outlines accessible buildings on the expanded map, leaving restricted ones neutral', () => {
    const { ctx, calls } = createRecordingContext(720);
    drawExpandedMap(ctx, WORLD, STATE, { pan: { x: 0, y: 0 }, zoom: 1 });

    for (const color of [INTERIOR_COLOR, ROOFTOP_COLOR, LANDMARK_COLOR]) {
      const tinted = calls.filter((c) => c.method === 'fillRect' && c.fillStyle === color);
      expect(tinted, `tinted footprint ${color}`).toHaveLength(1);
      const outlined = calls.filter((c) => c.method === 'strokeRect' && c.strokeStyle === color);
      expect(outlined, `outlined footprint ${color}`).toHaveLength(1);
    }
    // Only the three accessible buildings are outlined with an access colour;
    // the restricted building stays neutral (the far landmark is just an entry
    // marker, not a footprint).
    const accessColors = new Set<string>([INTERIOR_COLOR, ROOFTOP_COLOR, LANDMARK_COLOR]);
    const outlines = calls.filter(
      (c) => c.method === 'strokeRect' && c.strokeStyle !== undefined && accessColors.has(c.strokeStyle),
    );
    expect(outlines).toHaveLength(3);

    // The restricted building keeps the neutral default fill and is never
    // outlined with an access colour, while the far landmark entry only adds a
    // marker (no footprint).
    expect(calls.filter((c) => c.method === 'fillRect' && c.fillStyle === '#8b6a4f')).toHaveLength(1);
    expect(calls.filter((c) => c.method === 'fillRect' && c.fillStyle === '#6f625a')).toHaveLength(0);
    expect(calls.some((c) => c.method === 'strokeRect' && c.strokeStyle === '#8b6a4f')).toBe(false);
  });

  it('draws typed markers with icons and name + access type labels on the expanded map', () => {
    const { ctx, calls } = createRecordingContext(720);
    drawExpandedMap(ctx, WORLD, STATE, { pan: { x: 0, y: 0 }, zoom: 1 });

    const texts = calls.filter((c) => c.method === 'fillText');
    // Typed icons: ◆ interior, ▲ rooftop terrace, ★ landmark.
    expect(texts.filter((c) => c.text === '◆')).toHaveLength(1);
    expect(texts.filter((c) => c.text === '▲')).toHaveLength(1);
    expect(texts.filter((c) => c.text === '★')).toHaveLength(2);

    const roofLabel = `${ENTRIES[1].name} · ${BUILDING_ACCESS_SHORT['rooftop-access']}`;
    const roofText = texts.find((c) => c.text === roofLabel);
    expect(roofText, 'rooftop label with name and access type').toBeTruthy();
    expect(roofLabel).toContain('Terraço');
    expect(roofText!.fillStyle).toBe(ROOFTOP_COLOR);
    expect(roofText!.font?.startsWith('bold')).toBe(false);

    expect(texts.some((c) => c.text === `Casa Teste · ${BUILDING_ACCESS_SHORT['interior-access']}`)).toBe(true);
    expect(texts.some((c) => c.text === `Hospital Teste · ${BUILDING_ACCESS_SHORT.landmark}`)).toBe(true);
    // No label is generated for the restricted building.
    expect(texts.some((c) => c.text?.includes('restricted'))).toBe(false);
  });

  it('highlights the selected access (name + type) on the expanded map', () => {
    const { ctx, calls } = createRecordingContext(720);
    drawExpandedMap(ctx, WORLD, STATE, {
      pan: { x: 0, y: 0 },
      zoom: 1,
      selectedAccessId: 'a-rooftop',
    });
    const roofLabel = `${ENTRIES[1].name} · ${BUILDING_ACCESS_SHORT['rooftop-access']}`;
    const roofText = calls.find((c) => c.method === 'fillText' && c.text === roofLabel);
    expect(roofText).toBeTruthy();
    expect(roofText!.fillStyle).toBe('#ffffff');
    expect(roofText!.font?.startsWith('bold')).toBe(true);
    // Other access labels are not bold/selected.
    const other = calls.find((c) => c.method === 'fillText' && c.text === `Casa Teste · ${BUILDING_ACCESS_SHORT['interior-access']}`);
    expect(other!.fillStyle).toBe(INTERIOR_COLOR);
    expect(other!.font?.startsWith('bold')).toBe(false);
  });

  it('distinguishes accessible buildings and marks the Lote 11 terrace on the minimap', () => {
    const { ctx, calls } = createRecordingContext(190);
    drawMinimap(ctx, WORLD, STATE);

    // Accessible building footprints use their access colour (4-corner polygon).
    for (const color of [INTERIOR_COLOR, ROOFTOP_COLOR, LANDMARK_COLOR]) {
      const footprint = calls.find(
        (c) =>
          c.method === 'fill' &&
          c.fillStyle === color &&
          c.path !== undefined &&
          c.path.filter((part) => part.startsWith('L')).length === 3,
      );
      expect(footprint, `minimap footprint ${color}`).toBeTruthy();
    }
    // Accessible footprints get the subtle dark veil (globalAlpha 0.45).
    const veils = calls.filter((c) => c.method === 'fill' && c.fillStyle === '#141b18' && c.globalAlpha === 0.45);
    expect(veils).toHaveLength(3); // interior + rooftop + landmark near player

    // Interior and landmark markers are circles (r 3.2) in their access colour.
    const circles = (color: string): number =>
      calls.filter((c) => c.method === 'fill' && c.fillStyle === color && c.path?.includes('A3.2')).length;
    expect(circles(INTERIOR_COLOR)).toBe(1);
    expect(circles(LANDMARK_COLOR)).toBe(1);

    // Rooftop/terrace marker is a triangle (▲) in the rooftop colour; the far
    // landmark is outside the minimap radius and must not appear as a marker.
    const triangles = calls.filter(
      (c) =>
        c.method === 'fill' &&
        c.fillStyle === ROOFTOP_COLOR &&
        c.path !== undefined &&
        c.path.filter((part) => part.startsWith('L')).length === 2 &&
        c.path.includes('Z'),
    );
    expect(triangles).toHaveLength(1);
    // Only one landmark marker circle exists near the player (the far one is culled).
    const landmarkCircles = calls.filter(
      (c) => c.method === 'fill' && c.fillStyle === LANDMARK_COLOR && c.path?.includes('A3.2'),
    );
    expect(landmarkCircles).toHaveLength(1);
    // Minimap does not write access text labels (kept clean; markers only).
    expect(calls.filter((c) => c.method === 'fillText' && c.text?.includes('Terraço'))).toHaveLength(0);
  });

  it('skips access markers when the map is showing an interior', () => {
    const { ctx, calls } = createRecordingContext(190);
    drawMinimap(ctx, WORLD, { ...STATE, interiorName: 'Cantina Mamadu' });
    expect(calls.some((c) => c.method === 'fill' && c.fillStyle === ROOFTOP_COLOR)).toBe(false);
    expect(calls.some((c) => c.method === 'fillText' && c.text === 'INTERIOR')).toBe(true);
  });
});
