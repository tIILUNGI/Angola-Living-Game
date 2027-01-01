import { describe, expect, it } from 'vitest';
import { Box3, Vector3 } from 'three';
import {
  createLimbGeometry,
  createLoftGeometry,
  roundedBoxGeometry,
  shadeHex,
  mixHex,
} from '../../src/visual/VisualKit';
import { VisualTextures } from '../../src/visual/ProceduralTextures';
import { VehicleModel } from '../../src/vehicles/rendering/VehicleModel';
import { COMPACT_SEDAN } from '../../src/vehicles/config/DefaultVehicles';
import { PRENDA_NPC_DEFINITIONS } from '../../src/npc/NPCSpawnCatalog';
import { NPCRig, createNPCSharedResources } from '../../src/npc/NPCRig';

function bounds(geometry: { computeBoundingBox(): void; boundingBox: Box3 | null }): Box3 {
  geometry.computeBoundingBox();
  return geometry.boundingBox!.clone();
}

describe('VisualKit procedural helpers', () => {
  it('lofts elliptical sections into a capped volume with UVs', () => {
    const loft = createLoftGeometry(
      [
        { y: -0.3, rx: 0.14, rz: 0.1 },
        { y: 0.0, rx: 0.18, rz: 0.12 },
        { y: 0.3, rx: 0.12, rz: 0.09 },
      ],
      { segments: 12 },
    );
    const b = bounds(loft);
    expect(b.min.y).toBeCloseTo(-0.3, 5);
    expect(b.max.y).toBeCloseTo(0.3, 5);
    expect(b.max.x).toBeCloseTo(0.18, 5);
    expect(b.max.z).toBeCloseTo(0.12, 5);
    expect(loft.getAttribute('uv')).toBeTruthy();
    expect(loft.getAttribute('normal')).toBeTruthy();
    expect(loft.index!.count).toBeGreaterThan(12 * 2 * 2);
  });

  it('opens the loft when a front gap is requested and skips caps', () => {
    const open = createLoftGeometry(
      [
        { y: -0.2, rx: 0.16, rz: 0.11 },
        { y: 0.2, rx: 0.16, rz: 0.11 },
      ],
      { gap: 0.5, segments: 10, capTop: false, capBottom: false },
    );
    // Open garment shell: no front vertices at theta = 0 (x = 0, z = +rz).
    const pos = open.getAttribute('position');
    let frontVertices = 0;
    for (let i = 0; i < pos.count; i += 1) {
      if (Math.abs(pos.getX(i)) < 1e-6 && pos.getZ(i) > 0.1) frontVertices += 1;
    }
    expect(frontVertices).toBe(0);
    expect(bounds(open).max.y).toBeCloseTo(0.2, 5);
  });

  it('builds limbs hanging from the pivot down to -length', () => {
    const limb = createLimbGeometry(0.42, 0.09, 0.064, 0.008, 10);
    const b = bounds(limb);
    expect(b.max.y).toBeGreaterThan(0);
    expect(b.max.y).toBeLessThan(0.04);
    expect(b.min.y).toBeLessThan(-0.42);
    expect(b.min.y).toBeGreaterThan(-0.46);
    expect(b.max.x).toBeGreaterThan(0.085);
    expect(b.min.x).toBeLessThan(-0.085);
  });

  it('creates rounded boxes close to the requested dimensions', () => {
    const box = roundedBoxGeometry(0.4, 0.2, 0.3, 0.03, 2);
    const b = bounds(box);
    expect(b.max.x - b.min.x).toBeCloseTo(0.4, 2);
    expect(b.max.y - b.min.y).toBeCloseTo(0.2, 2);
    expect(b.max.z - b.min.z).toBeCloseTo(0.3, 2);
  });

  it('clamps the rounded box radius on thin panels', () => {
    const thin = roundedBoxGeometry(0.3, 0.01, 0.2, 0.05, 1);
    expect(() => thin.computeBoundingBox()).not.toThrow();
    expect(bounds(thin).max.y - bounds(thin).min.y).toBeLessThan(0.02);
  });

  it('shades and mixes hex colours', () => {
    const darker = shadeHex(0x808080, 0.5);
    expect(darker).toBeLessThan(0x808080);
    expect(darker).toBeGreaterThan(0x202020);
    expect(shadeHex(0xffffff, 2)).toBe(0xffffff);
    expect(mixHex(0xff0000, 0x0000ff, 0)).toBe(0xff0000);
    expect(mixHex(0xff0000, 0x0000ff, 1)).toBe(0x0000ff);
    const mid = mixHex(0x000000, 0xffffff, 0.5);
    const r = (mid >> 16) & 255;
    expect(r).toBeGreaterThan(0x70);
    expect(r).toBeLessThan(0xe0);
    expect((mid >> 8) & 255).toBe(r);
  });
});

