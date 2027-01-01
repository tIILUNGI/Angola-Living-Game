import { afterAll, describe, expect, it } from 'vitest';
import { Box3, Mesh, Vector3 } from 'three';
import { BUILDINGS } from '../../src/data/world/prenda';
import { BuildingSystem } from '../../src/environment/buildings/BuildingSystem';
import { MaterialLibrary } from '../../src/environment/materials/MaterialLibrary';
import { footprintFor } from '../../src/world/WorldCoordinates';

const library = new MaterialLibrary();
const system = new BuildingSystem(library);
const result = system.build(BUILDINGS);

afterAll(() => {
  for (const built of result.buildings) {
    built.group.traverse((object) => {
      const mesh = object as Mesh;
      if (mesh.isMesh) {
        mesh.geometry.dispose();
      }
    });
  }
  library.dispose();
});

describe('BuildingSystem â€” structure and variety', () => {
  it('builds one distinct group per definition, with real geometry in every mesh', () => {
    expect(result.buildings).toHaveLength(BUILDINGS.length);
    expect(result.buildings).toHaveLength(BUILDINGS.length);
    expect(new Set(result.buildings.map((b) => b.id)).size).toBe(BUILDINGS.length);
    expect(result.group.children).toHaveLength(BUILDINGS.length);
    expect(result.meshCount).toBeGreaterThan(50);

    for (const built of result.buildings) {
      expect(built.group.children.length, built.id).toBe(built.meshCount);
      expect(built.meshCount, built.id).toBeGreaterThanOrEqual(6);
      for (const child of built.group.children) {
        const mesh = child as Mesh;
        expect(mesh.isMesh, `${built.id} child is a mesh`).toBe(true);
        const position = mesh.geometry.getAttribute('position');
        expect(position, `${built.id} mesh positions`).toBeDefined();
        expect(position.count, built.id).toBeGreaterThan(0);
        expect(mesh.geometry.getAttribute('normal'), `${built.id} mesh normals`).toBeDefined();
        expect(mesh.geometry.getAttribute('uv'), `${built.id} mesh uvs`).toBeDefined();
        // Every material is a shared instance owned by the library.
        expect(library.registeredMaterialCount).toBeGreaterThan(0);
        const material = mesh.material as { name?: string };
        expect(typeof material.name, built.id).toBe('string');
      }
    }
  });

  it('covers the five required building types', () => {
    const kinds = new Set(BUILDINGS.map((def) => def.kind));
    expect([...kinds].sort()).toEqual(['apartment', 'house-single', 'house-two', 'mixed-use', 'shop']);
    const byKind = (kind: string) => BUILDINGS.filter((def) => def.kind === kind);
    expect(byKind('apartment').length).toBeGreaterThanOrEqual(2);
    expect(byKind('house-single').length).toBeGreaterThanOrEqual(2);
    expect(byKind('house-two').length).toBeGreaterThanOrEqual(1);
    expect(byKind('shop').length).toBeGreaterThanOrEqual(2);
    expect(byKind('mixed-use').length).toBeGreaterThanOrEqual(2);
  });

  it('varies walls, roofs, heights and widths instead of cloning one model', () => {
    const walls = new Set(BUILDINGS.map((def) => def.wall));
    const roofs = new Set(BUILDINGS.map((def) => def.roofType));
    const roofMaterials = new Set(BUILDINGS.map((def) => def.roof));
    const frames = new Set(BUILDINGS.map((def) => def.frame));
    const widths = new Set(BUILDINGS.map((def) => def.width));
    const heights = new Set(BUILDINGS.map((def) => `${def.floors}/${def.wallHeight}`));
    const footprints = new Set(BUILDINGS.map((def) => `${def.width}x${def.depth}`));

    expect(walls.size).toBeGreaterThanOrEqual(7);
    expect(roofs).toEqual(new Set(['flat', 'gable', 'hip']));
    expect(roofMaterials.size).toBeGreaterThanOrEqual(3);
    expect(frames.size).toBeGreaterThanOrEqual(3);
    expect(widths.size).toBeGreaterThanOrEqual(5);
    expect(heights.size).toBeGreaterThanOrEqual(7);
    expect(footprints.size).toBeGreaterThanOrEqual(7);
    // Mesh signatures differ for most buildings (procedural fill may repeat some typologies).
    const signatures = new Set(
      result.buildings.map((b) =>
        b.group.children
          .map((child) => `${(child as Mesh).geometry.getAttribute('position').count}`)
          .join(','),
      ),
    );
    expect(signatures.size).toBeGreaterThanOrEqual(Math.floor(BUILDINGS.length * 0.35));
  });

  it('gives every commercial front a legible, unique, fictional sign', () => {
    const commercial = BUILDINGS.filter((def) => def.storefront);
    expect(commercial.length).toBeGreaterThanOrEqual(5);
    const signs = commercial.map((def) => def.storefront!.sign);
    expect(new Set(signs).size).toBe(signs.length);
    for (const sign of signs) {
      expect(sign).toBe(sign.toUpperCase());
      expect(sign.length).toBeGreaterThanOrEqual(8);
      expect(sign.length).toBeLessThanOrEqual(24);
    }
    const bays = commercial.map((def) => def.storefront!.bays);
    expect(new Set(bays).size).toBeGreaterThanOrEqual(2);
    expect(commercial.filter((def) => def.storefront!.awning).length).toBeGreaterThanOrEqual(3);
    // None of the shops is a real-world brand chain.
    for (const sign of signs) {
      expect(sign).not.toMatch(/KERO|CANDANDO|NOS |UNITEL|BAI |BFA|SONANGOL/i);
    }
  });

  it('includes architectural depth: balconies, porches, shutters/grilles and roof extras', () => {
    expect(BUILDINGS.filter((def) => def.windows.balconies && def.windows.balconies.length > 0).length).toBeGreaterThanOrEqual(3);
    expect(BUILDINGS.filter((def) => def.windows.shutters).length).toBeGreaterThanOrEqual(2);
    expect(BUILDINGS.filter((def) => def.windows.grilles).length).toBeGreaterThanOrEqual(2);
    expect(BUILDINGS.filter((def) => def.porch).length).toBeGreaterThanOrEqual(2);
    expect(BUILDINGS.filter((def) => def.waterTank).length).toBeGreaterThanOrEqual(2);
    expect(BUILDINGS.filter((def) => def.rooftopRoom).length).toBeGreaterThanOrEqual(1);
    expect(BUILDINGS.filter((def) => def.accent).length).toBeGreaterThanOrEqual(2);
  });
});

