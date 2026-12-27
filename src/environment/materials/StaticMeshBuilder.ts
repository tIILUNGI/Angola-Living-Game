import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CylinderGeometry,
  Euler,
  Group,
  Matrix4,
  Mesh,
  PlaneGeometry,
  Quaternion,
  SphereGeometry,
  Vector3,
} from 'three';
import type { Material } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Creates a box whose UVs are scaled to physical size so shared tiling
 * textures keep a consistent density on every surface.
 * Face order in BoxGeometry: +X, -X, +Y, -Y, +Z, -Z (4 vertices each).
 */
export function createBoxGeometry(
  width: number,
  height: number,
  depth: number,
  tileSize = 2,
): BufferGeometry {
  const geometry = new BoxGeometry(width, height, depth);
  if (tileSize > 0) {
    const uv = geometry.getAttribute('uv');
    const faceDims: readonly [number, number][] = [
      [depth, height],
      [depth, height],
      [width, depth],
      [width, depth],
      [width, height],
      [width, height],
    ];
    for (let face = 0; face < 6; face += 1) {
      const [du, dv] = faceDims[face];
      for (let corner = 0; corner < 4; corner += 1) {
        const index = face * 4 + corner;
        uv.setXY(index, (uv.getX(index) * du) / tileSize, (uv.getY(index) * dv) / tileSize);
      }
    }
    uv.needsUpdate = true;
  }
  return geometry;
}

/** Compose a local transform matrix (Euler XYZ order). */
export function localMatrix(
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0,
  sx = 1,
  sy = 1,
  sz = 1,
): Matrix4 {
  return new Matrix4().compose(
    new Vector3(x, y, z),
    new Quaternion().setFromEuler(new Euler(rx, ry, rz)),
    new Vector3(sx, sy, sz),
  );
}

export interface BoxOptions {
  readonly rx?: number;
  readonly ry?: number;
  readonly rz?: number;
  readonly uvTile?: number;
}

export interface BuildOptions {
  readonly name?: string;
  readonly castShadow?: boolean;
  readonly receiveShadow?: boolean;
}

/**
 * Collects transformed geometry and merges it into one mesh per material.
 * This keeps draw calls low for detailed facades and street furniture while
 * still letting the scene graph (and GPU) release everything on dispose.
 */
export class StaticMeshBuilder {
  private readonly buckets = new Map<Material, BufferGeometry[]>();

  public get partCount(): number {
    let count = 0;
    for (const list of this.buckets.values()) {
      count += list.length;
    }
    return count;
  }

  public get materialCount(): number {
    return this.buckets.size;
  }

  /** Adds a geometry in parent-local space. The geometry is consumed. */
  public addGeometry(
    geometry: BufferGeometry,
    material: Material,
    x = 0,
    y = 0,
    z = 0,
    opts: BoxOptions & { readonly parent?: Matrix4; readonly sx?: number; readonly sy?: number; readonly sz?: number } = {},
  ): this {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    geometry.dispose();
    const matrix = localMatrix(
      x,
      y,
      z,
      opts.rx ?? 0,
      opts.ry ?? 0,
      opts.rz ?? 0,
      opts.sx ?? 1,
      opts.sy ?? 1,
      opts.sz ?? 1,
    );
    if (opts.parent) {
      matrix.premultiply(opts.parent);
    }
    flat.applyMatrix4(matrix);
    // mergeGeometries requires a consistent attribute set.
    if (!flat.getAttribute('uv')) {
      const count = flat.getAttribute('position').count;
      flat.setAttribute('uv', new BufferAttribute(new Float32Array(count * 2), 2));
    }
    for (const name of Object.keys(flat.attributes)) {
      if (name !== 'position' && name !== 'normal' && name !== 'uv') {
        flat.deleteAttribute(name);
      }
    }
    let list = this.buckets.get(material);
    if (!list) {
      list = [];
      this.buckets.set(material, list);
    }
    list.push(flat);
    return this;
  }

