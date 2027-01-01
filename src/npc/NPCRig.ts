import {
  BoxGeometry,
  CapsuleGeometry,
  CircleGeometry,
  CylinderGeometry,
  DoubleSide,
  Euler,
  Float32BufferAttribute,
  Group,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  type BufferGeometry,
  type Material,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { VisualTextures } from '../visual/ProceduralTextures';
import {
  createLimbGeometry,
  createLoftGeometry,
  mixHex,
  roundedBoxGeometry,
  shadeHex,
} from '../visual/VisualKit';
import type {
  NPCAccessory,
  NPCAppearance,
  NPCBottoms,
  NPCOutfit,
  NPCSilhouette,
} from './NPCTypes';

export type NPCDetailLevel = 'high' | 'mid' | 'low';

/**
 * Geometries shared by every NPC (disposed once by the manager). The legacy
 * keys are kept for compatibility; the new keys feed the richer Stage 5.2
 * face, hair, accessory and prop parts.
 */
export interface NPCSharedResources {
  readonly geometries: {
    readonly torso: BufferGeometry;
    readonly hips: BufferGeometry;
    readonly neck: BufferGeometry;
    readonly head: BufferGeometry;
    readonly hairCap: SphereGeometry;
    readonly hairAfro: SphereGeometry;
    readonly hairBack: SphereGeometry;
    readonly bun: SphereGeometry;
    readonly capCrown: SphereGeometry;
    readonly capBrim: BufferGeometry;
    readonly capButton: SphereGeometry;
    readonly upperArm: BufferGeometry;
    readonly lowerArm: BufferGeometry;
    readonly hand: BufferGeometry;
    readonly handThumb: CapsuleGeometry;
    readonly finger: CapsuleGeometry;
    readonly upperLeg: BufferGeometry;
    readonly lowerLeg: BufferGeometry;
    readonly foot: BufferGeometry;
    readonly sole: BufferGeometry;
    readonly bag: BufferGeometry;
    readonly apron: BufferGeometry;
    readonly phone: BufferGeometry;
    readonly book: BufferGeometry;
    readonly cup: BufferGeometry;
    readonly eyeWhite: SphereGeometry;
    readonly iris: SphereGeometry;
    readonly pupil: SphereGeometry;
    readonly eyelid: SphereGeometry;
    readonly lowerLid: SphereGeometry;
    readonly brow: BufferGeometry;
    readonly cheek: SphereGeometry;
    readonly noseBridge: SphereGeometry;
    readonly noseTip: SphereGeometry;
    readonly noseWing: SphereGeometry;
    readonly ear: SphereGeometry;
    readonly earInner: SphereGeometry;
    readonly lipUpper: BufferGeometry;
    readonly lipLower: BufferGeometry;
    readonly mouthLine: BufferGeometry;
    readonly goatee: SphereGeometry;
    readonly fade: SphereGeometry;
    readonly glassesFrame: TorusGeometry;
    readonly glassesLens: CircleGeometry;
    readonly earring: TorusGeometry;
    readonly necklaceChain: TorusGeometry;
    readonly necklacePendant: SphereGeometry;
    readonly scarf: TorusGeometry;
    readonly torusCuff: TorusGeometry;
    readonly watchCase: CylinderGeometry;
    readonly watchFace: CylinderGeometry;
    readonly button: CylinderGeometry;
  };
  dispose(): void;
}

export function createNPCSharedResources(): NPCSharedResources {
  const geometries = {
    // Legacy placeholders (kept so old references keep type-checking).
    torso: new CapsuleGeometry(0.18, 0.32, 3, 8),
    hips: new BoxGeometry(0.3, 0.14, 0.18),
    neck: new CylinderGeometry(0.055, 0.07, 0.1, 8),
    head: new SphereGeometry(0.16, 10, 8),
    // Shared Stage 5.2 parts.
    hairCap: new SphereGeometry(0.109, 14, 9, 0, Math.PI * 2, 0, Math.PI * 0.55),
    hairAfro: new SphereGeometry(0.115, 12, 9),
    hairBack: new SphereGeometry(0.09, 12, 8),
    bun: new SphereGeometry(0.055, 10, 8),
    capCrown: new SphereGeometry(0.105, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2),
    capBrim: roundedBoxGeometry(0.165, 0.018, 0.125, 0.009, 2),
    capButton: new SphereGeometry(0.012, 6, 5),
    upperArm: new CapsuleGeometry(0.055, 0.22, 3, 6),
    lowerArm: new CapsuleGeometry(0.048, 0.2, 3, 6),
    hand: roundedBoxGeometry(0.064, 0.085, 0.03, 0.014, 2),
    handThumb: new CapsuleGeometry(0.0105, 0.032, 2, 5),
    finger: new CapsuleGeometry(0.0082, 0.034, 2, 5),
    upperLeg: new CapsuleGeometry(0.075, 0.28, 3, 6),
    lowerLeg: new CapsuleGeometry(0.062, 0.28, 3, 6),
    foot: roundedBoxGeometry(0.108, 0.085, 0.25, 0.03, 2),
    sole: roundedBoxGeometry(0.116, 0.026, 0.27, 0.01, 1),
    bag: roundedBoxGeometry(0.2, 0.24, 0.09, 0.03, 2),
    apron: roundedBoxGeometry(0.3, 0.44, 0.022, 0.012, 2),
    phone: new BoxGeometry(0.06, 0.11, 0.012),
    book: new BoxGeometry(0.14, 0.18, 0.03),
    cup: new CylinderGeometry(0.035, 0.03, 0.09, 8),
    eyeWhite: new SphereGeometry(0.02, 10, 8),
    iris: new SphereGeometry(0.0108, 9, 7),
    pupil: new SphereGeometry(0.0052, 7, 5),
    eyelid: new SphereGeometry(0.024, 10, 6),
    lowerLid: new SphereGeometry(0.018, 8, 5),
    brow: roundedBoxGeometry(0.055, 0.011, 0.016, 0.005, 1),
    cheek: new SphereGeometry(0.03, 8, 6),
    noseBridge: new SphereGeometry(0.018, 8, 6),
    noseTip: new SphereGeometry(0.027, 10, 8),
    noseWing: new SphereGeometry(0.017, 8, 6),
    ear: new SphereGeometry(0.022, 8, 6),
    earInner: new SphereGeometry(0.011, 6, 5),
    lipUpper: roundedBoxGeometry(0.064, 0.012, 0.02, 0.006, 2),
    lipLower: roundedBoxGeometry(0.056, 0.014, 0.022, 0.007, 2),
    mouthLine: roundedBoxGeometry(0.054, 0.004, 0.014, 0.002, 1),
    goatee: new SphereGeometry(0.033, 10, 7),
    fade: new SphereGeometry(0.021, 7, 5),
    glassesFrame: new TorusGeometry(0.026, 0.004, 5, 12),
    glassesLens: new CircleGeometry(0.024, 12),
    earring: new TorusGeometry(0.012, 0.003, 5, 10),
    necklaceChain: new TorusGeometry(0.075, 0.004, 5, 18, Math.PI),
    necklacePendant: new SphereGeometry(0.012, 8, 6),
    scarf: new TorusGeometry(0.068, 0.024, 8, 18),
    torusCuff: new TorusGeometry(0.05, 0.012, 6, 14),
    watchCase: new CylinderGeometry(0.022, 0.022, 0.014, 14),
    watchFace: new CylinderGeometry(0.018, 0.018, 0.005, 14),
    button: new CylinderGeometry(0.007, 0.007, 0.004, 8),
  };
  return {
    geometries,
    dispose(): void {
      for (const g of Object.values(geometries)) g.dispose();
    },
  };
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

type DetailLevel = 0 | 1 | 2;

type MatKey =
  | 'skin'
  | 'skinDark'
  | 'lip'
  | 'mouth'
  | 'hair'
  | 'brow'
  | 'shirt'
  | 'shirtShade'
  | 'accent'
  | 'pants'
  | 'pantsShade'
  | 'shoes'
  | 'sole'
  | 'print'
  | 'dark'
  | 'metal'
  | 'trim'
  | 'eyeWhite'
  | 'iris'
  | 'pupil'
  | 'lens';

interface AddOptions {
  readonly p?: readonly [number, number, number];
  readonly r?: readonly [number, number, number];
  readonly s?: readonly [number, number, number];
  readonly d?: DetailLevel;
}

/**
 * Collects geometry parts per (material, detail level) inside one pivot group
 * and merges them into a handful of draw calls when the pivot is finalised.
 */
class PartBatch {
  private readonly entries = new Map<string, { material: Material; detail: DetailLevel; list: BufferGeometry[] }>();

  public add(key: MatKey, material: Material, geometry: BufferGeometry, o: AddOptions = {}): void {
    const detail: DetailLevel = o.d ?? 0;
    const id = `${key}:${detail}`;
    let entry = this.entries.get(id);
    if (!entry) {
      entry = { material, detail, list: [] };
      this.entries.set(id, entry);
    }
    const p = o.p ?? [0, 0, 0];
    const r = o.r ?? [0, 0, 0];
    const s = o.s ?? [1, 1, 1];
    const matrix = new Matrix4().compose(
      new Vector3(p[0], p[1], p[2]),
      new Quaternion().setFromEuler(new Euler(r[0], r[1], r[2], 'XYZ')),
      new Vector3(s[0], s[1], s[2]),
    );
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    g.applyMatrix4(matrix);
    for (const name of Object.keys(g.attributes)) {
      if (name !== 'position' && name !== 'normal' && name !== 'uv') g.deleteAttribute(name);
    }
    if (!g.getAttribute('uv')) {
      g.setAttribute('uv', new Float32BufferAttribute(new Float32Array(g.getAttribute('position').count * 2), 2));
    }
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    g.morphAttributes = {};
    entry.list.push(g);
  }

  public finalize(
    parent: Group,
    label: string,
    detailGroups: Group[],
    ownedMerged: BufferGeometry[],
  ): void {
    const groups = new Map<DetailLevel, Group>();
    for (const entry of this.entries.values()) {
      if (entry.list.length === 0) continue;
      const merged = mergeGeometries(entry.list, false);
      for (const g of entry.list) g.dispose();
      if (!merged) continue;
      ownedMerged.push(merged);
      const mesh = new Mesh(merged, entry.material);
      mesh.name = label;
      mesh.castShadow = entry.detail < 2;
      mesh.receiveShadow = true;
      if (entry.detail === 0) {
        parent.add(mesh);
      } else {
        let group = groups.get(entry.detail);
        if (!group) {
          group = new Group();
          group.name = `${label}-detail-${entry.detail}`;
          group.userData.detailLevel = entry.detail;
          parent.add(group);
          detailGroups.push(group);
          groups.set(entry.detail, group);
        }
        group.add(mesh);
      }
    }
  }
}

function beamGeo(
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  width: number,
  depth: number,
): BufferGeometry {
  const start = new Vector3(a[0], a[1], a[2]);
  const end = new Vector3(b[0], b[1], b[2]);
  const dir = end.clone().sub(start);
  const len = Math.max(1e-4, dir.length());
  const geometry = new BoxGeometry(width, len, depth);
  geometry.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), dir.normalize()));
  geometry.translate((start.x + end.x) / 2, (start.y + end.y) / 2, (start.z + end.z) / 2);
  return geometry;
}