describe('ProceduralTextures Node guard', () => {
  it('returns null textures outside the browser instead of throwing', () => {
    expect(VisualTextures.capulana(0)).toBeNull();
    expect(VisualTextures.licensePlate('LD-52-09')).toBeNull();
    expect(VisualTextures.centerScreen()).toBeNull();
    expect(VisualTextures.cluster()).toBeNull();
    expect(VisualTextures.fabricBump()).toBeNull();
  });
});

describe('VehicleModel Stage 5.2', () => {
  it('builds the split body shell with an open cabin and cockpit displays', () => {
    const model = new VehicleModel(COMPACT_SEDAN);
    const names = new Set<string>();
    model.group.traverse((child) => names.add(child.name));
    for (const expected of [
      'vehicle-body-front',
      'vehicle-body-rear',
      'vehicle-body-side-1',
      'vehicle-body-side--1',
      'vehicle-dashboard',
      'vehicle-steering-rim',
      'vehicle-cluster-screen',
      'vehicle-screen',
      'vehicle-seat-driver-backrest',
      'vehicle-seat-passenger-backrest',
      'vehicle-rear-bench',
    ]) {
      expect(names.has(expected), expected).toBe(true);
    }
    expect(names.has('vehicle-body')).toBe(false);
  });

  it('tracks lamp state and drives emissive intensities', () => {
    const model = new VehicleModel(COMPACT_SEDAN);
    model.setLights(0, false, false);
    expect(model.getLightState()).toEqual({ nightFactor: 0, braking: false, reversing: false });
    const screen = model.group.getObjectByName('vehicle-screen') as { material?: { emissiveIntensity: number } };
    const dayIntensity = screen.material!.emissiveIntensity;
    expect(dayIntensity).toBeGreaterThan(0.5);

    model.setLights(1, true, true);
    expect(model.getLightState()).toEqual({ nightFactor: 1, braking: true, reversing: true });
    expect(screen.material!.emissiveIntensity).toBeGreaterThan(dayIntensity);
    expect(model.group.getObjectByName('vehicle-screen-bezel')).toBeTruthy();
  });

  it('exposes pose and wheel animation without errors', () => {
    const model = new VehicleModel(COMPACT_SEDAN);
    model.setPose(1, 0, 2, 0.5);
    expect(model.group.position.x).toBe(1);
    expect(model.group.position.z).toBe(2);
    expect(model.group.rotation.y).toBeCloseTo(0.5, 5);
    expect(() => model.animateWheels(2.5, 0.2, 0.016)).not.toThrow();
    const wheel = model.group.getObjectByName('vehicle-steering-wheel');
    expect(wheel).toBeTruthy();
    expect(Math.abs((wheel as unknown as { rotation: { z: number } }).rotation.z)).toBeGreaterThan(0.1);
  });
});