  public addBox(
    material: Material,
    width: number,
    height: number,
    depth: number,
    x: number,
    y: number,
    z: number,
    opts: BoxOptions & { readonly parent?: Matrix4 } = {},
  ): this {
    const tile = opts.uvTile ?? 2;
    const geometry = createBoxGeometry(width, height, depth, tile);
    const flat = geometry.toNonIndexed();
    geometry.dispose();
    const matrix = localMatrix(x, y, z, opts.rx ?? 0, opts.ry ?? 0, opts.rz ?? 0);
    if (opts.parent) {
      matrix.premultiply(opts.parent);
    }
    flat.applyMatrix4(matrix);
    let list = this.buckets.get(material);
    if (!list) {
      list = [];
      this.buckets.set(material, list);
    }
    list.push(flat);
    return this;
  }

  public addCylinder(
    material: Material,
    radiusTop: number,
    radiusBottom: number,
    height: number,
    segments: number,
    x: number,
    y: number,
    z: number,
    opts: BoxOptions & {
      readonly parent?: Matrix4;
      readonly openEnded?: boolean;
      readonly sx?: number;
      readonly sz?: number;
    } = {},
  ): this {
    const geometry = new CylinderGeometry(radiusTop, radiusBottom, height, segments, 1, opts.openEnded ?? false);
    this.addGeometry(geometry, material, x, y, z, opts);
    return this;
  }

  public addSphere(
    material: Material,
    radius: number,
    x: number,
    y: number,
    z: number,
    opts: BoxOptions & {
      readonly parent?: Matrix4;
      readonly widthSegments?: number;
      readonly heightSegments?: number;
      readonly sx?: number;
      readonly sy?: number;
      readonly sz?: number;
    } = {},
  ): this {
    const geometry = new SphereGeometry(
      radius,
      opts.widthSegments ?? 12,
      opts.heightSegments ?? 8,
    );
    this.addGeometry(geometry, material, x, y, z, opts);
    return this;
  }

  public addPlane(
    material: Material,
    width: number,
    height: number,
    x: number,
    y: number,
    z: number,
    opts: BoxOptions & { readonly parent?: Matrix4 } = {},
  ): this {
    const geometry = new PlaneGeometry(width, height);
    const flat = geometry.toNonIndexed();
    geometry.dispose();
    const matrix = localMatrix(x, y, z, opts.rx ?? 0, opts.ry ?? 0, opts.rz ?? 0);
    if (opts.parent) {
      matrix.premultiply(opts.parent);
    }
    flat.applyMatrix4(matrix);
    let list = this.buckets.get(material);
    if (!list) {
      list = [];
      this.buckets.set(material, list);
    }
    list.push(flat);
    return this;
  }

  /**
   * Merges all collected geometry into a Group with one mesh per material.
   * The builder is emptied; the group owns all resulting geometries.
   */
  public build(options: BuildOptions = {}): Group {
    const group = new Group();
    if (options.name) {
      group.name = options.name;
    }
    group.userData.castShadow = options.castShadow ?? true;
    group.userData.receiveShadow = options.receiveShadow ?? true;

    for (const [material, geometries] of this.buckets) {
      if (geometries.length === 0) {
        continue;
      }
      const merged = mergeGeometries(geometries, false);
      for (const geometry of geometries) {
        geometry.dispose();
      }
      if (!merged) {
        continue;
      }
      merged.computeBoundingBox();
      merged.computeBoundingSphere();
      const mesh = new Mesh(merged, material);
      mesh.castShadow = group.userData.castShadow as boolean;
      mesh.receiveShadow = group.userData.receiveShadow as boolean;
      mesh.name = options.name ? `${options.name}:${material.name || 'material'}` : material.name;
      group.add(mesh);
    }
    this.buckets.clear();
    return group;
  }

  /** Drops collected geometry without building (error/cleanup path). */
  public clear(): void {
    for (const geometries of this.buckets.values()) {
      for (const geometry of geometries) {
        geometry.dispose();
      }
    }
    this.buckets.clear();
  }
}