function hashAppearance(a: NPCAppearance): number {
  let h = 2166136261;
  const mix = (v: number) => {
    h ^= v & 0xffff;
    h = Math.imul(h, 16777619);
    h ^= (v >>> 16) & 0xffff;
    h = Math.imul(h, 16777619);
  };
  mix(a.skinColor); mix(a.shirtColor); mix(a.pantsColor); mix(a.shoesColor); mix(a.hairColor);
  mix(a.accentColor ?? 0x123456);
  return (h >>> 0);
}

/**
 * Procedural, merged, LOD-aware NPC rig (Stage 5.2).
 * Visual only. Feet sit at local y = 0 of the character group; object3D is
 * placed at ground level. Public pivots and prop hooks are unchanged.
 */
export class NPCRig {
  public readonly object3D: Group;
  public readonly character: Group;
  public readonly hips: Group;
  public readonly torso: Group;
  public readonly head: Group;
  public readonly armL: Group;
  public readonly armR: Group;
  public readonly legL: Group;
  public readonly legR: Group;
  public readonly forearmL: Group;
  public readonly forearmR: Group;
  public readonly shinL: Group;
  public readonly shinR: Group;
  public readonly propPhone: Mesh;
  public readonly propBook: Mesh;
  public readonly propCup: Mesh;

  private readonly ownedMaterials: Material[] = [];
  private readonly ownedGeometries: BufferGeometry[] = [];
  private readonly detailGroups: Group[] = [];
  private detailLevel: NPCDetailLevel = 'high';
  private heightAboveGround = 0;
  private poseOffsetY = 0;