describe('NPC Stage 5.2 rig diversity', () => {
  it('enriches every catalogue NPC while preserving ids, spawns and personalities', () => {
    expect(PRENDA_NPC_DEFINITIONS.length).toBeGreaterThanOrEqual(26);
    const ids = new Set<string>();
    for (const def of PRENDA_NPC_DEFINITIONS) {
      expect(ids.has(def.id), `duplicate id ${def.id}`).toBe(false);
      ids.add(def.id);
      expect(def.appearance.silhouette, def.id).toBeTruthy();
      expect(def.appearance.outfit, def.id).toBeTruthy();
      expect(def.appearance.hairStyle, def.id).toBeTruthy();
      expect(Array.isArray(def.appearance.accessories), def.id).toBe(true);
      expect(def.personality ?? def.role ?? def.routine, def.id).toBeTruthy();
    }
    const outfits = new Set(PRENDA_NPC_DEFINITIONS.map((d) => d.appearance.outfit));
    const hair = new Set(PRENDA_NPC_DEFINITIONS.map((d) => d.appearance.hairStyle));
    expect(outfits.size).toBeGreaterThanOrEqual(6);
    expect(hair.size).toBeGreaterThanOrEqual(7);
  });

  it('builds merged, detail-aware rigs and disposes per-NPC resources', () => {
    const shared = createNPCSharedResources();
    const female = PRENDA_NPC_DEFINITIONS.find((d) => d.appearance.outfit === 'dress')!;
    const male = PRENDA_NPC_DEFINITIONS.find((d) => d.appearance.facialHair === 'full')!;
    const rigF = new NPCRig(shared, female.appearance);
    const rigM = new NPCRig(shared, male.appearance);
    for (const rig of [rigF, rigM]) {
      expect(rig.object3D.getObjectByName('npc-torso-mesh')).toBeTruthy();
      expect(rig.object3D.getObjectByName('npc-head-mesh')).toBeTruthy();
      expect(rig.head.parent).toBe(rig.character);
      expect(rig.forearmL.parent).toBe(rig.armL);
      expect(rig.shinR.parent).toBe(rig.legR);
      rig.setProp('phone');
      expect(rig.propPhone.visible).toBe(true);
      rig.setProp('none');
      expect(rig.propPhone.visible).toBe(false);
    }
    // Merged meshes: a handful per pivot (one per material) including detail
    // tiers; far NPCs hide the detail groups via setDetail('low').
    let meshes = 0;
    rigF.object3D.traverse((o) => {
      if ((o as { isMesh?: boolean }).isMesh) meshes += 1;
    });
    expect(meshes).toBeLessThan(60);

    rigF.setDetail('low');
    expect(rigF.getDetail()).toBe('low');
    let visibleLow = 0;
    rigF.object3D.traverseVisible((o) => {
      if ((o as { isMesh?: boolean }).isMesh) visibleLow += 1;
    });
    expect(visibleLow).toBeLessThan(meshes);
    expect(visibleLow).toBeLessThanOrEqual(32);
    rigF.setDetail('high');
    let visibleHigh = 0;
    rigF.object3D.traverseVisible((o) => {
      if ((o as { isMesh?: boolean }).isMesh) visibleHigh += 1;
    });
    expect(visibleHigh).toBe(meshes - 3); // three held props stay hidden until setProp
    expect(visibleHigh).toBeGreaterThan(visibleLow);

    expect(() => rigF.dispose()).not.toThrow();
    expect(() => rigM.dispose()).not.toThrow();
    expect(() => shared.dispose()).not.toThrow();
  });

  it('keeps feet at the origin and respects transform and pose offsets', () => {
    const shared = createNPCSharedResources();
    const rig = new NPCRig(shared, PRENDA_NPC_DEFINITIONS[0]!.appearance);
    rig.setTransform(3, 2, -4, 1.2, 0.5);
    expect(rig.object3D.position.x).toBe(3);
    expect(rig.object3D.position.y).toBe(0.5);
    expect(rig.object3D.rotation.y).toBeCloseTo(1.2, 5);
    expect(rig.character.position.y).toBeCloseTo(1.5, 5);
    rig.setPoseOffsetY(-0.3);
    expect(rig.character.position.y).toBeCloseTo(1.2, 5);
    expect(rig.getPoseOffsetY()).toBeCloseTo(-0.3, 5);
    const head = new Vector3();
    rig.head.getWorldPosition(head);
    expect(head.y).toBeGreaterThan(1.2);
    rig.dispose();
    shared.dispose();
  });
});