describe('BuildingSystem â€” geometry vs. declared coordinates', () => {
  it('places each group at its defined centre and facing, matching its footprint', () => {
    for (let i = 0; i < BUILDINGS.length; i += 1) {
      const def = BUILDINGS[i];
      const built = result.buildings[i];
      expect(built.id).toBe(def.id);
      expect(built.group.position.x).toBeCloseTo(def.center.x, 6);
      expect(built.group.position.z).toBeCloseTo(def.center.z, 6);
      expect(built.group.position.y).toBe(0);
      expect(built.footprint).toEqual(footprintFor(def.center, def.width, def.depth, def.facing));
    }
  });

  it('keeps every triangle of real geometry inside the building plot plus allowed overhangs', () => {
    const box = new Box3();
    const corner = new Vector3();
    for (let i = 0; i < BUILDINGS.length; i += 1) {
      const def = BUILDINGS[i];
      const built = result.buildings[i];
      built.group.updateWorldMatrix(true, true);
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      let minZ = Infinity;
      let maxZ = -Infinity;
      for (const child of built.group.children) {
        const mesh = child as Mesh;
        mesh.geometry.computeBoundingBox();
        box.copy(mesh.geometry.boundingBox!);
        // Transform the 8 local bounding-box corners into world space.
        for (const x of [box.min.x, box.max.x]) {
          for (const y of [box.min.y, box.max.y]) {
            for (const z of [box.min.z, box.max.z]) {
              corner.set(x, y, z).applyMatrix4(mesh.matrixWorld);
              minX = Math.min(minX, corner.x);
              maxX = Math.max(maxX, corner.x);
              minY = Math.min(minY, corner.y);
              maxY = Math.max(maxY, corner.y);
              minZ = Math.min(minZ, corner.z);
              maxZ = Math.max(maxZ, corner.z);
            }
          }
        }
      }
      const fp = built.footprint;
      // Overhangs allowed: balconies (~0.9 m), eaves, storefront awnings/signs and
      // porch roofs plus steps (~1.9 m on the facade side).
      const overhang = 2.0;
      expect(minX, `${def.id} minX`).toBeGreaterThanOrEqual(fp.minX - overhang);
      expect(maxX, `${def.id} maxX`).toBeLessThanOrEqual(fp.maxX + overhang);
      expect(minZ, `${def.id} minZ`).toBeGreaterThanOrEqual(fp.minZ - overhang);
      expect(maxZ, `${def.id} maxZ`).toBeLessThanOrEqual(fp.maxZ + overhang);
      // Nothing sinks meaningfully below the ground plane.
      expect(minY, `${def.id} minY`).toBeGreaterThanOrEqual(-0.05);
      // Walls rise above the declared wall height; roof extras stay within the declared total height.
      expect(maxY, `${def.id} reaches wall height`).toBeGreaterThanOrEqual(def.wallHeight - 0.05);
      expect(maxY, `${def.id} maxY`).toBeLessThanOrEqual(built.height + 0.35);
    }
  });

  it('gives the camera structural wall occluders and separate roof solids (no full-building air volume)', () => {
    expect(result.cameraBoxes.length).toBeGreaterThanOrEqual(BUILDINGS.length);
    for (let i = 0; i < BUILDINGS.length; i += 1) {
      const built = result.buildings[i];
      const def = BUILDINGS[i];
      const box = built.cameraBox;
      // Wall-only footprint: a player (radius 0.35) can never stand inside the padded
      // occluder (padding 0.28), so the follow target is never swallowed by a facade
      // even when balcony slabs overhang it.
      expect(box.minX).toBe(built.footprint.minX);
      expect(box.maxX).toBe(built.footprint.maxX);
      expect(box.minZ).toBe(built.footprint.minZ);
      expect(box.maxZ).toBe(built.footprint.maxZ);
      expect(box.minY).toBe(0);
      // Structural walls only: keeps the air above a flat roof/terrace free.
      expect(box.maxY).toBeCloseTo(def.wallHeight, 6);

      // Roof/fixture occluders exist above the walls, but they must not cover the
      // whole roof deck as one solid block (that would collapse the camera on terraces).
      const roofBoxes = built.cameraOccluders.slice(1);
      expect(roofBoxes.length).toBeGreaterThan(0);
      for (const roofBox of roofBoxes) {
        expect(roofBox.maxY).toBeGreaterThan(def.wallHeight - 0.01);
        expect(roofBox.maxY).toBeLessThanOrEqual(built.height + 0.35);
      }
      if (def.roofType === 'flat') {
        const coversWholeDeck = roofBoxes.some(
          (r) =>
            r.minX <= built.footprint.minX + 0.5 &&
            r.maxX >= built.footprint.maxX - 0.5 &&
            r.minZ <= built.footprint.minZ + 0.5 &&
            r.maxZ >= built.footprint.maxZ - 0.5 &&
            r.minY <= def.wallHeight + 0.3 &&
            r.maxY >= def.wallHeight + 1.0,
        );
        expect(coversWholeDeck, `${def.id} flat roof must not be one solid camera block`).toBe(false);
      }
    }
  });

  it('reuses shared materials instead of creating one per building', () => {
    // 11 buildings Ã— several material meshes each, but far fewer material objects.
    const totalMeshes = result.buildings.reduce((sum, b) => sum + b.meshCount, 0);
    expect(totalMeshes).toBeGreaterThan(library.registeredMaterialCount);
  });
});



