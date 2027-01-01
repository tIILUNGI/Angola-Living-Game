import {
  CapsuleGeometry,
  CircleGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  SphereGeometry,
  TorusGeometry,
  type BufferGeometry,
  type Material,
} from 'three';
import { VisualTextures } from '../visual/ProceduralTextures';
import {
  addBeam,
  addMesh,
  createLimbGeometry,
  createLoftGeometry,
  mixHex,
  roundedBoxGeometry,
  shadeHex,
} from '../visual/VisualKit';
import type { PlayerAppearance } from './appearance/PlayerAppearance';

/** Height of the hip / upper-body pivot above the player's feet (metres). */
export const PLAYER_HIP_HEIGHT = 0.92;

export interface PlayerMaterialLayer {
  readonly mat: MeshStandardMaterial;
  readonly factor: number;
}

/**
 * Complete visual rig for the main character. The gameplay layer only needs
 * the public pivots + transform methods exposed by Player; this builder owns
 * every mesh and material of the reference-inspired protagonist:
 * open hooded bomber jacket, off-white tee, slim dark denim, combat boots,
 * crossbody satchel, silver chain, wrist watch, short textured hair and a
 * trimmed beard/goatee.
 */
export interface PlayerAvatar {
  readonly root: Group;
  readonly character: Group;
  readonly shadow: Mesh<CircleGeometry, MeshBasicMaterial>;
  readonly referenceCenter: Object3D;
  readonly head: Group;
  readonly upperBody: Group;
  readonly armL: Group;
  readonly armR: Group;
  readonly forearmL: Group;
  readonly forearmR: Group;
  readonly legL: Group;
  readonly legR: Group;
  readonly shinL: Group;
  readonly shinR: Group;
  readonly footL: Group;
  readonly footR: Group;
  readonly geometries: Set<BufferGeometry>;
  readonly materials: Set<Material>;
  readonly shirtLayers: PlayerMaterialLayer[];
  readonly pantsLayers: PlayerMaterialLayer[];
  readonly shoeLayers: PlayerMaterialLayer[];
}

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function buildPlayerAvatar(initial: PlayerAppearance): PlayerAvatar {
  const geometries = new Set<BufferGeometry>();
  const materials = new Set<Material>();
  const shirtLayers: PlayerMaterialLayer[] = [];
  const pantsLayers: PlayerMaterialLayer[] = [];
  const shoeLayers: PlayerMaterialLayer[] = [];

  const trackGeo = <T extends BufferGeometry>(geometry: T): T => {
    geometries.add(geometry);
    return geometry;
  };
  const trackMat = <T extends Material>(material: T): T => {
    materials.add(material);
    return material;
  };
  const mat = (params: ConstructorParameters<typeof MeshStandardMaterial>[0]): MeshStandardMaterial =>
    trackMat(new MeshStandardMaterial(params));

  const tex = VisualTextures;
  const fabric = tex.fabricBump();
  const knit = tex.knitBump();
  const denim = tex.denimBump();
  const leather = tex.leatherBump();
  const skinBump = tex.skinBump();
  const hairBump = tex.hairBump();

  // --- Palette ---------------------------------------------------------
  const skinHex = 0x7b4b30;
  const skin = mat({ color: skinHex, roughness: 0.58, metalness: 0.02, bumpMap: skinBump, bumpScale: 0.012 });
  const skinDark = mat({ color: shadeHex(skinHex, 0.82), roughness: 0.64, metalness: 0.02, bumpMap: skinBump, bumpScale: 0.01 });
  const lip = mat({ color: mixHex(skinHex, 0x9c4a44, 0.4), roughness: 0.5, metalness: 0.0 });
  const mouthDark = mat({ color: 0x2a1713, roughness: 0.7 });
  const hair = mat({ color: 0x130f0d, roughness: 0.94, metalness: 0.0, bumpMap: hairBump, bumpScale: 0.02 });
  const brow = mat({ color: 0x16110e, roughness: 0.95 });
  const eyeWhite = mat({ color: 0xe9e2d6, roughness: 0.35, metalness: 0.0 });
  const iris = mat({ color: 0x2a160d, roughness: 0.3 });
  const pupil = mat({ color: 0x070504, roughness: 0.2 });

  const jacket = mat({
    color: initial.shirtColor,
    roughness: 0.83,
    metalness: 0.02,
    bumpMap: fabric,
    bumpScale: 0.018,
  });
  const jacketRib = mat({
    color: shadeHex(initial.shirtColor, 0.76),
    roughness: 0.9,
    metalness: 0.01,
    bumpMap: knit,
    bumpScale: 0.022,
  });
  const jacketDark = mat({
    color: shadeHex(initial.shirtColor, 0.58),
    roughness: 0.86,
    metalness: 0.03,
    bumpMap: fabric,
    bumpScale: 0.015,
  });
  shirtLayers.push({ mat: jacket, factor: 1 }, { mat: jacketRib, factor: 0.76 }, { mat: jacketDark, factor: 0.58 });

  const tee = mat({ color: 0xe9e2d4, roughness: 0.92, metalness: 0.0, bumpMap: fabric, bumpScale: 0.012 });
  const jeans = mat({
    color: initial.pantsColor,
    roughness: 0.9,
    metalness: 0.01,
    bumpMap: denim,
    bumpScale: 0.024,
  });
  const jeansDark = mat({
    color: shadeHex(initial.pantsColor, 0.74),
    roughness: 0.92,
    metalness: 0.01,
    bumpMap: denim,
    bumpScale: 0.018,
  });
  const jeansSeam = mat({ color: shadeHex(initial.pantsColor, 1.45), roughness: 0.88 });
  pantsLayers.push({ mat: jeans, factor: 1 }, { mat: jeansDark, factor: 0.74 }, { mat: jeansSeam, factor: 1.45 });

  const boots = mat({
    color: initial.shoesColor,
    roughness: 0.62,
    metalness: 0.04,
    bumpMap: leather,
    bumpScale: 0.02,
  });
  const bootsDark = mat({
    color: shadeHex(initial.shoesColor, 0.65),
    roughness: 0.72,
    metalness: 0.03,
    bumpMap: leather,
    bumpScale: 0.016,
  });
  const sole = mat({ color: 0x0d0c0b, roughness: 0.92, metalness: 0.0 });
  shoeLayers.push({ mat: boots, factor: 1 }, { mat: bootsDark, factor: 0.65 });

  const lace = mat({ color: 0x3c342d, roughness: 0.9 });
  const belt = mat({ color: 0x1a1512, roughness: 0.58, bumpMap: leather, bumpScale: 0.02 });
  const silver = mat({ color: 0xd2d5d9, roughness: 0.2, metalness: 0.95 });
  const brass = mat({ color: 0xc59c4d, roughness: 0.3, metalness: 0.88 });
  const zipMetal = mat({ color: 0x18191a, roughness: 0.42, metalness: 0.6 });
  const bagLeather = mat({ color: 0x1d1a18, roughness: 0.62, metalness: 0.03, bumpMap: leather, bumpScale: 0.02 });
  const watchFace = mat({ color: 0x101418, roughness: 0.25, metalness: 0.4 });

  // --- Root / shadow ---------------------------------------------------
  const root = new Group();
  root.name = 'player-root';
  const character = new Group();
  character.name = 'player-character';
  const shadowGeo = trackGeo(new CircleGeometry(0.48, 24));
  const shadowMat = trackMat(new MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
  }));
  const shadow = new Mesh(shadowGeo, shadowMat);
  shadow.name = 'player-shadow';
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  shadow.renderOrder = 1;
  root.add(shadow, character);

  // --- Shared geometries ----------------------------------------------
  const upperLegGeo = trackGeo(createLimbGeometry(0.42, 0.114, 0.09, 0.006, 12));
  const lowerLegGeo = trackGeo(createLimbGeometry(0.43, 0.087, 0.068, 0.022, 12));
  const bootShaftGeo = trackGeo(createLimbGeometry(0.205, 0.072, 0.065, 0.004, 12));
  const upperSleeveGeo = trackGeo(createLimbGeometry(0.27, 0.077, 0.062, 0.011, 12));
  const forearmSleeveGeo = trackGeo(createLimbGeometry(0.16, 0.063, 0.054, 0.005, 12));
  const cuffGeo = trackGeo(createLimbGeometry(0.05, 0.058, 0.055, 0.001, 14));
  const wristGeo = trackGeo(createLimbGeometry(0.055, 0.042, 0.038, 0.0, 12));
  const palmGeo = trackGeo(roundedBoxGeometry(0.076, 0.092, 0.034, 0.014, 2));
  const fingerGeo = trackGeo(new CapsuleGeometry(0.0092, 0.041, 3, 6));
  const thumbGeo = trackGeo(new CapsuleGeometry(0.0108, 0.034, 3, 6));

  // --- Legs ------------------------------------------------------------
  const buildLeg = (side: -1 | 1): { leg: Group; shin: Group; foot: Group } => {
    const label = side < 0 ? 'left' : 'right';
    const leg = new Group();
    leg.name = `player-leg-${label}`;
    leg.position.set(side * 0.105, PLAYER_HIP_HEIGHT, 0);
    addMesh(leg, upperLegGeo, jeans, 0, 0, 0, `player-thigh-${label}`, { sz: 0.93 });
    // Outer denim seam strip.
    addMesh(leg, trackGeo(roundedBoxGeometry(0.012, 0.33, 0.012, 0.004, 1)), jeansSeam, side * 0.108, -0.19, 0.005, `player-seam-${label}`);
    // Thigh pocket rivet (tiny metal dot).
    addMesh(leg, trackGeo(new SphereGeometry(0.008, 6, 5)), silver, side * 0.105, -0.05, 0.082, `player-rivet-${label}`);

    const shin = new Group();
    shin.name = `player-shin-${label}`;
    shin.position.y = -0.42;
    addMesh(shin, lowerLegGeo, jeans, 0, 0, 0, `player-calf-${label}`, { sz: 0.9 });
    // Denim cuff stacks just above the boot.
    addMesh(shin, trackGeo(new TorusGeometry(0.066, 0.012, 6, 14)), jeansDark, 0, -0.125, 0, `player-cuff-${label}`, { rx: Math.PI / 2, sz: 0.92 });
    // Combat boot shaft + rounded collar.
    addMesh(shin, bootShaftGeo, boots, 0, -0.215, 0, `player-boot-shaft-${label}`, { sz: 0.97 });
    addMesh(shin, trackGeo(new TorusGeometry(0.068, 0.012, 7, 16)), bootsDark, 0, -0.222, 0, `player-boot-collar-${label}`, { rx: Math.PI / 2, sz: 0.97 });
    for (let i = 0; i < 4; i += 1) {
      addMesh(
        shin,
        trackGeo(roundedBoxGeometry(0.064, 0.008, 0.012, 0.003, 1)),
        lace,
        0,
        -0.275 - i * 0.044,
        0.073,
        `player-lace-${label}-${i}`,
        { rz: i % 2 === 0 ? 0.24 : -0.24 },
      );
    }
    addMesh(shin, trackGeo(roundedBoxGeometry(0.026, 0.05, 0.014, 0.006, 1)), bootsDark, 0, -0.238, -0.07, `player-boot-tab-${label}`);

    const foot = new Group();
    foot.name = `player-foot-${label}`;
    foot.position.y = -0.42;
    addMesh(foot, trackGeo(roundedBoxGeometry(0.132, 0.10, 0.28, 0.036, 3)), boots, 0, -0.015, 0.06, `player-boot-${label}`);
    addMesh(foot, trackGeo(new SphereGeometry(0.062, 14, 10)), boots, 0, -0.018, 0.155, `player-toe-${label}`, { sx: 1.05, sy: 0.72, sz: 1.12 });
    addMesh(foot, trackGeo(roundedBoxGeometry(0.112, 0.055, 0.08, 0.018, 2)), bootsDark, 0, -0.054, -0.055, `player-heel-${label}`);
    addMesh(foot, trackGeo(roundedBoxGeometry(0.144, 0.03, 0.305, 0.012, 2)), sole, 0, -0.066, 0.058, `player-sole-${label}`);

    shin.add(foot);
    leg.add(shin);
    return { leg, shin, foot };
  };
  const left = buildLeg(-1);
  const right = buildLeg(1);
  const legL = left.leg;
  const legR = right.leg;
  const shinL = left.shin;
  const shinR = right.shin;
  const footL = left.foot;
  const footR = right.foot;

  // --- Upper body ------------------------------------------------------
  const upperBody = new Group();
  upperBody.name = 'player-upper-body';
  upperBody.position.y = PLAYER_HIP_HEIGHT;

  // Pelvis / denim seat.
  addMesh(
    upperBody,
    trackGeo(createLoftGeometry([
      { y: -0.025, rx: 0.15, rz: 0.096 },
      { y: 0.02, rx: 0.168, rz: 0.108 },
      { y: 0.1, rx: 0.17, rz: 0.11 },
      { y: 0.17, rx: 0.158, rz: 0.104 },
    ], { segments: 20 })),
    jeans,
    0, 0, 0,
    'player-pelvis',
  );
  // Fly seam + back pockets.
  addMesh(upperBody, trackGeo(roundedBoxGeometry(0.012, 0.13, 0.012, 0.004, 1)), jeansDark, 0, 0.055, 0.108, 'player-fly');
  for (const side of [-1, 1] as const) {
    addMesh(upperBody, trackGeo(roundedBoxGeometry(0.09, 0.085, 0.012, 0.006, 2)), jeansDark, side * 0.082, 0.07, -0.105, `player-back-pocket-${side}`, { rx: 0.08 });
  }
  // Leather belt, loops and brushed buckle.
  addMesh(
    upperBody,
    trackGeo(createLoftGeometry([
      { y: 0.132, rx: 0.165, rz: 0.111 },
      { y: 0.172, rx: 0.16, rz: 0.108 },
    ], { segments: 22, capTop: false, capBottom: false })),
    belt,
    0, 0, 0,
    'player-belt',
  );
  addMesh(upperBody, trackGeo(roundedBoxGeometry(0.056, 0.042, 0.016, 0.008, 2)), brass, 0, 0.152, 0.111, 'player-buckle');
  addMesh(upperBody, trackGeo(roundedBoxGeometry(0.034, 0.024, 0.008, 0.004, 1)), zipMetal, 0, 0.152, 0.119, 'player-buckle-inset');
  for (const side of [-1, 1] as const) {
    addMesh(upperBody, trackGeo(roundedBoxGeometry(0.014, 0.062, 0.014, 0.004, 1)), jeansDark, side * 0.085, 0.152, 0.102, `player-belt-loop-${side}`);
    addMesh(upperBody, trackGeo(roundedBoxGeometry(0.014, 0.062, 0.014, 0.004, 1)), jeansDark, side * 0.085, 0.152, -0.101, `player-belt-loop-b-${side}`);
  }

  // Off-white tee (inner layer, visible through the open jacket).
  addMesh(
    upperBody,
    trackGeo(createLoftGeometry([
      { y: 0.16, rx: 0.148, rz: 0.1 },
      { y: 0.28, rx: 0.156, rz: 0.108 },
      { y: 0.44, rx: 0.178, rz: 0.12 },
      { y: 0.56, rx: 0.188, rz: 0.118 },
      { y: 0.63, rx: 0.166, rz: 0.099 },
      { y: 0.662, rx: 0.092, rz: 0.078 },
    ], { segments: 22 })),
    tee,
    0, 0, 0,
    'player-tee',
  );
  // Subtle tee fold / hem seam.
  addMesh(upperBody, trackGeo(new TorusGeometry(0.15, 0.007, 6, 22)), mat({ color: 0xd9d2c3, roughness: 0.92 }), 0, 0.175, 0, 'player-tee-hem', { rx: Math.PI / 2, sy: 1 });
  addMesh(upperBody, trackGeo(new TorusGeometry(0.063, 0.011, 8, 22)), mat({ color: 0xdcd5c7, roughness: 0.92 }), 0, 0.652, 0.004, 'player-tee-collar', { rx: Math.PI / 2, sz: 0.94 });

  // Open hooded jacket body.
  const JACKET_SECTIONS = [
    { y: 0.17, rx: 0.196, rz: 0.132 },
    { y: 0.27, rx: 0.202, rz: 0.14 },
    { y: 0.41, rx: 0.218, rz: 0.152 },
    { y: 0.53, rx: 0.226, rz: 0.146 },
    { y: 0.61, rx: 0.2, rz: 0.122 },
    { y: 0.652, rx: 0.125, rz: 0.094 },
  ] as const;
  const OPEN_GAP = 0.52;
  addMesh(
    upperBody,
    trackGeo(createLoftGeometry(JACKET_SECTIONS, { gap: OPEN_GAP, segments: 26 })),
    jacket,
    0, 0, 0,
    'player-jacket',
  );
  // Ribbed bomber hem.
  addMesh(
    upperBody,
    trackGeo(createLoftGeometry([
      { y: 0.145, rx: 0.198, rz: 0.136 },
      { y: 0.2, rx: 0.203, rz: 0.139 },
      { y: 0.225, rx: 0.205, rz: 0.14 },
    ], { gap: OPEN_GAP, segments: 26 })),
    jacketRib,
    0, 0, 0,
    'player-jacket-hem',
  );
  // Zipper trims following the open front edges.
  const edge: [number, number][] = JACKET_SECTIONS.slice(0, 5).map((s) => [s.rx * Math.sin(OPEN_GAP), s.rz * Math.cos(OPEN_GAP)] as [number, number]);
  for (const side of [-1, 1] as const) {
    for (let i = 0; i < edge.length - 1; i += 1) {
      const [x0, z0] = edge[i]!;
      const [x1, z1] = edge[i + 1]!;
      addBeam(
        upperBody,
        [side * (x0 + 0.004), JACKET_SECTIONS[i]!.y, z0 + 0.006],
        [side * (x1 + 0.004), JACKET_SECTIONS[i + 1]!.y, z1 + 0.006],
        0.011,
        0.012,
        zipMetal,
        `player-zip-trim-${side}-${i}`,
      );
      addBeam(
        upperBody,
        [side * (x0 + 0.014), JACKET_SECTIONS[i]!.y, z0 + 0.003],
        [side * (x1 + 0.014), JACKET_SECTIONS[i + 1]!.y, z1 + 0.003],
        0.007,
        0.008,
        brass,
        `player-zip-teeth-${side}-${i}`,
      );
    }
    // Slanted hand-warmer pocket welts + snap button.
    addBeam(upperBody, [side * 0.125, 0.33, 0.159], [side * 0.198, 0.285, 0.137], 0.014, 0.014, jacketDark, `player-pocket-${side}`);
    addMesh(upperBody, trackGeo(new SphereGeometry(0.01, 8, 6)), brass, side * 0.197, 0.35, 0.141, `player-snap-${side}`);
    // Shoulder panel seam.
    addBeam(upperBody, [side * 0.115, 0.6, 0.092], [side * 0.22, 0.565, 0.02], 0.012, 0.012, jacketDark, `player-shoulder-seam-${side}`);
  }
  // Zipper pull at the hem.
  addMesh(upperBody, trackGeo(roundedBoxGeometry(0.018, 0.052, 0.014, 0.006, 1)), brass, 0.11, 0.235, 0.137, 'player-zip-pull', { rz: 0.12 });
  // Chest utility pocket with zip (left chest).
  addBeam(upperBody, [-0.19, 0.49, 0.088], [-0.07, 0.5, 0.135], 0.012, 0.01, jacketDark, 'player-chest-pocket');
  addBeam(upperBody, [-0.19, 0.49, 0.093], [-0.07, 0.5, 0.14], 0.006, 0.006, brass, 'player-chest-zip');
  // Rolled hood behind the neck.
  addMesh(upperBody, trackGeo(new TorusGeometry(0.108, 0.043, 10, 26)), jacket, 0, 0.655, -0.02, 'player-hood-roll', { rx: Math.PI / 2, sx: 1.14, sy: 1, sz: 0.95 });
  addMesh(upperBody, trackGeo(new SphereGeometry(0.105, 16, 10)), jacketDark, 0, 0.668, -0.105, 'player-hood-back', { sx: 1.3, sy: 0.62, sz: 0.72 });
  // Shoulder caps.
  for (const side of [-1, 1] as const) {
    addMesh(upperBody, trackGeo(new SphereGeometry(0.08, 14, 10)), jacket, side * 0.224, 0.57, 0, `player-shoulder-${side}`, { sx: 1.04, sy: 0.96, sz: 0.98 });
  }

  // Necklace: silver chain + small angular pendant resting on the tee.
  addMesh(upperBody, trackGeo(new TorusGeometry(0.086, 0.0055, 6, 30, Math.PI)), silver, 0, 0.592, 0.143, 'player-chain', { rz: Math.PI, rx: -0.12, sy: 0.92 });
  addMesh(upperBody, trackGeo(roundedBoxGeometry(0.022, 0.032, 0.007, 0.004, 1)), silver, 0, 0.5, 0.153, 'player-pendant', { rz: Math.PI / 4 });
  // Thin chain clasp peeking around the neck.
  addMesh(upperBody, trackGeo(new TorusGeometry(0.061, 0.0045, 5, 22)), silver, 0, 0.647, 0.0, 'player-chain-neck', { rx: Math.PI / 2, sx: 1.05, sz: 1.02 });

  // Crossbody satchel: strap front + back + shoulder bridge.
  const strapFrontA: [number, number, number] = [-0.182, 0.612, 0.07];
  const strapFrontB: [number, number, number] = [0.205, 0.14, 0.132];
  const strapBackA: [number, number, number] = [-0.182, 0.612, -0.075];
  const strapBackB: [number, number, number] = [0.205, 0.14, -0.122];
  addBeam(upperBody, strapFrontA, strapFrontB, 0.04, 0.015, bagLeather, 'player-strap-front');
  addBeam(upperBody, strapBackA, strapBackB, 0.04, 0.015, bagLeather, 'player-strap-back');
  addBeam(upperBody, strapFrontA, strapBackA, 0.04, 0.016, bagLeather, 'player-strap-shoulder');
  addBeam(upperBody, [-0.04, 0.405, 0.157], [0.015, 0.32, 0.172], 0.054, 0.019, jacketDark, 'player-strap-keeper');
  addMesh(upperBody, trackGeo(roundedBoxGeometry(0.048, 0.034, 0.022, 0.006, 1)), brass, -0.04, 0.405, 0.162, 'player-strap-buckle', { rz: -0.61 });
  // Satchel body, flap, buckle and side pocket.
  const bag = new Group();
  bag.name = 'player-satchel';
  bag.position.set(0.255, -0.02, -0.105);
  addMesh(bag, trackGeo(roundedBoxGeometry(0.105, 0.245, 0.22, 0.03, 3)), bagLeather, 0, 0, 0, 'player-bag-body');
  addMesh(bag, trackGeo(roundedBoxGeometry(0.11, 0.11, 0.228, 0.03, 3)), jacketDark, 0, 0.075, 0.0, 'player-bag-flap');
  addMesh(bag, trackGeo(roundedBoxGeometry(0.02, 0.026, 0.036, 0.006, 1)), brass, 0.058, 0.035, 0, 'player-bag-buckle');
  addMesh(bag, trackGeo(roundedBoxGeometry(0.03, 0.17, 0.13, 0.014, 2)), bagLeather, 0.048, -0.055, 0.02, 'player-bag-pocket');
  upperBody.add(bag);

  // --- Arms ------------------------------------------------------------
  const buildArm = (side: -1 | 1) => {
    const label = side < 0 ? 'left' : 'right';
    const arm = new Group();
    arm.name = `player-arm-${label}`;
    arm.position.set(side * 0.232, 0.56, 0);
    addMesh(arm, upperSleeveGeo, jacket, 0, 0, 0, `player-upper-sleeve-${label}`, { sz: 0.98 });
    // Quilted sleeve seam.
    addMesh(arm, trackGeo(new TorusGeometry(0.07, 0.006, 5, 14)), jacketDark, 0, -0.12, 0, `player-sleeve-seam-${label}`, { rx: Math.PI / 2, sz: 0.98 });

    const forearm = new Group();
    forearm.name = `player-forearm-${label}`;
    forearm.position.y = -0.27;
    addMesh(forearm, forearmSleeveGeo, jacket, 0, 0, 0, `player-forearm-sleeve-${label}`, { sz: 0.98 });
    addMesh(forearm, cuffGeo, jacketRib, 0, -0.158, 0, `player-cuff-${label}`, { sz: 0.98 });
    addMesh(forearm, wristGeo, skin, 0, -0.198, 0, `player-wrist-${label}`);

    // Palm + fingers + thumb (anatomically grouped, relaxed slight curl).
    addMesh(forearm, palmGeo, skin, 0, -0.262, 0.006, `player-palm-${label}`);
    addMesh(forearm, trackGeo(roundedBoxGeometry(0.062, 0.036, 0.024, 0.01, 1)), skinDark, 0, -0.272, -0.01, `player-hand-back-${label}`);
    const fingerLengths = [0.066, 0.076, 0.072, 0.058];
    for (let i = 0; i < 4; i += 1) {
      const x = -0.027 + i * 0.018;
      addMesh(
        forearm,
        fingerGeo,
        skin,
        x,
        -0.312 - fingerLengths[i]! * 0.5,
        0.012,
        `player-finger-${label}-${i}`,
        { rx: 0.2, rz: (i - 1.5) * 0.03, sy: 1.15 + (i === 1 || i === 2 ? 0.1 : 0) },
      );
    }
    // Knuckle ridge.
    addMesh(forearm, trackGeo(new SphereGeometry(0.036, 10, 6)), skin, 0, -0.302, 0.02, `player-knuckles-${label}`, { sx: 1.02, sy: 0.28, sz: 0.38 });
    // Thumb on the inner side of each hand.
    const inward = side < 0 ? 1 : -1;
    addMesh(
      forearm,
      thumbGeo,
      skin,
      inward * 0.046,
      -0.286,
      0.022,
      `player-thumb-${label}`,
      { rx: 0.35, rz: inward * 0.72 },
    );

    arm.add(forearm);
    return { arm, forearm };
  };
  const armLeft = buildArm(-1);
  const armRight = buildArm(1);
  const armL = armLeft.arm;
  const armR = armRight.arm;
  const forearmL = armLeft.forearm;
  const forearmR = armRight.forearm;

  // Wrist watch on the left wrist.
  {
    const strap = trackGeo(new CylinderGeometry(0.047, 0.047, 0.025, 18, 1, true));
    addMesh(forearmL, strap, bagLeather, 0, -0.214, 0, 'player-watch-strap');
    addMesh(forearmL, trackGeo(new CylinderGeometry(0.025, 0.025, 0.016, 20)), silver, -0.049, -0.214, 0, 'player-watch-case', { rz: Math.PI / 2 });
    addMesh(forearmL, trackGeo(new CylinderGeometry(0.021, 0.021, 0.006, 20)), watchFace, -0.058, -0.214, 0, 'player-watch-face', { rz: Math.PI / 2 });
    addMesh(forearmL, trackGeo(roundedBoxGeometry(0.007, 0.004, 0.003, 0.001, 1)), silver, -0.062, -0.207, 0.006, 'player-watch-hand');
    // Thin silver bracelet on the right wrist.
    addMesh(forearmR, trackGeo(new TorusGeometry(0.045, 0.004, 5, 20)), silver, 0, -0.23, 0, 'player-bracelet', { rx: Math.PI / 2, sz: 0.94 });
  }

  // --- Head ------------------------------------------------------------
  const head = new Group();
  head.name = 'player-head';
  head.position.set(0, 0.755, 0);

  // Neck.
  addMesh(head, trackGeo(createLimbGeometry(0.12, 0.054, 0.06, 0.0, 14)), skin, 0, 0.008, -0.004, 'player-neck', { sz: 0.96 });
  // Anatomical cranium / face mass.
  addMesh(
    head,
    trackGeo(createLoftGeometry([
      { y: -0.056, rx: 0.04, rz: 0.046, z: 0.027 },
      { y: -0.032, rx: 0.067, rz: 0.075, z: 0.016 },
      { y: 0.01, rx: 0.091, rz: 0.094, z: 0.008 },
      { y: 0.05, rx: 0.102, rz: 0.103, z: 0.002 },
      { y: 0.085, rx: 0.104, rz: 0.105, z: 0 },
      { y: 0.12, rx: 0.096, rz: 0.099, z: -0.003 },
      { y: 0.15, rx: 0.075, rz: 0.08, z: -0.005 },
      { y: 0.167, rx: 0.032, rz: 0.038, z: -0.006 },
    ], { segments: 24 })),
    skin,
    0, 0, 0,
    'player-skull',
  );
  // Cheekbone highlights.
  for (const side of [-1, 1] as const) {
    addMesh(head, trackGeo(new SphereGeometry(0.03, 12, 8)), skin, side * 0.058, 0.052, 0.072, `player-cheek-${side}`, { sx: 1.08, sy: 0.9, sz: 0.72 });
  }
  // Ears.
  for (const side of [-1, 1] as const) {
    addMesh(head, trackGeo(new SphereGeometry(0.022, 10, 8)), skin, side * 0.107, 0.062, -0.002, `player-ear-${side}`, { sx: 0.5, sy: 1.25, sz: 0.9 });
    addMesh(head, trackGeo(new SphereGeometry(0.011, 8, 6)), skinDark, side * 0.111, 0.064, 0.006, `player-ear-inner-${side}`, { sx: 0.35, sy: 1.15, sz: 0.75 });
  }
  // Eyes: sclera, iris, pupil, catchlight, hooded upper lid and brow.
  for (const side of [-1, 1] as const) {
    const ex = side * 0.043;
    addMesh(head, trackGeo(new SphereGeometry(0.02, 12, 10)), eyeWhite, ex, 0.09, 0.093, `player-eye-white-${side}`, { sx: 1.22, sy: 0.72, sz: 0.52 });
    addMesh(head, trackGeo(new SphereGeometry(0.0108, 12, 10)), iris, ex, 0.0895, 0.101, `player-iris-${side}`, { sx: 1, sy: 1, sz: 0.5 });
    addMesh(head, trackGeo(new SphereGeometry(0.0052, 8, 8)), pupil, ex, 0.0895, 0.106, `player-pupil-${side}`, { sz: 0.42 });
    addMesh(head, trackGeo(new SphereGeometry(0.0028, 6, 6)), trackMat(new MeshBasicMaterial({ color: 0xffffff })), ex - side * 0.003, 0.093, 0.109, `player-glint-${side}`, { cast: false, receive: false });
    addMesh(head, trackGeo(new SphereGeometry(0.024, 12, 8)), skin, ex, 0.0995, 0.095, `player-eyelid-${side}`, { sx: 1.18, sy: 0.34, sz: 0.7, rx: 0.25 });
    addMesh(head, trackGeo(new SphereGeometry(0.018, 10, 6)), skinDark, ex, 0.078, 0.097, `player-lower-lid-${side}`, { sx: 1.18, sy: 0.25, sz: 0.55 });
    const browGeo = trackGeo(roundedBoxGeometry(0.055, 0.011, 0.016, 0.005, 1));
    addMesh(head, browGeo, brow, ex, 0.119, 0.101, `player-brow-${side}`, { rz: side * 0.11, rx: 0.15 });
  }
  // Nose bridge, tip and nostril wings.
  addMesh(head, trackGeo(new SphereGeometry(0.018, 10, 8)), skin, 0, 0.076, 0.101, 'player-nose-bridge', { sx: 0.72, sy: 1.75, sz: 0.82, rx: 0.32 });
  addMesh(head, trackGeo(new SphereGeometry(0.027, 14, 10)), skin, 0, 0.05, 0.117, 'player-nose-tip', { sx: 0.98, sy: 0.82, sz: 0.92 });
  for (const side of [-1, 1] as const) {
    addMesh(head, trackGeo(new SphereGeometry(0.017, 10, 8)), skin, side * 0.024, 0.047, 0.107, `player-nostril-wing-${side}`, { sx: 0.9, sy: 0.8, sz: 0.85 });
    addMesh(head, trackGeo(new SphereGeometry(0.006, 8, 6)), mouthDark, side * 0.012, 0.039, 0.122, `player-nostril-${side}`, { sx: 1.15, sy: 0.5, sz: 0.5 });
  }
  // Lips + mouth line.
  addMesh(head, trackGeo(roundedBoxGeometry(0.064, 0.012, 0.02, 0.006, 2)), lip, 0, 0.023, 0.104, 'player-upper-lip');
  addMesh(head, trackGeo(roundedBoxGeometry(0.056, 0.014, 0.022, 0.007, 2)), lip, 0, 0.009, 0.102, 'player-lower-lip');
  addMesh(head, trackGeo(roundedBoxGeometry(0.054, 0.004, 0.014, 0.002, 1)), mouthDark, 0, 0.016, 0.112, 'player-mouth-line');
  // Upper lip / philtrum shadow.
  addMesh(head, trackGeo(new SphereGeometry(0.014, 8, 6)), skinDark, 0, 0.031, 0.107, 'player-philtrum', { sx: 1.25, sy: 0.65, sz: 0.45 });

  // Trimmed beard, moustache and sideburns.
  const beardChin = trackGeo(new SphereGeometry(0.033, 12, 8));
  addMesh(head, beardChin, hair, 0, -0.036, 0.063, 'player-goatee', { sx: 1.3, sy: 0.82, sz: 0.55 });
  addMesh(head, trackGeo(new SphereGeometry(0.02, 10, 6)), hair, 0, 0.004, 0.091, 'player-soul-patch', { sx: 1.1, sy: 0.55, sz: 0.5 });
  for (const side of [-1, 1] as const) {
    addMesh(head, trackGeo(new SphereGeometry(0.024, 10, 8)), hair, side * 0.064, -0.016, 0.058, `player-jaw-beard-${side}`, { sx: 0.72, sy: 1.5, sz: 0.5, rz: side * 0.32 });
    addMesh(head, trackGeo(roundedBoxGeometry(0.036, 0.011, 0.016, 0.004, 1)), hair, side * 0.021, 0.034, 0.11, `player-moustache-${side}`, { rz: side * 0.2, rx: 0.12 });
    addMesh(head, trackGeo(roundedBoxGeometry(0.014, 0.085, 0.022, 0.005, 1)), hair, side * 0.098, 0.07, 0.02, `player-sideburn-${side}`, { rz: side * 0.06 });
  }

  // Short textured hair: skin-fade cap, raised crown and instanced curls.
  addMesh(
    head,
    trackGeo(new SphereGeometry(0.109, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55)),
    hair,
    0, 0.1, -0.008,
    'player-hair-cap',
    { sx: 1.02, sy: 0.82, sz: 1.06, rx: -0.17 },
  );
  // Fade transition around temples/back.
  for (const side of [-1, 1] as const) {
    addMesh(head, trackGeo(new SphereGeometry(0.021, 8, 6)), brow, side * 0.099, 0.1, 0.028, `player-fade-${side}`, { sx: 0.35, sy: 1.25, sz: 0.72 });
  }
  addMesh(head, trackGeo(new SphereGeometry(0.09, 16, 10)), hair, 0, 0.096, -0.036, 'player-hair-back', { sx: 1.03, sy: 0.82, sz: 0.72 });

  const curlCount = 26;
  const curlGeo = trackGeo(new DodecahedronGeometry(0.024, 0));
  const curls = new InstancedMesh(curlGeo, hair, curlCount);
  curls.name = 'player-hair-curls';
  curls.castShadow = true;
  curls.receiveShadow = true;
  const rand = seeded(0x5a2c);
  const dummy = new Object3D();
  for (let i = 0; i < curlCount; i += 1) {
    const angle = (i / curlCount) * Math.PI * 2 + rand() * 0.35;
    const ring = i < 12 ? 0.38 : i < 21 ? 0.68 : 0.9;
    const x = Math.cos(angle) * 0.088 * ring;
    const z = -0.012 + Math.sin(angle) * 0.094 * ring;
    const dome = Math.sqrt(Math.max(0.05, 1 - ring * ring * 0.82));
    const y = 0.124 + 0.062 * dome + (rand() - 0.5) * 0.012;
    dummy.position.set(x, y, Math.max(-0.1, Math.min(0.078, z)));
    dummy.rotation.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
    const s = 0.78 + rand() * 0.5;
    dummy.scale.set(s, s * 0.88, s);
    dummy.updateMatrix();
    curls.setMatrixAt(i, dummy.matrix);
  }
  curls.instanceMatrix.needsUpdate = true;
  head.add(curls);

  // --- Assemble --------------------------------------------------------
  upperBody.add(head, armL, armR);
  character.add(legL, legR, upperBody);

  const referenceCenter = new Object3D();
  referenceCenter.name = 'player-reference-center';
  referenceCenter.position.set(0, 0.95, 0);
  character.add(referenceCenter);

  return {
    root,
    character,
    shadow,
    referenceCenter,
    head,
    upperBody,
    armL,
    armR,
    forearmL,
    forearmR,
    legL,
    legR,
    shinL,
    shinR,
    footL,
    footR,
    geometries,
    materials,
    shirtLayers,
    pantsLayers,
    shoeLayers,
  };
}
