import {
  BoxGeometry,
  BufferGeometry,
  CapsuleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  LatheGeometry,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  Quaternion,
  SphereGeometry,
  Vector2,
  Vector3,
  type Material,
  type MeshStandardMaterialParameters,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/**
 * Shared procedural modelling helpers used by the Stage 5.2 avatars and the
 * reference sedan. Keeping these primitives in one place makes it cheap to
 * add anatomy / body panels without importing external assets.
 */

export interface LoftSection {
  readonly y: number;
  readonly rx: number;
  readonly rz: number;
  readonly z?: number;
  readonly x?: number;
}

export interface LoftOptions {
  /** Half-angle (radians) left open at the front (+Z). 0 produces a closed tube. */
  readonly gap?: number;
  readonly segments?: number;
  readonly capTop?: boolean;
  readonly capBottom?: boolean;
}

/**
 * Builds a smooth body volume from horizontal elliptical sections.
 * Vertices are laid out so that a positive gap opens the garment at the front.
 */
export function createLoftGeometry(
  sections: readonly LoftSection[],
  options: LoftOptions = {},
): BufferGeometry {
  const gap = Math.max(0, Math.min(Math.PI * 0.95, options.gap ?? 0));
  const segs = options.segments ?? 18;
  const rows = sections.length;
  const closed = gap <= 1e-5;
  const start = closed ? 0 : gap;
  const end = closed ? Math.PI * 2 : Math.PI * 2 - gap;
  const cols = segs + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const yMin = sections[0]?.y ?? 0;
  const yMax = sections[rows - 1]?.y ?? 1;
  const yRange = Math.max(1e-5, yMax - yMin);

  for (let r = 0; r < rows; r += 1) {
    const s = sections[r]!;
    for (let c = 0; c < cols; c += 1) {
      const t = c / segs;
      const theta = start + (end - start) * t;
      positions.push(
        (s.x ?? 0) + Math.sin(theta) * s.rx,
        s.y,
        (s.z ?? 0) + Math.cos(theta) * s.rz,
      );
      uvs.push(t, (s.y - yMin) / yRange);
    }
  }

  for (let r = 0; r < rows - 1; r += 1) {
    for (let c = 0; c < segs; c += 1) {
      const a = r * cols + c;
      const b = r * cols + c + 1;
      const d = (r + 1) * cols + c + 1;
      const e = (r + 1) * cols + c;
      // Winding: tangential x vertical points outwards.
      indices.push(a, b, e);
      indices.push(b, d, e);
    }
  }

  if (closed) {
    if (options.capBottom !== false) {
      const bottom = sections[0]!;
      const center = positions.length / 3;
      positions.push(bottom.x ?? 0, bottom.y, bottom.z ?? 0);
      uvs.push(0.5, 0.5);
      for (let c = 0; c < segs; c += 1) {
        indices.push(center, c + 1, c);
      }
    }
    if (options.capTop !== false) {
      const top = sections[rows - 1]!;
      const center = positions.length / 3;
      positions.push(top.x ?? 0, top.y, top.z ?? 0);
      uvs.push(0.5, 0.5);
      const base = (rows - 1) * cols;
      for (let c = 0; c < segs; c += 1) {
        indices.push(center, base + c, base + c + 1);
      }
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Closed, rounded limb built with a lathe profile. The pivot sits at local
 * y = 0 and the limb hangs down to y = -length (with soft rounded ends).
 */
export function createLimbGeometry(
  length: number,
  radiusTop: number,
  radiusBottom: number,
  bulge = 0,
  radialSegments = 10,
): BufferGeometry {
  const capTop = Math.min(radiusTop * 0.7, 0.035);
  const capBottom = Math.min(radiusBottom * 0.7, 0.035);
  const points: Vector2[] = [];
  points.push(new Vector2(0.0001, -length - capBottom));
  points.push(new Vector2(radiusBottom * 0.56, -length - capBottom * 0.72));
  points.push(new Vector2(radiusBottom * 0.9, -length - capBottom * 0.18));
  const steps = 7;
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const radius = radiusBottom + (radiusTop - radiusBottom) * t + Math.sin(Math.PI * t) * bulge;
    points.push(new Vector2(Math.max(0.0005, radius), -length + t * length));
  }
  points.push(new Vector2(radiusTop * 0.68, capTop * 0.7));
  points.push(new Vector2(0.0001, capTop));
  return new LatheGeometry(points, radialSegments);
}

export function roundedBoxGeometry(
  width: number,
  height: number,
  depth: number,
  radius = 0.02,
  segments = 2,
): BufferGeometry {
  const safeRadius = Math.max(0.001, Math.min(radius, Math.min(width, height, depth) * 0.48));
  return new RoundedBoxGeometry(width, height, depth, segments, safeRadius);
}

export function sphereGeometry(radius: number, widthSegments = 12, heightSegments = 8): BufferGeometry {
  return new SphereGeometry(radius, widthSegments, heightSegments);
}

export function capsuleGeometry(radius: number, length: number, radialSegments = 6, capSegments = 3): BufferGeometry {
  return new CapsuleGeometry(radius, length, capSegments, radialSegments);
}

export function quadGeometry(
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  c: readonly [number, number, number],
  d: readonly [number, number, number],
): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute([
    ...a,
    ...b,
    ...c,
    ...d,
  ], 3));
  geometry.setAttribute('uv', new Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.computeVertexNormals();
  return geometry;
}

export function pbrMaterial(params: MeshStandardMaterialParameters): MeshStandardMaterial {
  return new MeshStandardMaterial(params);
}

/** Creates a double-sided quad mesh (used for glass panes). */
export function createPane(
  material: Material,
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  c: readonly [number, number, number],
  d: readonly [number, number, number],
  name = 'pane',
): Mesh {
  const mesh = new Mesh(quadGeometry(a, b, c, d), material);
  mesh.name = name;
  mesh.material.side = DoubleSide;
  return mesh;
}

export interface MeshTransform {
  readonly rx?: number;
  readonly ry?: number;
  readonly rz?: number;
  readonly sx?: number;
  readonly sy?: number;
  readonly sz?: number;
  readonly cast?: boolean;
  readonly receive?: boolean;
}

export function addMesh(
  parent: Object3D,
  geometry: BufferGeometry,
  material: Material,
  x = 0,
  y = 0,
  z = 0,
  name = '',
  transform: MeshTransform = {},
): Mesh {
  const mesh = new Mesh(geometry, material);
  mesh.name = name;
  mesh.position.set(x, y, z);
  mesh.rotation.set(transform.rx ?? 0, transform.ry ?? 0, transform.rz ?? 0);
  mesh.scale.set(transform.sx ?? 1, transform.sy ?? 1, transform.sz ?? 1);
  mesh.castShadow = transform.cast ?? true;
  mesh.receiveShadow = transform.receive ?? true;
  if (name) mesh.name = name;
  parent.add(mesh);
  return mesh;
}

/**
 * Rectangular beam between two local points. Used for straps, zipper trims,
 * pillars and other structural elements.
 */
export function addBeam(
  parent: Object3D,
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  width: number,
  depth: number,
  material: Material,
  name = 'beam',
  cast = true,
): Mesh {
  const start = new Vector3(...a);
  const end = new Vector3(...b);
  const direction = end.clone().sub(start);
  const length = Math.max(1e-4, direction.length());
  const geometry = new BoxGeometry(width, length, depth);
  const mesh = new Mesh(geometry, material);
  mesh.name = name;
  mesh.position.copy(start).add(end).multiplyScalar(0.5);
  mesh.quaternion.copy(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), direction.normalize()));
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/** Creates a cylindrical rod between two local points. */
export function addRod(
  parent: Object3D,
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  radius: number,
  material: Material,
  name = 'rod',
  radialSegments = 8,
  cast = true,
): Mesh {
  const start = new Vector3(...a);
  const end = new Vector3(...b);
  const direction = end.clone().sub(start);
  const length = Math.max(1e-4, direction.length());
  const geometry = new CylinderGeometry(radius, radius, length, radialSegments);
  const mesh = new Mesh(geometry, material);
  mesh.name = name;
  mesh.position.copy(start).add(end).multiplyScalar(0.5);
  mesh.quaternion.copy(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), direction.normalize()));
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function shadeHex(hex: number, factor: number): number {
  const c = new Color(hex);
  c.multiplyScalar(factor);
  return c.getHex();
}

export function mixHex(a: number, b: number, t: number): number {
  const ca = new Color(a);
  const cb = new Color(b);
  return ca.lerp(cb, Math.max(0, Math.min(1, t))).getHex();
}