  public constructor(shared: NPCSharedResources, appearance: NPCAppearance) {
    this.object3D = new Group();
    this.object3D.name = 'npc';
    this.character = new Group();
    this.character.name = 'npc-character';
    this.object3D.add(this.character);

    const seed = hashAppearance(appearance);
    const geo = shared.geometries;
    const own = <T extends BufferGeometry>(geometry: T): T => {
      this.ownedGeometries.push(geometry);
      return geometry;
    };

    // ------------------------------------------------------------------
    // Style resolution (all new fields are optional)
    // ------------------------------------------------------------------
    const outfit: NPCOutfit = appearance.outfit ?? 'tee';
    const silhouette: NPCSilhouette = appearance.silhouette
      ?? (outfit === 'dress' || outfit === 'blouse' ? 'feminine' : 'neutral');
    const build = appearance.build ?? 'regular';
    const bottoms: NPCBottoms = appearance.bottoms ?? 'pants';
    const pattern = appearance.pattern ?? 'solid';
    const ageGroup = appearance.ageGroup ?? 'adult';
    const hairStyle = appearance.hairStyle ?? 'short';
    const accessories = new Set<NPCAccessory>(appearance.accessories ?? []);
    if (appearance.accessory && appearance.accessory !== 'none') accessories.add(appearance.accessory);
    if (appearance.glasses) accessories.add('glasses');
    const hasGlasses = accessories.has('glasses');
    const hasCap = hairStyle === 'cap' || accessories.has('cap');

    const sleeveDefault = outfit === 'hoodie' || outfit === 'jacket' || outfit === 'workwear'
      ? 'long'
      : outfit === 'blouse'
        ? (seed % 2 === 0 ? 'long' : 'short')
        : 'short';
    const sleeves = appearance.sleeves ?? sleeveDefault;

    const facialHair = appearance.facialHair
      ?? (silhouette === 'masculine' && ageGroup !== 'young' && seed % 3 === 0 ? 'goatee' : 'none');

    // ------------------------------------------------------------------
    // Materials (per NPC; colours follow the catalogue palette)
    // ------------------------------------------------------------------
    const tex = VisualTextures;
    const fabric = tex.fabricBump();
    const knit = tex.knitBump();
    const denim = tex.denimBump();
    const leather = tex.leatherBump();
    const skinBump = tex.skinBump();
    const hairBump = tex.hairBump();

    const mk = (params: ConstructorParameters<typeof MeshStandardMaterial>[0]): MeshStandardMaterial => {
      const material = new MeshStandardMaterial(params);
      this.ownedMaterials.push(material);
      return material;
    };

    const skinHex = appearance.skinColor;
    const accentHex = appearance.accentColor ?? appearance.shirtColor;
    const shirtHex = appearance.shirtColor;
    const pantsHex = appearance.pantsColor;
    const hairHex = appearance.hairColor;
    const printBase = pattern === 'capulana' || bottoms === 'capulana' ? tex.capulana(seed % 5) : null;

    const M: Record<MatKey, MeshStandardMaterial> = {
      skin: mk({ color: skinHex, roughness: 0.62, metalness: 0.02, bumpMap: skinBump, bumpScale: 0.011 }),
      skinDark: mk({ color: shadeHex(skinHex, 0.8), roughness: 0.68, metalness: 0.02, bumpMap: skinBump, bumpScale: 0.009 }),
      lip: mk({ color: mixHex(skinHex, silhouette === 'feminine' ? 0xa2424a : 0x8f4038, 0.42), roughness: 0.52, metalness: 0.0 }),
      mouth: mk({ color: 0x22120f, roughness: 0.7 }),
      hair: mk({ color: hairHex, roughness: 0.94, metalness: 0.0, bumpMap: hairBump, bumpScale: 0.02 }),
      brow: mk({ color: shadeHex(hairHex, 0.9), roughness: 0.95 }),
      shirt: mk({
        color: shirtHex,
        roughness: outfit === 'jacket' ? 0.7 : 0.88,
        metalness: 0.02,
        bumpMap: outfit === 'hoodie' ? knit : fabric,
        bumpScale: 0.018,
      }),
      shirtShade: mk({ color: shadeHex(shirtHex, 0.72), roughness: 0.9, metalness: 0.01, bumpMap: fabric, bumpScale: 0.014 }),
      accent: mk({ color: accentHex, roughness: 0.84, metalness: 0.03, bumpMap: fabric, bumpScale: 0.016 }),
      pants: mk({
        color: pantsHex,
        roughness: bottoms === 'jeans' ? 0.9 : 0.86,
        metalness: 0.01,
        bumpMap: bottoms === 'jeans' ? denim : fabric,
        bumpScale: bottoms === 'jeans' ? 0.024 : 0.016,
      }),
      pantsShade: mk({ color: shadeHex(pantsHex, 0.72), roughness: 0.9, metalness: 0.01 }),
      shoes: mk({
        color: appearance.shoesColor,
        roughness: 0.62,
        metalness: 0.04,
        bumpMap: leather,
        bumpScale: 0.018,
      }),
      sole: mk({ color: 0x121110, roughness: 0.92, metalness: 0.0 }),
      print: mk({
        map: printBase ?? undefined,
        color: printBase ? 0xffffff : accentHex,
        roughness: 0.86,
        metalness: 0.01,
        bumpMap: fabric,
        bumpScale: 0.015,
      }),
      dark: mk({ color: 0x15161a, roughness: 0.6, metalness: 0.12 }),
      metal: mk({ color: seed % 2 === 0 ? 0xd2d5da : 0xd8b25c, roughness: 0.26, metalness: 0.92 }),
      trim: mk({ color: 0xe6e1d6, roughness: 0.82, metalness: 0.02 }),
      eyeWhite: mk({ color: 0xe8e1d4, roughness: 0.35 }),
      iris: mk({ color: seed % 3 === 0 ? 0x2a160d : 0x17100c, roughness: 0.3 }),
      pupil: mk({ color: 0x060504, roughness: 0.2 }),
      lens: mk({ color: 0xbcd3e0, roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.28, depthWrite: false, side: DoubleSide }),
    };

    // ------------------------------------------------------------------
    // Proportions
    // ------------------------------------------------------------------
    const fem = silhouette === 'feminine';
    const masc = silhouette === 'masculine';
    const buildBulk = build === 'slim' ? 0.93 : build === 'stocky' ? 1.09 : build === 'curvy' ? 1.05 : 1;
    const baggy = outfit === 'hoodie' || outfit === 'jacket' ? 0.024 : outfit === 'workwear' ? 0.01 : 0.004;
    const hipW = (fem ? 1.05 : 1) * (build === 'curvy' ? 1.06 : 1);
    const bLeg = build === 'slim' ? 0.93 : build === 'stocky' ? 1.08 : build === 'curvy' ? 1.07 : 1;
    const armX = 0.255 + (fem ? -0.012 : masc ? 0.012 : 0) + (buildBulk - 1) * 0.1;
    const legX = 0.098 * (fem ? 0.94 : 1);
    const waistW = fem ? 0.93 : masc ? 1.04 : 1;
    const shoulderW = fem ? 0.93 : masc ? 1.06 : 1;
    const depthW = fem ? 1.03 : 1;
    const hipMatKey: MatKey = outfit === 'dress' ? 'skin' : 'print';
    const topPatternPrint = pattern === 'capulana' && outfit !== 'hoodie' && outfit !== 'jacket' && outfit !== 'workwear';
    const topKey: MatKey = topPatternPrint ? 'print' : 'shirt';
    const dressPrint = outfit === 'dress' && topPatternPrint;

    // ------------------------------------------------------------------
    // Legs + shoes
    // ------------------------------------------------------------------
    const bareLegs = bottoms === 'skirt' || bottoms === 'capulana' || outfit === 'dress';
    const shortLegs = bottoms === 'shorts';
    const thighGeo = own(createLimbGeometry(0.42, 0.09 * bLeg, 0.064 * bLeg, 0.008, 10));
    const calfSkinGeo = own(createLimbGeometry(0.42, 0.062 * bLeg, 0.044 * bLeg, 0.018, 10));
    const shinClothGeo = own(createLimbGeometry(0.42, 0.068 * bLeg, 0.05 * bLeg, 0.016, 10));
    const shortPantsGeo = own(createLimbGeometry(0.25, 0.098 * bLeg, 0.09 * bLeg, 0.004, 10));
    const shoeGeo = own(roundedBoxGeometry(fem ? 0.098 : 0.108, 0.085, 0.25, 0.03, 2));
    const toeGeo = own(new SphereGeometry(0.05, 10, 7));
    const soleGeo = own(roundedBoxGeometry(fem ? 0.104 : 0.116, 0.026, 0.27, 0.01, 1));
    const heelGeo = own(roundedBoxGeometry(0.1, 0.05, 0.07, 0.016, 1));
    const laceGeo = own(roundedBoxGeometry(0.05, 0.007, 0.01, 0.003, 1));

    const buildLeg = (side: -1 | 1): { leg: Group; shin: Group } => {
      const label = side < 0 ? 'l' : 'r';
      const leg = new Group();
      leg.name = `npc-leg-${label}`;
      leg.position.set(side * legX, 0.9, 0);
      const legBatch = new PartBatch();
      if (bareLegs) {
        legBatch.add('skin', M.skin, thighGeo, {});
      } else if (shortLegs) {
        legBatch.add('pants', M.pants, shortPantsGeo, { p: [0, 0.02, 0] });
        legBatch.add('skin', M.skin, own(createLimbGeometry(0.21, 0.08 * bLeg, 0.062 * bLeg, 0.006, 10)), { p: [0, -0.2, 0] });
      } else {
        legBatch.add('pants', M.pants, thighGeo, {});
        // Outer seam on trousers/jeans (detail).
        legBatch.add('pantsShade', M.pantsShade, own(roundedBoxGeometry(0.012, 0.3, 0.012, 0.004, 1)), {
          p: [side * 0.088 * bLeg, -0.2, 0.004],
          d: 2,
        });
      }
      legBatch.finalize(leg, `npc-leg-mesh-${label}`, this.detailGroups, this.ownedGeometries);

      const shin = new Group();
      shin.name = `npc-shin-${label}`;
      shin.position.y = -0.42;
      const shinBatch = new PartBatch();
      if (bareLegs || shortLegs) {
        shinBatch.add('skin', M.skin, calfSkinGeo, {});
        if (shortLegs) {
          // Crew sock peeking above the shoe.
          shinBatch.add('trim', M.trim, own(createLimbGeometry(0.07, 0.05, 0.048, 0.001, 10)), { p: [0, -0.355, 0] });
        }
      } else {
        shinBatch.add('pants', M.pants, shinClothGeo, {});
        // Denim cuff stack.
        shinBatch.add('pantsShade', M.pantsShade, geo.torusCuff, { p: [0, -0.39, 0], r: [Math.PI / 2, 0, 0], s: [1.08, 1.08, 0.85], d: 2 });
      }
      shinBatch.add('shoes', M.shoes, shoeGeo, { p: [0, -0.435, 0.055] });
      shinBatch.add('shoes', M.shoes, toeGeo, { p: [0, -0.438, 0.148], s: [1.0, 0.72, 1.06] });
      shinBatch.add('shoes', M.shoes, heelGeo, { p: [0, -0.452, -0.055] });
      shinBatch.add('sole', M.sole, soleGeo, { p: [0, -0.478, 0.052] });
      for (let i = 0; i < 3; i += 1) {
        shinBatch.add('trim', M.trim, laceGeo, { p: [0, -0.398 - i * 0.02, 0.085 + i * 0.022], r: [-0.25, 0, i % 2 === 0 ? 0.2 : -0.2], d: 2 });
      }
      shinBatch.finalize(shin, `npc-shin-mesh-${label}`, this.detailGroups, this.ownedGeometries);
      leg.add(shin);
      this.character.add(leg);
      return { leg, shin };
    };
    const leftLeg = buildLeg(-1);
    const rightLeg = buildLeg(1);
    this.legL = leftLeg.leg;
    this.legR = rightLeg.leg;
    this.shinL = leftLeg.shin;
    this.shinR = rightLeg.shin;

    // ------------------------------------------------------------------
    // Hips + skirt / capulana
    // ------------------------------------------------------------------
    this.hips = new Group();
    this.hips.position.set(0, 0.9, 0);
    const hipsBatch = new PartBatch();
    hipsBatch.add(
      hipMatKey,
      M[hipMatKey],
      own(createLoftGeometry([
        { y: -0.06, rx: 0.15 * buildBulk * hipW, rz: 0.102 * buildBulk },
        { y: 0.0, rx: 0.172 * buildBulk * hipW, rz: 0.115 * buildBulk },
        { y: 0.1, rx: 0.168 * buildBulk * hipW, rz: 0.112 * buildBulk },
        { y: 0.17, rx: 0.152 * buildBulk, rz: 0.104 * buildBulk },
      ], { segments: 16 })),
      {},
    );
    if (bottoms === 'skirt' || bottoms === 'capulana') {
      const skirtKey: MatKey = bottoms === 'capulana' || pattern === 'capulana' ? 'print' : 'pants';
      const hem = bottoms === 'capulana' ? -0.5 : -0.3;
      hipsBatch.add(
        skirtKey,
        M[skirtKey],
        own(createLoftGeometry([
          { y: 0.14, rx: 0.158 * buildBulk * hipW, rz: 0.108 * buildBulk },
          { y: 0.02, rx: 0.192 * buildBulk * hipW, rz: 0.136 * buildBulk },
          { y: hem * 0.6, rx: 0.228 * buildBulk * hipW, rz: 0.162 * buildBulk },
          { y: hem, rx: (bottoms === 'capulana' ? 0.252 : 0.238) * buildBulk * hipW, rz: (bottoms === 'capulana' ? 0.19 : 0.172) * buildBulk },
        ], { segments: 18, capTop: false, capBottom: false })),
        {},
      );
    } else if (outfit !== 'dress') {
      // Belt line.
      hipsBatch.add('dark', M.dark, own(createLoftGeometry([
        { y: 0.12, rx: 0.171 * buildBulk * hipW, rz: 0.115 * buildBulk },
        { y: 0.158, rx: 0.165 * buildBulk * hipW, rz: 0.111 * buildBulk },
      ], { segments: 18, capTop: false, capBottom: false })), { d: 1 });
      hipsBatch.add('metal', M.metal, own(roundedBoxGeometry(0.05, 0.036, 0.014, 0.006, 1)), { p: [0, 0.14, 0.113 * buildBulk], d: 1 });
    }
    hipsBatch.finalize(this.hips, 'npc-hips-mesh', this.detailGroups, this.ownedGeometries);
    this.character.add(this.hips);

    // ------------------------------------------------------------------
    // Torso / garments
    // ------------------------------------------------------------------
    this.torso = new Group();
    this.torso.position.set(0, 1.18, 0);
    const torsoBatch = new PartBatch();

    const bodySections = (extra: number) => {
      const b = buildBulk;
      const base = [
        { y: -0.32, rx: (0.166 + extra * 0.4) * b, rz: (0.112 + extra) * b },
        { y: -0.2, rx: (0.172 + extra) * b, rz: (0.114 + extra) * b },
        { y: -0.08, rx: (0.162 * waistW + extra) * b, rz: (0.108 + extra) * b * depthW },
        { y: 0.06, rx: (0.186 + extra) * b, rz: (0.12 + extra) * b * depthW },
        { y: 0.2, rx: (0.208 * (fem ? 0.99 : 1) + extra) * b, rz: (0.13 + extra) * b * depthW },
        { y: 0.3, rx: (0.202 * shoulderW + extra) * b, rz: (0.12 + extra) * b * depthW },
        { y: 0.36, rx: (0.125 * shoulderW + 0.01) * b, rz: (0.096 + extra) * b },
        { y: 0.405, rx: 0.072, rz: 0.07 },
      ];
      return base;
    };

    if (outfit === 'dress') {
      const b = buildBulk;
      const dressKey: MatKey = dressPrint ? 'print' : 'shirt';
      torsoBatch.add(
        dressKey,
        M[dressKey],
        own(createLoftGeometry([
          { y: -0.62, rx: 0.245 * b * hipW, rz: 0.185 * b * depthW },
          { y: -0.5, rx: 0.222 * b * hipW, rz: 0.162 * b * depthW },
          { y: -0.34, rx: 0.19 * b * hipW, rz: 0.132 * b * depthW },
          { y: -0.2, rx: 0.158 * waistW * b, rz: 0.106 * b * depthW },
          { y: -0.08, rx: 0.158 * waistW * b, rz: 0.106 * b * depthW },
          { y: 0.06, rx: 0.186 * b, rz: 0.122 * b * depthW },
          { y: 0.2, rx: 0.204 * b, rz: 0.136 * b * depthW },
          { y: 0.3, rx: 0.192 * shoulderW * b, rz: 0.12 * b * depthW },
          { y: 0.36, rx: 0.12 * shoulderW * b, rz: 0.096 * b },
          { y: 0.405, rx: 0.072, rz: 0.07 },
        ], { segments: 20 })),
        {},
      );
      // Waistband sash to break the silhouette.
      torsoBatch.add('accent', M.accent, own(createLoftGeometry([
        { y: -0.22, rx: 0.166 * waistW * b, rz: 0.113 * b * depthW },
        { y: -0.16, rx: 0.172 * waistW * b, rz: 0.118 * b * depthW },
      ], { segments: 20, capTop: false, capBottom: false })), { d: 1 });
    } else if (outfit === 'jacket') {
      // Inner tee + open jacket shell + zipper trims.
      torsoBatch.add('shirtShade', M.shirtShade, own(createLoftGeometry(bodySections(0), { segments: 18 })), {});
      const jacketSections = bodySections(baggy);
      torsoBatch.add('shirt', M.shirt, own(createLoftGeometry(jacketSections, { gap: 0.5, segments: 22 })), {});
      const gap = 0.5;
      for (const side of [-1, 1] as const) {
        for (let i = 2; i < jacketSections.length - 1; i += 1) {
          const s0 = jacketSections[i]!;
          const s1 = jacketSections[i + 1]!;
          torsoBatch.add('dark', M.dark, own(beamGeo(
            [side * (s0.rx * Math.sin(gap) + 0.004), s0.y, s0.rz * Math.cos(gap) + 0.006],
            [side * (s1.rx * Math.sin(gap) + 0.004), s1.y, s1.rz * Math.cos(gap) + 0.006],
            0.012, 0.012,
          )), { d: 1 });
        }
      }
      // Folded collar behind the neck.
      torsoBatch.add('shirtShade', M.shirtShade, geo.scarf, { p: [0, 0.4, -0.03], r: [Math.PI / 2, 0, 0], s: [1.55, 1.0, 0.7] });
    } else {
      torsoBatch.add('shirt', M.shirt, own(createLoftGeometry(bodySections(baggy), { segments: 20 })), {});
      // Collar / neckline trim.
      torsoBatch.add('trim', M.trim, geo.scarf, { p: [0, 0.395, 0.0], r: [Math.PI / 2, 0, 0], s: [0.9, 0.95, 0.36] });
      if (outfit === 'hoodie') {
        torsoBatch.add('shirtShade', M.shirtShade, geo.scarf, { p: [0, 0.4, -0.025], r: [Math.PI / 2, 0, 0], s: [1.5, 1.0, 0.86] });
        torsoBatch.add('shirtShade', M.shirtShade, geo.hairAfro, { p: [0, 0.41, -0.105], s: [1.0, 0.55, 0.62] });
        torsoBatch.add('shirtShade', M.shirtShade, own(roundedBoxGeometry(0.26, 0.11, 0.03, 0.014, 2)), { p: [0, -0.1, 0.128 * buildBulk], d: 1 });
        for (const side of [-1, 1] as const) {
          torsoBatch.add('trim', M.trim, own(beamGeo([side * 0.04, 0.34, 0.12], [side * 0.048, 0.2, 0.14], 0.008, 0.008)), { d: 2 });
        }
      } else if (outfit === 'blouse' || outfit === 'workwear') {
        // Button placket + buttons.
        torsoBatch.add('shirtShade', M.shirtShade, own(roundedBoxGeometry(0.024, 0.3, 0.012, 0.006, 1)), { p: [0, 0.15, 0.128 * buildBulk], d: 1 });
        for (const y of [0.25, 0.15, 0.05]) {
          torsoBatch.add('trim', M.trim, geo.button, { p: [0, y, 0.135 * buildBulk], r: [Math.PI / 2, 0, 0], d: 2 });
        }
        if (outfit === 'workwear') {
          for (const side of [-1, 1] as const) {
            torsoBatch.add('shirtShade', M.shirtShade, own(roundedBoxGeometry(0.085, 0.085, 0.016, 0.008, 2)), { p: [side * 0.09, 0.2, 0.126 * buildBulk], d: 1 });
          }
        }
      } else if (outfit === 'tee') {
        // Tee chest pocket.
        torsoBatch.add('shirtShade', M.shirtShade, own(roundedBoxGeometry(0.07, 0.075, 0.012, 0.006, 1)), { p: [-0.085, 0.2, 0.127 * buildBulk], d: 2 });
      }
    }

    // Stripe / accent bands.
    if (pattern === 'stripe' && outfit !== 'dress' && outfit !== 'jacket') {
      const b = buildBulk;
      torsoBatch.add('accent', M.accent, own(createLoftGeometry([
        { y: 0.05, rx: (0.192 + baggy) * b, rz: (0.126 + baggy) * b * depthW },
        { y: 0.12, rx: (0.2 + baggy) * b, rz: (0.132 + baggy) * b * depthW },
      ], { segments: 20, capTop: false, capBottom: false })), {});
      torsoBatch.add('accent', M.accent, own(createLoftGeometry([
        { y: 0.2, rx: (0.213 + baggy) * b, rz: (0.135 + baggy) * b * depthW },
        { y: 0.26, rx: (0.212 + baggy) * b, rz: (0.132 + baggy) * b * depthW },
      ], { segments: 20, capTop: false, capBottom: false })), {});
    }

    // Torso accessories.
    if (accessories.has('apron')) {
      torsoBatch.add('accent', M.accent, geo.apron, { p: [0, -0.1, 0.132 * buildBulk] });
      for (const side of [-1, 1] as const) {
        torsoBatch.add('accent', M.accent, own(beamGeo([side * 0.14, -0.02, 0.125], [side * 0.172 * buildBulk, -0.02, -0.04], 0.018, 0.022)), { d: 1 });
      }
    }
    if (accessories.has('bag')) {
      const side = seed % 2 === 0 ? 1 : -1;
      const b = buildBulk;
      torsoBatch.add('accent', M.accent, geo.bag, { p: [side * 0.225 * b, -0.27, -0.02] });
      torsoBatch.add('accent', M.accent, own(roundedBoxGeometry(0.205, 0.11, 0.095, 0.03, 2)), { p: [side * 0.228 * b, -0.17, -0.02], d: 1 });
      torsoBatch.add('dark', M.dark, own(roundedBoxGeometry(0.03, 0.03, 0.02, 0.008, 1)), { p: [side * 0.235 * b, -0.17, 0.03], d: 1 });
      torsoBatch.add('accent', M.accent, own(beamGeo([-side * 0.16, 0.35, 0.078], [side * 0.235 * b, -0.27, 0.112], 0.034, 0.012)), { d: 1 });
      torsoBatch.add('accent', M.accent, own(beamGeo([-side * 0.16, 0.35, -0.078], [side * 0.235 * b, -0.27, -0.112], 0.034, 0.012)), { d: 1 });
      torsoBatch.add('accent', M.accent, own(beamGeo([-side * 0.16, 0.365, 0.078], [-side * 0.16, 0.365, -0.078], 0.036, 0.016)), { d: 1 });
    }
    if (accessories.has('scarf')) {
      torsoBatch.add('accent', M.accent, geo.scarf, { p: [0, 0.385, 0.0], r: [Math.PI / 2, 0, 0], s: [1.08, 1.02, 1.05] });
      torsoBatch.add('accent', M.accent, own(roundedBoxGeometry(0.075, 0.17, 0.03, 0.014, 2)), { p: [0.05, 0.28, 0.112 * buildBulk], r: [0.1, 0, -0.08], d: 1 });
    }
    if (accessories.has('necklace')) {
      torsoBatch.add('metal', M.metal, geo.necklaceChain, { p: [0, 0.37, 0.104 * buildBulk], r: [-0.22, 0, Math.PI], s: [1.0, 1.15, 1.0], d: 1 });
      torsoBatch.add('metal', M.metal, geo.necklacePendant, { p: [0, 0.275, 0.128 * buildBulk], s: [1, 1.2, 0.5], d: 1 });
    }
    torsoBatch.finalize(this.torso, 'npc-torso-mesh', this.detailGroups, this.ownedGeometries);
    this.character.add(this.torso);

    // ------------------------------------------------------------------
    // Arms
    // ------------------------------------------------------------------
    const upperLongGeo = own(createLimbGeometry(0.29, 0.062, 0.052, 0.008, 10));
    const upperSkinGeo = own(createLimbGeometry(0.29, 0.052, 0.044, 0.006, 10));
    const shortSleeveGeo = own(createLimbGeometry(0.15, 0.068, 0.062, 0.004, 10));
    const forearmLongGeo = own(createLimbGeometry(0.24, 0.052, 0.042, 0.006, 10));
    const forearmSkinGeo = own(createLimbGeometry(0.24, 0.044, 0.036, 0.005, 10));
    const shoulderGeo = own(new SphereGeometry(0.066, 10, 8));
    const fingerGeo = shared.geometries.finger;

    const buildArm = (side: -1 | 1): { arm: Group; forearm: Group } => {
      const label = side < 0 ? 'l' : 'r';
      const arm = new Group();
      arm.name = `npc-arm-${label}`;
      arm.position.set(side * armX, 1.34, 0);
      const armBatch = new PartBatch();
      const sleeveKey: MatKey = topKey;
      if (sleeves === 'none') {
        armBatch.add('skin', M.skin, upperSkinGeo, {});
      } else if (sleeves === 'long') {
        armBatch.add(sleeveKey, M[sleeveKey], upperLongGeo, {});
        armBatch.add(sleeveKey, M[sleeveKey], shoulderGeo, { s: [1.04, 0.95, 1.02] });
      } else {
        armBatch.add('skin', M.skin, upperSkinGeo, {});
        armBatch.add(sleeveKey, M[sleeveKey], shortSleeveGeo, { p: [0, 0.01, 0] });
        armBatch.add(sleeveKey, M[sleeveKey], shoulderGeo, { s: [1.04, 0.95, 1.02] });
      }
      // Striped sleeve cuff on short sleeves (detail).
      if (sleeves === 'short' && pattern === 'stripe') {
        armBatch.add('accent', M.accent, own(createLimbGeometry(0.035, 0.067, 0.066, 0.001, 10)), { p: [0, -0.115, 0], d: 1 });
      }
      armBatch.finalize(arm, `npc-arm-mesh-${label}`, this.detailGroups, this.ownedGeometries);

      const forearm = new Group();
      forearm.name = `npc-forearm-${label}`;
      forearm.position.y = -0.29;
      const foreBatch = new PartBatch();
      if (sleeves === 'long') {
        foreBatch.add(sleeveKey, M[sleeveKey], forearmLongGeo, {});
        foreBatch.add(sleeveKey, M[sleeveKey], geo.torusCuff, { p: [0, -0.228, 0], r: [Math.PI / 2, 0, 0], s: [0.82, 0.82, 0.8], d: 1 });
      } else {
        foreBatch.add('skin', M.skin, forearmSkinGeo, {});
      }
      // Wrist + hand + thumb + fingers.
      foreBatch.add('skin', M.skin, own(createLimbGeometry(0.07, 0.034, 0.032, 0, 10)), { p: [0, -0.225, 0.0] });
      foreBatch.add('skin', M.skin, geo.hand, { p: [0, -0.288, 0.006] });
      const inward = side < 0 ? 1 : -1;
      foreBatch.add('skin', M.skin, geo.handThumb, { p: [inward * 0.038, -0.272, 0.02], r: [0.32, 0, inward * 0.62], d: 1 });
      for (let i = 0; i < 4; i += 1) {
        foreBatch.add('skin', M.skin, fingerGeo, {
          p: [-0.022 + i * 0.0148, -0.326 - (i === 0 || i === 3 ? 0.006 : 0), 0.01],
          r: [0.22, 0, (i - 1.5) * 0.04],
          s: [0.9, i === 1 || i === 2 ? 1.15 : 0.98, 0.9],
          d: 2,
        });
      }
      if (side < 0 && accessories.has('watch')) {
        foreBatch.add('dark', M.dark, geo.torusCuff, { p: [0, -0.2, 0], r: [Math.PI / 2, 0, 0], s: [0.78, 0.74, 0.42], d: 1 });
        foreBatch.add('metal', M.metal, geo.watchCase, { p: [-0.04, -0.2, 0], r: [0, 0, Math.PI / 2], d: 1 });
        foreBatch.add('dark', M.dark, geo.watchFace, { p: [-0.049, -0.2, 0], r: [0, 0, Math.PI / 2], d: 1 });
      }
      if (side > 0 && accessories.has('bangles')) {
        foreBatch.add('metal', M.metal, geo.torusCuff, { p: [0, -0.185, 0], r: [Math.PI / 2, 0, 0], s: [0.8, 0.8, 0.3], d: 1 });
        foreBatch.add('metal', M.metal, geo.torusCuff, { p: [0, -0.2, 0], r: [Math.PI / 2 + 0.1, 0, 0], s: [0.82, 0.82, 0.3], d: 1 });
      }
      foreBatch.finalize(forearm, `npc-forearm-mesh-${label}`, this.detailGroups, this.ownedGeometries);
      arm.add(forearm);
      this.character.add(arm);
      return { arm, forearm };
    };
    const leftArm = buildArm(-1);
    const rightArm = buildArm(1);
    this.armL = leftArm.arm;
    this.armR = rightArm.arm;
    this.forearmL = leftArm.forearm;
    this.forearmR = rightArm.forearm;

    // ------------------------------------------------------------------
    // Head, face, hair, head accessories
    // ------------------------------------------------------------------
    this.head = new Group();
    this.head.position.set(0, 1.52, 0);
    const hb = new PartBatch();

    // Neck.
    hb.add('skin', M.skin, own(createLimbGeometry(0.13, 0.05, 0.058, 0.0, 12)), { p: [0, 0.05, -0.005] });

    // Skull (sculpted loft, feminine/masculine/bulk variants).
    const faceW = (fem ? 0.95 : masc ? 1.035 : 1) * (build === 'slim' ? 0.97 : build === 'stocky' ? 1.04 : 1);
    const jawW = fem ? 0.93 : masc ? 1.06 : 1;
    hb.add('skin', M.skin, own(createLoftGeometry([
      { y: -0.056, rx: 0.04 * faceW * jawW, rz: 0.046, z: 0.027 },
      { y: -0.032, rx: 0.067 * faceW * jawW, rz: 0.075, z: 0.016 },
      { y: 0.01, rx: 0.089 * faceW, rz: 0.093, z: 0.008 },
      { y: 0.05, rx: 0.099 * faceW, rz: 0.102, z: 0.002 },
      { y: 0.085, rx: 0.102 * faceW, rz: 0.104, z: 0 },
      { y: 0.12, rx: 0.095 * faceW, rz: 0.098, z: -0.003 },
      { y: 0.15, rx: 0.075 * faceW, rz: 0.08, z: -0.005 },
      { y: 0.167, rx: 0.032, rz: 0.038, z: -0.006 },
    ], { segments: 20 })), {});

    // Cheekbones.
    for (const side of [-1, 1] as const) {
      hb.add('skin', M.skin, geo.cheek, { p: [side * 0.058 * faceW, 0.052, 0.072], s: [1.08, 0.9, 0.72] });
      // Ears + inner ear.
      hb.add('skin', M.skin, geo.ear, { p: [side * 0.107 * faceW, 0.062, -0.002], s: [0.5, 1.25, 0.9] });
      hb.add('skinDark', M.skinDark, geo.earInner, { p: [side * 0.111 * faceW, 0.064, 0.006], s: [0.35, 1.15, 0.75], d: 1 });
    }

    // Eyes, lids, brows.
    for (const side of [-1, 1] as const) {
      const ex = side * 0.043 * faceW;
      hb.add('eyeWhite', M.eyeWhite, geo.eyeWhite, { p: [ex, 0.09, 0.093], s: [1.22, 0.72, 0.52] });
      hb.add('iris', M.iris, geo.iris, { p: [ex, 0.0895, 0.101], s: [1, 1, 0.5], d: 1 });
      hb.add('pupil', M.pupil, geo.pupil, { p: [ex, 0.0895, 0.106], s: [1, 1, 0.42], d: 1 });
      hb.add('skin', M.skin, geo.eyelid, { p: [ex, 0.0995, 0.095], r: [0.25, 0, 0], s: [1.18, 0.34, 0.7], d: 1 });
      hb.add('skinDark', M.skinDark, geo.lowerLid, { p: [ex, 0.078, 0.097], s: [1.18, 0.25, 0.55], d: 1 });
      hb.add('brow', M.brow, geo.brow, {
        p: [ex, 0.119, 0.101],
        r: [0.15, 0, side * (fem ? 0.16 : 0.1)],
        s: [fem ? 0.92 : 1.02, fem ? 0.85 : 1.05, 1],
        d: 1,
      });
    }

    // Nose.
    hb.add('skin', M.skin, geo.noseBridge, { p: [0, 0.076, 0.101], r: [0.32, 0, 0], s: [0.72, 1.75, 0.82] });
    hb.add('skin', M.skin, geo.noseTip, { p: [0, 0.05, 0.117], s: [fem ? 0.9 : 1.02, 0.82, 0.92] });
    for (const side of [-1, 1] as const) {
      hb.add('skin', M.skin, geo.noseWing, { p: [side * 0.024 * (fem ? 0.9 : 1), 0.047, 0.107], s: [0.9, 0.8, 0.85] });
      hb.add('mouth', M.mouth, geo.pupil, { p: [side * 0.012, 0.039, 0.121], s: [2.2, 0.95, 0.9], d: 2 });
    }

    // Lips + mouth line.
    const lipFull = fem ? 1.16 : masc ? 0.9 : 1;
    hb.add('lip', M.lip, geo.lipUpper, { p: [0, 0.023, 0.104], s: [fem ? 0.95 : 1, lipFull, 1] });
    hb.add('lip', M.lip, geo.lipLower, { p: [0, 0.009, 0.102], s: [fem ? 0.95 : 1, lipFull * 1.05, 1] });
    hb.add('mouth', M.mouth, geo.mouthLine, { p: [0, 0.016, 0.112] });
    hb.add('skinDark', M.skinDark, geo.noseWing, { p: [0, 0.031, 0.107], s: [0.8, 0.55, 0.4], d: 2 });

    // Facial hair variants.
    if (facialHair === 'goatee' || facialHair === 'full') {
      hb.add('hair', M.hair, geo.goatee, { p: [0, -0.036, 0.063], s: [1.3, 0.82, 0.55] });
      hb.add('hair', M.hair, geo.earInner, { p: [0, 0.004, 0.091], s: [1.6, 0.8, 0.9] });
      for (const side of [-1, 1] as const) {
        hb.add('hair', M.hair, geo.brow, { p: [side * 0.021, 0.034, 0.11], r: [0.12, 0, side * 0.2], s: [0.7, 1.05, 1], d: 1 });
      }
    }
    if (facialHair === 'full') {
      for (const side of [-1, 1] as const) {
        hb.add('hair', M.hair, geo.cheek, { p: [side * 0.064, -0.016, 0.058], r: [0, 0, side * 0.32], s: [0.72, 1.5, 0.5] });
        hb.add('hair', M.hair, own(roundedBoxGeometry(0.014, 0.08, 0.022, 0.005, 1)), { p: [side * 0.098 * faceW, 0.072, 0.02], d: 1 });
      }
    } else if (facialHair === 'mustache') {
      for (const side of [-1, 1] as const) {
        hb.add('hair', M.hair, geo.brow, { p: [side * 0.021, 0.034, 0.11], r: [0.12, 0, side * 0.2], s: [0.7, 1.05, 1], d: 1 });
      }
    }

    // Sideburns for short hair styles.
    const hasSideburns = hairStyle === 'short' || hairStyle === 'buzz' || hairStyle === 'cap' || hairStyle === 'braids' || hairStyle === 'locs' || hairStyle === 'bun';
    if (hasSideburns) {
      for (const side of [-1, 1] as const) {
        hb.add('hair', M.hair, own(roundedBoxGeometry(0.014, 0.08, 0.022, 0.005, 1)), { p: [side * 0.098 * faceW, 0.072, 0.02], d: 1 });
      }
    }

    // Hair.
    const addShortHair = (scale = 1, d: DetailLevel = 0) => {
      hb.add('hair', M.hair, geo.hairCap, { p: [0, 0.1 * scale + (1 - scale) * 0.09, -0.008], r: [-0.17, 0, 0], s: [1.02 * scale * faceW, 0.82 * scale, 1.06 * scale], d });
      hb.add('hair', M.hair, geo.hairBack, { p: [0, 0.096, -0.036], s: [1.03 * scale * faceW, 0.82 * scale, 0.72 * scale], d });
    };
    if (hairStyle === 'afro') {
      addShortHair(0.96);
      hb.add('hair', M.hair, geo.hairAfro, { p: [0, 0.168, -0.022], s: [1.2 * faceW, 1.06, 1.2] });
      for (const [dx, dy, dz, sc] of [[-0.075, 0.13, -0.03, 0.62], [0.08, 0.14, -0.02, 0.58], [0.0, 0.21, -0.08, 0.56], [0.02, 0.2, 0.04, 0.5]] as const) {
        hb.add('hair', M.hair, geo.hairAfro, { p: [dx * faceW, dy, dz], s: [sc * 1.2, sc, sc * 1.15], d: 2 });
      }
    } else if (hairStyle === 'buzz') {
      hb.add('hair', M.hair, geo.hairCap, { p: [0, 0.094, -0.008], r: [-0.17, 0, 0], s: [0.985 * faceW, 0.46, 1.01] });
      hb.add('hair', M.hair, geo.hairBack, { p: [0, 0.092, -0.032], s: [1.0 * faceW, 0.52, 0.72] });
      for (const side of [-1, 1] as const) {
        hb.add('hair', M.hair, geo.fade, { p: [side * 0.098 * faceW, 0.1, 0.026], s: [0.35, 1.15, 0.68], d: 1 });
      }
    } else if (hairStyle === 'braids') {
      addShortHair(0.95);
      const braidGeo = own(createLimbGeometry(0.2, 0.013, 0.009, 0.002, 6));
      for (let i = 0; i < 11; i += 1) {
        const a = 1.75 + (i / 10) * 2.85;
        const bx = Math.sin(a) * 0.094 * faceW;
        const bz = Math.cos(a) * 0.098 - 0.006;
        hb.add('hair', M.hair, braidGeo, {
          p: [bx * 1.06, 0.16 - (i % 2) * 0.012, bz * 1.02],
          r: [0.05, 0, -bx * 1.6],
          d: 1,
        });
      }
      for (const side of [-1, 1] as const) {
        hb.add('hair', M.hair, own(createLimbGeometry(0.16, 0.012, 0.008, 0.002, 6)), {
          p: [side * 0.072 * faceW, 0.14, 0.07],
          r: [0.06, 0, side * -0.12],
          d: 2,
        });
      }
    } else if (hairStyle === 'locs') {
      addShortHair(0.95);
      const locGeo = own(createLimbGeometry(0.26, 0.017, 0.012, 0.004, 6));
      for (let i = 0; i < 10; i += 1) {
        const a = 1.55 + (i / 9) * 3.2;
        const bx = Math.sin(a) * 0.096 * faceW;
        const bz = Math.cos(a) * 0.1 - 0.008;
        hb.add('hair', M.hair, locGeo, {
          p: [bx * 1.09, 0.162, bz * 1.04],
          r: [0.04, 0, -bx * 2.0],
          d: 1,
        });
      }
      for (const [dx, dz, rz] of [[-0.05, -0.02, 0.36], [0.05, -0.01, -0.36], [0.0, -0.05, 0.0]] as const) {
        hb.add('hair', M.hair, locGeo, { p: [dx * faceW, 0.21, dz], r: [0.28, 0, rz], s: [0.9, 0.86, 0.9], d: 2 });
      }
    } else if (hairStyle === 'bun') {
      addShortHair(0.97);
      hb.add('hair', M.hair, geo.bun, { p: [0, 0.178, -0.1], s: [1.12, 1.0, 0.96] });
      hb.add('accent', M.accent, geo.torusCuff, { p: [0, 0.156, -0.088], r: [1.15, 0, 0], s: [0.55, 0.55, 0.32], d: 2 });
    } else if (hairStyle === 'wrap') {
      hb.add('hair', M.hair, geo.hairBack, { p: [0, 0.094, -0.036], s: [1.0 * faceW, 0.78, 0.72] });
      const wrapKey: MatKey = pattern === 'capulana' ? 'print' : 'accent';
      hb.add(wrapKey, M[wrapKey], own(createLoftGeometry([
        { y: 0.108, rx: 0.103 * faceW, rz: 0.108 },
        { y: 0.142, rx: 0.112 * faceW, rz: 0.116, z: -0.004 },
        { y: 0.185, rx: 0.102 * faceW, rz: 0.104, z: -0.008 },
        { y: 0.222, rx: 0.062 * faceW, rz: 0.066, z: -0.012 },
        { y: 0.24, rx: 0.02, rz: 0.024, z: -0.014 },
      ], { segments: 18 })), {});
      hb.add(wrapKey, M[wrapKey], geo.goatee, { p: [0.072 * faceW, 0.176, -0.072], s: [1.15, 1.1, 1.0] });
      hb.add(wrapKey, M[wrapKey], own(createLimbGeometry(0.13, 0.03, 0.014, 0.008, 7)), { p: [0.086 * faceW, 0.18, -0.086], r: [-0.45, 0, -0.35], d: 1 });
    } else if (hairStyle === 'bald') {
      hb.add('hair', M.hair, geo.hairCap, { p: [0, 0.092, -0.008], r: [-0.17, 0, 0], s: [0.98 * faceW, 0.24, 1.0], d: 1 });
      for (const side of [-1, 1] as const) {
        hb.add('hair', M.hair, geo.fade, { p: [side * 0.097 * faceW, 0.09, 0.024], s: [0.3, 0.9, 0.6], d: 1 });
      }
    } else if (hairStyle === 'cap') {
      addShortHair(0.95);
      // Cap added below with the other head accessories.
    } else {
      // 'short'
      addShortHair(1);
      hb.add('hair', M.hair, geo.hairAfro, { p: [0, 0.158, 0.0], s: [0.92 * faceW, 0.34, 0.94], d: 1 });
      for (const side of [-1, 1] as const) {
        hb.add('hair', M.hair, geo.fade, { p: [side * 0.099 * faceW, 0.1, 0.028], s: [0.35, 1.25, 0.72], d: 2 });
      }
    }

    if (hasCap) {
      const capKey: MatKey = 'accent';
      hb.add(capKey, M[capKey], geo.capCrown, { p: [0, 0.148, -0.006], s: [1.07 * faceW, 0.95, 1.1] });
      hb.add(capKey, M[capKey], geo.capBrim, { p: [0, 0.152, 0.118], r: [-0.13, 0, 0] });
      hb.add(capKey, M[capKey], geo.capButton, { p: [0, 0.253, -0.006] });
      // Back strap opening hint.
      hb.add('shirtShade', M.shirtShade, geo.capButton, { p: [0, 0.168, -0.118], s: [2.6, 1.0, 0.5], d: 1 });
    }

    if (hasGlasses) {
      for (const side of [-1, 1] as const) {
        const gx = side * 0.043 * faceW;
        hb.add('dark', M.dark, geo.glassesFrame, { p: [gx, 0.09, 0.113], s: [1.0, 0.86, 1.0], d: 1 });
        hb.add('lens', M.lens, geo.glassesLens, { p: [gx, 0.09, 0.112], s: [1.0, 0.86, 1.0], d: 1 });
        hb.add('dark', M.dark, own(beamGeo([side * 0.069 * faceW, 0.094, 0.108], [side * 0.104 * faceW, 0.098, 0.0], 0.006, 0.006)), { d: 1 });
      }
      hb.add('dark', M.dark, own(roundedBoxGeometry(0.022, 0.007, 0.007, 0.003, 1)), { p: [0, 0.096, 0.114], d: 1 });
    }

    if (accessories.has('earrings')) {
      for (const side of [-1, 1] as const) {
        hb.add('metal', M.metal, geo.earring, { p: [side * 0.108 * faceW, 0.04, 0.0], r: [0, Math.PI / 2, 0], d: 1 });
      }
    }

    hb.finalize(this.head, 'npc-head-mesh', this.detailGroups, this.ownedGeometries);
    this.character.add(this.head);

    // ------------------------------------------------------------------
    // Held props (hidden by default)
    // ------------------------------------------------------------------
    const propMatPhone = mk({ color: 0x2b2f33, roughness: 0.35, metalness: 0.25 });
    const propMatBook = mk({ color: 0xcbb89a, roughness: 0.9, metalness: 0.0 });
    const propMatCup = mk({ color: 0xd9d2c6, roughness: 0.45, metalness: 0.05 });

    this.propPhone = new Mesh(geo.phone, propMatPhone);
    this.propPhone.name = 'npc-prop-phone';
    this.propPhone.position.set(0, -0.32, 0.055);
    this.propPhone.rotation.x = -0.35;
    this.propPhone.visible = false;
    this.propPhone.castShadow = true;
    this.forearmR.add(this.propPhone);

    this.propBook = new Mesh(geo.book, propMatBook);
    this.propBook.name = 'npc-prop-book';
    this.propBook.position.set(0, -0.32, 0.065);
    this.propBook.rotation.x = -0.4;
    this.propBook.visible = false;
    this.propBook.castShadow = true;
    this.forearmL.add(this.propBook);

    this.propCup = new Mesh(geo.cup, propMatCup);
    this.propCup.name = 'npc-prop-cup';
    this.propCup.position.set(0, -0.33, 0.042);
    this.propCup.visible = false;
    this.propCup.castShadow = true;
    this.forearmR.add(this.propCup);

    // ------------------------------------------------------------------
    // Height / build scaling (kept bounded for gameplay readability)
    // ------------------------------------------------------------------
    const h = Math.max(0.88, Math.min(1.08, appearance.heightScale ?? 1));
    const buildScale = build === 'slim' ? 0.95 : build === 'stocky' ? 1.07 : build === 'curvy' ? 1.04 : 1;
    const b = Math.max(0.9, Math.min(1.12, (appearance.bulkScale ?? 1) * buildScale));
    this.character.scale.set(b, h, b);
  }

  /**
   * Distance LOD: hides fine facial/accessory parts on far NPCs and the
   * mid-tier details on sleeping/far ones. Meshes are grouped so this is a
   * handful of visibility flips.
   */
  public setDetail(level: NPCDetailLevel): void {
    if (level === this.detailLevel) return;
    this.detailLevel = level;
    const rank = level === 'high' ? 2 : level === 'mid' ? 1 : 0;
    for (const group of this.detailGroups) {
      group.visible = rank >= ((group.userData.detailLevel as number) ?? 1);
    }
  }

  public getDetail(): NPCDetailLevel {
    return this.detailLevel;
  }

  public setProp(prop: 'phone' | 'book' | 'cup' | 'none'): void {
    this.propPhone.visible = prop === 'phone';
    this.propBook.visible = prop === 'book';
    this.propCup.visible = prop === 'cup';
  }

  public setTransform(x: number, y: number, z: number, facingYaw: number, groundY = 0): void {
    this.heightAboveGround = Math.max(0, y - groundY);
    this.object3D.position.set(x, groundY, z);
    this.object3D.rotation.y = facingYaw;
    this.character.position.y = this.heightAboveGround + this.poseOffsetY;
  }

  public setPoseOffsetY(offsetY: number): void {
    this.poseOffsetY = Number.isFinite(offsetY) ? offsetY : 0;
    this.character.position.y = this.heightAboveGround + this.poseOffsetY;
  }

  public getPoseOffsetY(): number {
    return this.poseOffsetY;
  }

  public setVisible(visible: boolean): void {
    this.object3D.visible = visible;
  }

  public dispose(): void {
    // Shared source geometries are owned by the manager; per-NPC merged
    // geometries and materials are disposed here.
    for (const geometry of this.ownedGeometries) geometry.dispose();
    this.ownedGeometries.length = 0;
    for (const material of this.ownedMaterials) material.dispose();
    this.ownedMaterials.length = 0;
    this.object3D.removeFromParent();
  }
}
