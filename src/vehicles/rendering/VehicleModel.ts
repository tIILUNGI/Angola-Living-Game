import {
  BoxGeometry,
  CircleGeometry,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  PointLight,
  Shape,
  SphereGeometry,
  TorusGeometry,
  type BufferGeometry,
} from 'three';
import type { VehicleConfig, VehicleDamageState } from '../config/VehicleTypes';
import { VisualTextures } from '../../visual/ProceduralTextures';
import {
  addBeam,
  addMesh,
  addRod,
  createPane,
  roundedBoxGeometry,
} from '../../visual/VisualKit';

/**
 * Stage 5.2 luxury sedan. Local frame: +Z forward, +Y up, +X is the car's left
 * side (driver side for this left-hand-drive car). Ground sits at y = 0.
 *
 * The body is an extruded side silhouette with bevelled shoulders, a separate
 * glazed greenhouse so the full interior stays visible, and wheels built from
 * tyre / rim ring / spokes / brake disc parts. Public API (setPose,
 * animateWheels) is unchanged; setLights() lets the game drive night lighting
 * and brake/reverse lamps.
 */
export class VehicleModel {
  public readonly group = new Group();
  private readonly wheelFL: Group;
  private readonly wheelFR: Group;
  private readonly spinFL: Group;
  private readonly spinFR: Group;
  private readonly spinBL: Group;
  private readonly spinBR: Group;
  private readonly steerSpin: Group;
  private readonly wheelRadius: number;
  private readonly doorFL: Group = new Group();
  private readonly doorFR: Group = new Group();
  private doorOpenLeft = 0;
  private doorOpenRight = 0;

  private readonly headlightMat: MeshStandardMaterial;
  private readonly drlMat: MeshStandardMaterial;
  private readonly tailMat: MeshStandardMaterial;
  private readonly brakeMat: MeshStandardMaterial;
  private readonly reverseMat: MeshStandardMaterial;
  private readonly screenMat: MeshStandardMaterial;
  private readonly clusterMat: MeshStandardMaterial;
  private readonly interiorLightMat: MeshStandardMaterial;
  private readonly cabinLight: PointLight;
  private readonly glassFrontMat: MeshStandardMaterial;
  private readonly glassRearMat: MeshStandardMaterial;
  private readonly glassSideMat: MeshStandardMaterial;
  private readonly paintMat: MeshPhysicalMaterial;
  private readonly paintColor: number;

  // Stage 5.3 damage visuals: deformable zone groups (restored by resetDamage).
  private readonly damageFront = new Group();
  private readonly damageRear = new Group();
  private readonly damageLeft = new Group();
  private readonly damageRight = new Group();

  /** Cached light state so light intensities can be updated cheaply every frame. */
  private nightFactor = 0;
  private braking = false;
  private reversing = false;
  private crushFront = 0;
  private crushRear = 0;
  private crushLeft = 0;
  private crushRight = 0;
  private damageState: VehicleDamageState = 'pristine';

  public constructor(config: VehicleConfig) {
    this.group.name = `vehicle-${config.id}`;
    this.doorFL.name = 'door-fl';
    this.doorFR.name = 'door-fr';
    const L = config.length;
    const W = config.width;
    const halfL = L / 2;
    const halfW = W / 2;
    const r = config.wheelRadius;
    this.wheelRadius = r;

    // ------------------------------------------------------------------
    // Materials
    // ------------------------------------------------------------------
    const tex = VisualTextures;
    const leatherBump = tex.leatherBump();
    const tireBump = tex.tireBump();
    const fabricBump = tex.fabricBump();

    const paint = new MeshPhysicalMaterial({
      color: config.color,
      metalness: 0.42,
      roughness: 0.26,
      clearcoat: 1,
      clearcoatRoughness: 0.07,
    });
    this.paintMat = paint;
    this.paintColor = config.color;
    const paintDark = new MeshStandardMaterial({ color: shade(config.color, 0.55), metalness: 0.55, roughness: 0.42 });
    const chrome = new MeshStandardMaterial({ color: 0xd9dde2, metalness: 0.96, roughness: 0.14 });
    const glossBlack = new MeshStandardMaterial({ color: 0x0c0d0f, metalness: 0.35, roughness: 0.22 });
    const darkPlastic = new MeshStandardMaterial({ color: 0x17181a, metalness: 0.05, roughness: 0.78 });
    const rubber = new MeshStandardMaterial({
      color: 0x111213,
      roughness: 0.94,
      metalness: 0.0,
      bumpMap: tireBump,
      bumpScale: 0.03,
    });
    const glass = new MeshStandardMaterial({
      color: 0x1c2c36,
      roughness: 0.06,
      metalness: 0.25,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      side: DoubleSide,
    });
    // Separate glass materials per zone so impacts can craze only the damaged panes.
    this.glassFrontMat = glass.clone();
    this.glassRearMat = glass.clone();
    this.glassSideMat = glass.clone();
    const mirrorGlass = new MeshStandardMaterial({ color: 0x9fb8c8, metalness: 0.9, roughness: 0.08 });
    const leather = new MeshStandardMaterial({
      color: 0x1a1512,
      roughness: 0.62,
      metalness: 0.02,
      bumpMap: leatherBump,
      bumpScale: 0.02,
    });
    const leatherSoft = new MeshStandardMaterial({
      color: 0x2a221d,
      roughness: 0.68,
      metalness: 0.02,
      bumpMap: leatherBump,
      bumpScale: 0.018,
    });
    const headliner = new MeshStandardMaterial({ color: 0x1d1c1b, roughness: 0.9, bumpMap: fabricBump, bumpScale: 0.015 });
    const stitch = new MeshStandardMaterial({ color: 0xd8b24a, roughness: 0.55, metalness: 0.25 });
    const alloy = new MeshStandardMaterial({ color: 0xc9ced4, metalness: 0.92, roughness: 0.22 });
    const brakeMetal = new MeshStandardMaterial({ color: 0x5d6066, metalness: 0.85, roughness: 0.42 });
    const caliperMat = new MeshStandardMaterial({ color: 0xc7a23c, metalness: 0.5, roughness: 0.4 });
    const seamMat = new MeshStandardMaterial({ color: 0x101010, roughness: 0.9 });

    this.headlightMat = new MeshStandardMaterial({
      color: 0xf3f6ff,
      emissive: 0xe6f0ff,
      emissiveIntensity: 0.35,
      roughness: 0.18,
      metalness: 0.2,
    });
    this.drlMat = new MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffffff,
      emissiveIntensity: 0.5,
      roughness: 0.2,
    });
    this.tailMat = new MeshStandardMaterial({
      color: 0x7a1212,
      emissive: 0xff1a1a,
      emissiveIntensity: 0.35,
      roughness: 0.3,
    });
    this.brakeMat = new MeshStandardMaterial({
      color: 0x8a1010,
      emissive: 0xff2020,
      emissiveIntensity: 0.45,
      roughness: 0.3,
    });
    this.reverseMat = new MeshStandardMaterial({
      color: 0xd8dde2,
      emissive: 0xffffff,
      emissiveIntensity: 0.0,
      roughness: 0.3,
    });

    const centerScreenTex = tex.centerScreen();
    const clusterTex = tex.cluster();
    this.screenMat = new MeshStandardMaterial({
      map: centerScreenTex ?? undefined,
      emissiveMap: centerScreenTex ?? undefined,
      color: centerScreenTex ? 0xffffff : 0x0a141c,
      emissive: 0xffffff,
      emissiveIntensity: 0.85,
      roughness: 0.2,
      metalness: 0.1,
      side: DoubleSide,
    });
    this.clusterMat = new MeshStandardMaterial({
      map: clusterTex ?? undefined,
      emissiveMap: clusterTex ?? undefined,
      color: clusterTex ? 0xffffff : 0x081018,
      emissive: 0xffffff,
      emissiveIntensity: 0.85,
      roughness: 0.2,
      metalness: 0.1,
      side: DoubleSide,
    });
    this.interiorLightMat = new MeshStandardMaterial({
      color: 0x2a2622,
      emissive: 0xe8c27a,
      emissiveIntensity: 0.0,
      roughness: 0.6,
    });
    // Soft cabin fill so the leather, dash and screens stay readable in
    // daylight (the roof blocks the sky light) and glow warm at night.
    this.cabinLight = new PointLight(0xffdfb8, 1.8, 3.0, 1.6);
    this.cabinLight.position.set(0, 1.3, -0.12);
    this.cabinLight.castShadow = false;
    this.group.add(this.cabinLight);

    // ------------------------------------------------------------------
    // Lower body: extruded side profile with bevelled shoulders
    // ------------------------------------------------------------------
    const bevel = 0.05;
    const shapeFrom = (pts: readonly [number, number][]): Shape => {
      const shape = new Shape();
      shape.moveTo(pts[0]![0], pts[0]![1]);
      for (let i = 1; i < pts.length; i += 1) shape.lineTo(pts[i]![0], pts[i]![1]);
      shape.closePath();
      return shape;
    };
    const extrudeProfile = (pts: readonly [number, number][], extrudeDepth: number): BufferGeometry => {
      const geo = new ExtrudeGeometry(shapeFrom(pts), {
        depth: extrudeDepth,
        bevelEnabled: true,
        bevelThickness: bevel,
        bevelSize: 0.04,
        bevelSegments: 3,
        steps: 1,
        curveSegments: 4,
      });
      geo.rotateY(-Math.PI / 2);
      geo.translate(extrudeDepth / 2, 0, 0);
      return geo;
    };
    const depth = W - bevel * 2;
    // Stage 5.2: solid front clip (hood/bay), solid rear clip (trunk) and two
    // thin side panels instead of one full-width extrusion, so the cabin is a
    // real open tub: the dashboard, steering wheel, console and seats are not
    // buried under a silver body deck when viewed from the cockpit.
    const sideProfile: readonly [number, number][] = [
      [halfL - 0.07, 0.24],
      [halfL, 0.34],
      [halfL, 0.62],
      [halfL - 0.06, 0.74],
      [halfL - 0.48, 0.845],
      [0.86, 0.93],
      [0.55, 0.955],
      [-1.2, 0.97],
      [-1.62, 0.955],
      [-1.93, 0.895],
      [-halfL + 0.01, 0.78],
      [-halfL, 0.42],
      [-halfL + 0.05, 0.27],
      [-halfL + 0.18, 0.2],
      [halfL - 0.18, 0.2],
    ];
    const frontClip: readonly [number, number][] = [
      [0.7, 0.2],
      [halfL - 0.18, 0.2],
      [halfL - 0.07, 0.24],
      [halfL, 0.34],
      [halfL, 0.62],
      [halfL - 0.06, 0.74],
      [halfL - 0.48, 0.845],
      [0.86, 0.93],
      [0.7, 0.943],
    ];
    const rearClip: readonly [number, number][] = [
      [-1.36, 0.2],
      [-halfL + 0.18, 0.2],
      [-halfL + 0.05, 0.27],
      [-halfL, 0.42],
      [-halfL + 0.01, 0.78],
      [-1.93, 0.895],
      [-1.62, 0.955],
      [-1.36, 0.966],
    ];
    addMesh(this.group, extrudeProfile(frontClip, depth), paint, 0, 0, 0, 'vehicle-body-front');
    addMesh(this.group, extrudeProfile(rearClip, depth), paint, 0, 0, 0, 'vehicle-body-rear');
    for (const side of [-1, 1] as const) {
      // 0.05 extrude + 2 × 0.05 bevel = 0.15 wall; outer skin sits at halfW,
      // inner face at halfW - 0.15, so the cabin is ~1.48 m wide.
      addMesh(this.group, extrudeProfile(sideProfile, 0.05), paint, side * (halfW - 0.075), 0, 0, `vehicle-body-side-${side}`);
    }

    // Sill / lower valance strips and rocker panels.
    for (const side of [-1, 1] as const) {
      addMesh(this.group, roundedBoxGeometry(0.05, 0.1, 2.3, 0.02, 2), darkPlastic, side * (halfW - 0.01), 0.215, 0, `vehicle-sill-${side}`);
      // Subtle body crease along the doors.
      addBeam(this.group, [side * (halfW + 0.001), 0.8, 0.62], [side * (halfW + 0.001), 0.78, -1.6], 0.012, 0.02, paintDark, `vehicle-crease-${side}`, false);
      // Door shut lines (front door, B-pillar door split, rear door).
      for (const z of [0.72, -0.38, -1.42]) {
        addBeam(
          this.group,
          [side * (halfW + 0.001), z === 0.72 ? 0.32 : 0.3, z],
          [side * (halfW + 0.001), 0.94, z - (z === 0.72 ? 0.06 : z === -1.42 ? 0.1 : 0)],
          0.01,
          0.012,
          seamMat,
          `vehicle-seam-${side}-${z}`,
          false,
        );
      }
      // Chrome beltline strip.
      addBeam(this.group, [side * (halfW - 0.008), 0.965, 0.6], [side * (halfW - 0.008), 0.965, -1.66], 0.014, 0.024, chrome, `vehicle-belt-chrome-${side}`, false);
      // Door handles.
      for (const z of [-0.02, -1.02]) {
        addMesh(this.group, roundedBoxGeometry(0.028, 0.032, 0.17, 0.012, 2), chrome, side * (halfW + 0.012), 0.875, z, `vehicle-handle-${side}-${z}`, { cast: false });
      }
      // Fuel filler cap (rear left).
      if (side > 0) {
        const cap = addMesh(this.group, new CircleGeometry(0.085, 20), paintDark, halfW + 0.004, 0.76, -1.78, 'vehicle-fuel-cap', { ry: Math.PI / 2, cast: false });
        cap.receiveShadow = false;
      }
    }

    // ------------------------------------------------------------------
    // Greenhouse: roof, pillars, glass
    // ------------------------------------------------------------------
    const roofFrontZ = 0.2;
    const roofRearZ = -1.2;
    const roofY = 1.42;
    const roofGeo = roundedBoxGeometry(1.42, 0.085, 1.44, 0.04, 3);
    addMesh(this.group, roofGeo, paint, 0, roofY + 0.02, (roofFrontZ + roofRearZ) / 2, 'vehicle-roof');
    // Roof crown accent and shark-fin antenna.
    addMesh(this.group, roundedBoxGeometry(1.24, 0.03, 1.2, 0.014, 2), paint, 0, roofY + 0.068, -0.52, 'vehicle-roof-crown', { cast: false });
    const finShape = new Shape();
    finShape.moveTo(0, 0);
    finShape.lineTo(0.16, 0);
    finShape.lineTo(0.1, 0.07);
    finShape.lineTo(0.0, 0.045);
    finShape.closePath();
    const finGeo = new ExtrudeGeometry(finShape, { depth: 0.03, bevelEnabled: false });
    finGeo.rotateY(-Math.PI / 2);
    addMesh(this.group, finGeo, glossBlack, 0.015, roofY + 0.055, -1.1, 'vehicle-antenna', { cast: false });
    // Panoramic dark glass panel in the roof.
    addMesh(this.group, roundedBoxGeometry(0.72, 0.012, 0.86, 0.005, 2), glossBlack, 0, roofY + 0.086, -0.55, 'vehicle-sunroof', { cast: false });

    // Headliner + interior shell floor.
    addMesh(this.group, new BoxGeometry(1.34, 0.02, 1.36), headliner, 0, roofY - 0.025, -0.5, 'vehicle-headliner', { cast: false });
    addMesh(this.group, new BoxGeometry(1.62, 0.04, 1.95), darkPlastic, 0, 0.25, -0.35, 'vehicle-floor', { cast: false });
    // Rear parcel shelf.
    addMesh(this.group, new BoxGeometry(1.44, 0.035, 0.36), headliner, 0, 0.985, -1.44, 'vehicle-parcel-shelf', { cast: false });

    // Pillars.
    const pillar = (name: string, a: [number, number, number], b: [number, number, number], thickness: number) => {
      addBeam(this.group, a, b, thickness, thickness + 0.015, glossBlack, name, true);
    };
    for (const side of [-1, 1] as const) {
      pillar(`vehicle-a-pillar-${side}`, [side * 0.755, 0.955, 0.555], [side * 0.678, roofY, 0.205], 0.055);
      pillar(`vehicle-b-pillar-${side}`, [side * 0.762, 0.955, -0.33], [side * 0.696, roofY, -0.38], 0.07);
      pillar(`vehicle-c-pillar-${side}`, [side * 0.76, 0.955, -1.63], [side * 0.678, roofY, -1.19], 0.085);
      pillar(`vehicle-roof-rail-${side}`, [side * 0.682, roofY - 0.01, 0.21], [side * 0.682, roofY - 0.01, -1.2], 0.055);
      // Chrome window surround.
      addBeam(this.group, [side * 0.765, 0.985, 0.5], [side * 0.70, roofY - 0.03, 0.19], 0.014, 0.022, chrome, `vehicle-window-chrome-a-${side}`, false);
      addBeam(this.group, [side * 0.70, roofY - 0.03, 0.19], [side * 0.70, roofY - 0.03, -1.19], 0.014, 0.022, chrome, `vehicle-window-chrome-top-${side}`, false);
    }
    // Windscreen top / bottom trim.
    addBeam(this.group, [-0.69, roofY - 0.02, 0.2], [0.69, roofY - 0.02, 0.2], 0.03, 0.03, glossBlack, 'vehicle-windscreen-header', false);
    addBeam(this.group, [-0.76, 0.962, 0.56], [0.76, 0.962, 0.56], 0.03, 0.04, glossBlack, 'vehicle-cowl', false);
    // Wipers.
    addRod(this.group, [-0.5, 0.985, 0.575], [-0.06, 1.03, 0.55], 0.008, darkPlastic, 'vehicle-wiper-l', 5, false);
    addRod(this.group, [0.1, 0.985, 0.578], [0.56, 1.04, 0.55], 0.008, darkPlastic, 'vehicle-wiper-r', 5, false);

    // Glass panes.
    this.group.add(
      createPane(this.glassFrontMat, [-0.745, 0.96, 0.556], [0.745, 0.96, 0.556], [0.668, roofY - 0.01, 0.196], [-0.668, roofY - 0.01, 0.196], 'vehicle-windscreen'),
      createPane(this.glassRearMat, [-0.672, roofY - 0.01, -1.195], [0.672, roofY - 0.01, -1.195], [0.735, 0.965, -1.63], [-0.735, 0.965, -1.63], 'vehicle-rear-glass'),
    );
    for (const side of [-1, 1] as const) {
      const x = (v: number) => side * v;
      // Front door glass.
      this.group.add(createPane(
        this.glassSideMat,
        [x(0.772), 0.982, 0.52],
        [x(0.772), 0.982, -0.3],
        [x(0.712), roofY - 0.045, -0.345],
        [x(0.712), roofY - 0.045, 0.195],
        `vehicle-window-front-${side}`,
      ));
      // Rear door glass.
      this.group.add(createPane(
        this.glassSideMat,
        [x(0.772), 0.982, -0.37],
        [x(0.772), 0.982, -1.6],
        [x(0.712), roofY - 0.045, -1.17],
        [x(0.712), roofY - 0.045, -0.42],
        `vehicle-window-rear-${side}`,
      ));
    }
    // Windscreen and rear glass have no shadows (keeps interior readable by day).
    for (const child of this.group.children) {
      if (child.name.startsWith('vehicle-window') || child.name.includes('glass') || child.name === 'vehicle-windscreen') {
        child.castShadow = false;
        child.receiveShadow = false;
        child.renderOrder = 2;
      }
    }

    // ------------------------------------------------------------------
    // Interior
    // ------------------------------------------------------------------
    // Dashboard: main pad, lower knee panel, brushed trim strip.
    addMesh(this.group, roundedBoxGeometry(1.44, 0.2, 0.4, 0.05, 3), leatherSoft, 0, 0.845, 0.49, 'vehicle-dashboard', { cast: false });
    addMesh(this.group, roundedBoxGeometry(1.44, 0.1, 0.18, 0.03, 2), darkPlastic, 0, 0.72, 0.6, 'vehicle-dash-lower', { cast: false });
    addMesh(this.group, roundedBoxGeometry(1.41, 0.022, 0.03, 0.008, 1), chrome, 0, 0.8, 0.305, 'vehicle-dash-trim', { cast: false });
    // Ambient light strip across the dash.
    addMesh(this.group, new BoxGeometry(1.36, 0.008, 0.012), this.interiorLightMat, 0, 0.905, 0.292, 'vehicle-ambient-strip', { cast: false });
    // Air vents (outer and centre).
    for (const x of [-0.6, -0.1, 0.1, 0.6]) {
      addMesh(this.group, new BoxGeometry(Math.abs(x) > 0.4 ? 0.11 : 0.12, 0.045, 0.02), glossBlack, x, 0.865, 0.288, `vehicle-vent-${x}`, { cast: false });
    }

    // Digital instrument cluster in front of the driver (+X side).
    const driverX = 0.36;
    addMesh(this.group, roundedBoxGeometry(0.4, 0.19, 0.02, 0.01, 2), glossBlack, driverX, 0.962, 0.278, 'vehicle-cluster-hood', { rx: 0.5, cast: false });
    addMesh(this.group, new PlaneGeometry(0.32, 0.125), this.clusterMat, driverX, 0.968, 0.2675, 'vehicle-cluster-screen', { rx: 0.5, ry: Math.PI, cast: false, receive: false });
    // Centre touchscreen.
    addMesh(this.group, roundedBoxGeometry(0.44, 0.27, 0.02, 0.01, 2), glossBlack, 0, 0.94, 0.262, 'vehicle-screen-bezel', { rx: 0.5, cast: false });
    addMesh(this.group, new PlaneGeometry(0.4, 0.2), this.screenMat, 0, 0.9505, 0.2525, 'vehicle-screen', { rx: 0.5, ry: Math.PI, cast: false, receive: false });

    // Steering wheel: outer group carries tilt + column, inner group spins.
    const steeringTilt = new Group();
    steeringTilt.name = 'vehicle-steering-column';
    steeringTilt.position.set(driverX, 0.9, 0.2);
    steeringTilt.rotation.x = 0.42;
    this.steerSpin = new Group();
    this.steerSpin.name = 'vehicle-steering-wheel';
    steeringTilt.add(this.steerSpin);
    const rimGeo = new TorusGeometry(0.172, 0.023, 10, 30);
    addMesh(this.steerSpin, rimGeo, leather, 0, 0, 0, 'vehicle-steering-rim', { cast: false });
    addMesh(this.steerSpin, roundedBoxGeometry(0.27, 0.035, 0.022, 0.012, 2), leatherSoft, 0, -0.012, 0, 'vehicle-steering-spoke-bar', { cast: false });
    addMesh(this.steerSpin, roundedBoxGeometry(0.042, 0.16, 0.022, 0.012, 2), leatherSoft, 0, -0.08, 0, 'vehicle-steering-spoke-low', { cast: false });
    addMesh(this.steerSpin, new CylinderGeometry(0.062, 0.068, 0.045, 18), darkPlastic, 0, 0, 0.008, 'vehicle-steering-hub', { rx: Math.PI / 2, cast: false });
    addMesh(this.steerSpin, roundedBoxGeometry(0.11, 0.05, 0.012, 0.01, 2), chrome, 0, 0.0, -0.02, 'vehicle-steering-emblem', { cast: false });
    addRod(steeringTilt, [0, 0, 0.02], [0, 0, 0.3], 0.032, darkPlastic, 'vehicle-steering-column-shaft', 10, false);
    // Column stalks.
    addRod(steeringTilt, [-0.06, 0.02, 0.1], [-0.2, 0.06, 0.12], 0.012, darkPlastic, 'vehicle-stalk-l', 6, false);
    addRod(steeringTilt, [0.06, 0.02, 0.1], [0.2, 0.06, 0.12], 0.012, darkPlastic, 'vehicle-stalk-r', 6, false);
    this.group.add(steeringTilt);

    // Pedals.
    for (const x of [driverX - 0.07, driverX + 0.07]) {
      addMesh(this.group, roundedBoxGeometry(0.06, 0.09, 0.02, 0.008, 1), chrome, x, 0.36, 0.64, `vehicle-pedal-${x}`, { rx: 0.5, cast: false });
    }

    // Centre console, armrest, gear selector, cup holders.
    addMesh(this.group, roundedBoxGeometry(0.24, 0.34, 1.1, 0.05, 3), darkPlastic, 0, 0.5, -0.12, 'vehicle-console', { cast: false });
    addMesh(this.group, roundedBoxGeometry(0.2, 0.03, 0.95, 0.012, 2), glossBlack, 0, 0.68, -0.12, 'vehicle-console-top', { cast: false });
    addMesh(this.group, roundedBoxGeometry(0.22, 0.08, 0.42, 0.03, 2), leatherSoft, 0, 0.75, -0.38, 'vehicle-armrest', { cast: false });
    addMesh(this.group, roundedBoxGeometry(0.07, 0.06, 0.1, 0.025, 2), chrome, 0, 0.735, 0.08, 'vehicle-gear-selector', { rz: 0.1, cast: false });
    addMesh(this.group, roundedBoxGeometry(0.1, 0.01, 0.24, 0.004, 1), leather, 0, 0.7, 0.08, 'vehicle-gear-boot', { cast: false });
    for (const z of [0.22, 0.32]) {
      addMesh(this.group, new CylinderGeometry(0.04, 0.035, 0.03, 14), glossBlack, 0, 0.7, z + 0.02, `vehicle-cupholder-${z}`, { cast: false });
    }

    // Seats: front pair (driver + passenger) and rear bench, with stitching.
    const buildSeat = (x: number, z: number, prefix: string) => {
      // Base cushion with raised side bolsters.
      addMesh(this.group, roundedBoxGeometry(0.48, 0.14, 0.52, 0.05, 3), leather, x, 0.46, z, `${prefix}-base`, { cast: false });
      addMesh(this.group, roundedBoxGeometry(0.1, 0.16, 0.5, 0.045, 2), leatherSoft, x - 0.215, 0.5, z, `${prefix}-bolster-l`, { cast: false });
      addMesh(this.group, roundedBoxGeometry(0.1, 0.16, 0.5, 0.045, 2), leatherSoft, x + 0.215, 0.5, z, `${prefix}-bolster-r`, { cast: false });
      // Backrest, tilted back.
      const back = new Group();
      back.name = `${prefix}-back`;
      back.position.set(x, 0.5, z - 0.24);
      back.rotation.x = -0.2;
      addMesh(back, roundedBoxGeometry(0.48, 0.64, 0.13, 0.05, 3), leather, 0, 0.32, 0, `${prefix}-backrest`, { cast: false });
      addMesh(back, roundedBoxGeometry(0.09, 0.56, 0.16, 0.04, 2), leatherSoft, -0.22, 0.32, 0.03, `${prefix}-back-bolster-l`, { cast: false });
      addMesh(back, roundedBoxGeometry(0.09, 0.56, 0.16, 0.04, 2), leatherSoft, 0.22, 0.32, 0.03, `${prefix}-back-bolster-r`, { cast: false });
      // Yellow contrast stitching: centre flutes + perimeter piping.
      for (const sx of [-0.11, 0, 0.11]) {
        addMesh(back, new BoxGeometry(0.008, 0.52, 0.008), stitch, sx, 0.32, 0.066, `${prefix}-stitch-v-${sx}`, { cast: false });
      }
      for (const sy of [0.06, 0.58]) {
        addMesh(back, new BoxGeometry(0.36, 0.008, 0.008), stitch, 0, sy, 0.066, `${prefix}-stitch-h-${sy}`, { cast: false });
      }
      for (const sx of [-0.17, 0.17]) {
        addMesh(back, new BoxGeometry(0.008, 0.56, 0.008), stitch, sx, 0.32, 0.07, `${prefix}-piping-${sx}`, { cast: false });
      }
      // Headrest on two chrome posts.
      addMesh(back, roundedBoxGeometry(0.27, 0.19, 0.11, 0.045, 3), leather, 0, 0.74, 0.0, `${prefix}-headrest`, { cast: false });
      addRod(back, [-0.08, 0.62, -0.02], [-0.08, 0.68, -0.02], 0.008, chrome, `${prefix}-post-l`, 6, false);
      addRod(back, [0.08, 0.62, -0.02], [0.08, 0.68, -0.02], 0.008, chrome, `${prefix}-post-r`, 6, false);
      this.group.add(back);
    };
    buildSeat(driverX, -0.14, 'vehicle-seat-driver');
    buildSeat(-driverX, -0.14, 'vehicle-seat-passenger');

    // Rear bench.
    addMesh(this.group, roundedBoxGeometry(1.3, 0.15, 0.52, 0.055, 3), leather, 0, 0.46, -0.95, 'vehicle-rear-bench', { cast: false });
    const rearBack = new Group();
    rearBack.name = 'vehicle-rear-back';
    rearBack.position.set(0, 0.5, -1.24);
    rearBack.rotation.x = -0.24;
    addMesh(rearBack, roundedBoxGeometry(1.3, 0.62, 0.13, 0.05, 3), leather, 0, 0.3, 0, 'vehicle-rear-backrest', { cast: false });
    for (const sx of [-0.42, -0.14, 0.14, 0.42]) {
      addMesh(rearBack, new BoxGeometry(0.008, 0.5, 0.008), stitch, sx, 0.3, 0.066, `vehicle-rear-stitch-${sx}`, { cast: false });
    }
    for (const sx of [-0.42, 0.42]) {
      addMesh(rearBack, roundedBoxGeometry(0.27, 0.18, 0.11, 0.045, 3), leather, sx, 0.7, 0, `vehicle-rear-headrest-${sx}`, { cast: false });
    }
    this.group.add(rearBack);

    // Door cards with armrests + speaker grilles (both sides).
    for (const side of [-1, 1] as const) {
      addMesh(this.group, roundedBoxGeometry(0.05, 0.42, 1.2, 0.02, 2), leatherSoft, side * 0.728, 0.74, -0.45, `vehicle-door-card-${side}`, { cast: false });
      addMesh(this.group, roundedBoxGeometry(0.06, 0.05, 0.62, 0.02, 2), leather, side * 0.7, 0.82, -0.42, `vehicle-door-armrest-${side}`, { cast: false });
      addBeam(this.group, [side * 0.752, 0.9, 0.08], [side * 0.752, 0.9, -1.02], 0.014, 0.022, chrome, `vehicle-door-trim-${side}`, false);
      addMesh(this.group, new CylinderGeometry(0.085, 0.085, 0.014, 18), glossBlack, side * 0.748, 0.46, 0.22, `vehicle-door-speaker-${side}`, { rz: Math.PI / 2, cast: false });
      // Interior door handle + switch panel.
      addMesh(this.group, roundedBoxGeometry(0.03, 0.035, 0.13, 0.012, 2), chrome, side * 0.73, 0.86, -0.1, `vehicle-door-handle-in-${side}`, { cast: false });
      addMesh(this.group, roundedBoxGeometry(0.035, 0.02, 0.2, 0.008, 1), glossBlack, side * 0.71, 0.855, -0.42, `vehicle-door-switches-${side}`, { cast: false });
    }

    // Rear-view mirror, sun visors, dome light.
    addMesh(this.group, roundedBoxGeometry(0.24, 0.075, 0.035, 0.015, 2), glossBlack, 0, 1.3, 0.24, 'vehicle-rearview-mirror', { cast: false });
    addMesh(this.group, new PlaneGeometry(0.21, 0.055), mirrorGlass, 0, 1.3, 0.222, 'vehicle-rearview-glass', { ry: Math.PI, cast: false });
    addRod(this.group, [0, 1.3, 0.255], [0, roofY - 0.03, 0.24], 0.012, darkPlastic, 'vehicle-mirror-stem', 6, false);
    for (const x of [-0.38, 0.38]) {
      addMesh(this.group, roundedBoxGeometry(0.34, 0.018, 0.17, 0.012, 2), headliner, x, roofY - 0.05, 0.13, `vehicle-sun-visor-${x}`, { cast: false });
    }
    addMesh(this.group, new BoxGeometry(0.16, 0.012, 0.07), this.interiorLightMat, 0, roofY - 0.04, -0.3, 'vehicle-dome-light', { cast: false });

    // ------------------------------------------------------------------
    // Exterior details
    // ------------------------------------------------------------------
    // Front grille: chrome frame, slats, emblem.
    const grilleZ = halfL - 0.005;
    const headZ = halfL - 0.045;
    addMesh(this.group, roundedBoxGeometry(0.82, 0.22, 0.05, 0.022, 2), glossBlack, 0, 0.585, grilleZ, 'vehicle-grille', { cast: false });
    addBeam(this.group, [-0.44, 0.705, grilleZ + 0.02], [0.44, 0.705, grilleZ + 0.02], 0.022, 0.03, chrome, 'vehicle-grille-top', false);
    addBeam(this.group, [-0.44, 0.465, grilleZ + 0.02], [0.44, 0.465, grilleZ + 0.02], 0.022, 0.03, chrome, 'vehicle-grille-bottom', false);
    for (const x of [-0.42, 0.42]) {
      addBeam(this.group, [x, 0.47, grilleZ + 0.02], [x, 0.72, grilleZ + 0.02], 0.022, 0.03, chrome, `vehicle-grille-side-${x}`, false);
    }
    for (let i = 0; i < 5; i += 1) {
      addMesh(this.group, new BoxGeometry(0.025, 0.21, 0.02), chrome, -0.3 + i * 0.15, 0.585, grilleZ + 0.024, `vehicle-grille-slat-${i}`, { cast: false });
    }
    const badgeTex = tex.badge();
    addMesh(
      this.group,
      new PlaneGeometry(0.15, 0.15),
      new MeshStandardMaterial({
        map: badgeTex ?? undefined,
        color: badgeTex ? 0xffffff : 0xd7dce2,
        metalness: 0.9,
        roughness: 0.25,
        transparent: !!badgeTex,
      }),
      0,
      0.59,
      grilleZ + 0.04,
      'vehicle-badge',
      { cast: false, receive: false },
    );

    // Lower intake + front splitter.
    addMesh(this.group, roundedBoxGeometry(1.28, 0.11, 0.05, 0.02, 2), glossBlack, 0, 0.335, halfL + 0.005, 'vehicle-intake', { cast: false });
    addMesh(this.group, roundedBoxGeometry(1.58, 0.03, 0.14, 0.012, 2), glossBlack, 0, 0.245, halfL - 0.02, 'vehicle-splitter', { cast: false });
    addBeam(this.group, [-0.62, 0.335, halfL + 0.006], [-0.2, 0.335, halfL + 0.006], 0.012, 0.02, chrome, 'vehicle-intake-chrome-l', false);
    addBeam(this.group, [0.2, 0.335, halfL + 0.006], [0.62, 0.335, halfL + 0.006], 0.012, 0.02, chrome, 'vehicle-intake-chrome-r', false);

    // Headlights with LED signatures.
    for (const side of [-1, 1] as const) {
      const x = side * 0.61;
      addMesh(this.group, roundedBoxGeometry(0.42, 0.12, 0.08, 0.04, 2), glossBlack, x, 0.735, headZ, `vehicle-headlight-housing-${side}`, { ry: side * -0.12, cast: false });
      addMesh(this.group, roundedBoxGeometry(0.36, 0.028, 0.02, 0.01, 1), this.drlMat, x + side * 0.01, 0.772, headZ + 0.04, `vehicle-drl-${side}`, { ry: side * -0.12, cast: false });
      addMesh(this.group, roundedBoxGeometry(0.3, 0.05, 0.022, 0.014, 1), this.headlightMat, x + side * 0.02, 0.728, headZ + 0.036, `vehicle-headlight-led-${side}`, { ry: side * -0.12, cast: false });
      for (const px of [-0.07, 0.07]) {
        addMesh(this.group, new SphereGeometry(0.03, 10, 8), this.headlightMat, x + side * 0.02 + px, 0.738, headZ + 0.042, `vehicle-projector-${side}-${px}`, { sz: 0.6, cast: false });
      }
      // Fog light.
      addMesh(this.group, roundedBoxGeometry(0.16, 0.035, 0.03, 0.012, 1), this.drlMat, side * 0.68, 0.36, halfL + 0.008, `vehicle-fog-${side}`, { cast: false });
    }

    // Rear light bar + clusters + reverse + diffuser + exhausts.
    const rearZ = -halfL;
    addMesh(this.group, roundedBoxGeometry(1.5, 0.045, 0.04, 0.018, 2), this.tailMat, 0, 0.82, rearZ + 0.008, 'vehicle-tail-bar', { cast: false });
    for (const side of [-1, 1] as const) {
      addMesh(this.group, roundedBoxGeometry(0.4, 0.1, 0.055, 0.03, 2), glossBlack, side * 0.6, 0.8, rearZ - 0.005, `vehicle-taillight-housing-${side}`, { cast: false });
      addMesh(this.group, roundedBoxGeometry(0.34, 0.04, 0.02, 0.012, 1), this.brakeMat, side * 0.6, 0.82, rearZ - 0.038, `vehicle-brake-light-${side}`, { cast: false });
      addMesh(this.group, roundedBoxGeometry(0.16, 0.03, 0.02, 0.01, 1), this.reverseMat, side * 0.62, 0.778, rearZ - 0.04, `vehicle-reverse-light-${side}`, { cast: false });
    }
    addMesh(this.group, roundedBoxGeometry(1.42, 0.15, 0.06, 0.025, 2), glossBlack, 0, 0.335, rearZ - 0.005, 'vehicle-diffuser', { cast: false });
    addBeam(this.group, [-0.66, 0.41, rearZ - 0.012], [0.66, 0.41, rearZ - 0.012], 0.02, 0.022, chrome, 'vehicle-diffuser-chrome', false);
    for (const x of [-0.46, 0.46]) {
      addMesh(this.group, new CylinderGeometry(0.048, 0.052, 0.1, 16), chrome, x, 0.29, rearZ - 0.01, `vehicle-exhaust-${x}`, { rx: Math.PI / 2, cast: false });
      addMesh(this.group, new CylinderGeometry(0.036, 0.036, 0.02, 14), glossBlack, x, 0.29, rearZ - 0.058, `vehicle-exhaust-bore-${x}`, { rx: Math.PI / 2, cast: false });
    }
    // Rear reflectors.
    for (const side of [-1, 1] as const) {
      addMesh(this.group, roundedBoxGeometry(0.16, 0.035, 0.02, 0.01, 1), this.tailMat, side * 0.68, 0.42, rearZ - 0.022, `vehicle-reflector-${side}`, { cast: false });
    }

    // Number plates (front + rear).
    const plateFront = new MeshStandardMaterial({
      map: tex.licensePlate('LD-52-09') ?? undefined,
      color: 0xe6e9e6,
      roughness: 0.45,
      metalness: 0.05,
    });
    addMesh(this.group, roundedBoxGeometry(0.48, 0.12, 0.025, 0.01, 1), glossBlack, 0, 0.41, halfL + 0.012, 'vehicle-plate-front-backing', { cast: false });
    addMesh(this.group, new PlaneGeometry(0.46, 0.115), plateFront, 0, 0.41, halfL + 0.027, 'vehicle-plate-front', { cast: false, receive: false });
    addMesh(this.group, roundedBoxGeometry(0.48, 0.12, 0.025, 0.01, 1), glossBlack, 0, 0.585, rearZ - 0.012, 'vehicle-plate-rear-backing', { cast: false });
    addMesh(this.group, new PlaneGeometry(0.46, 0.115), plateFront, 0, 0.585, rearZ - 0.027, 'vehicle-plate-rear', { ry: Math.PI, cast: false, receive: false });

    // Side mirrors.
    for (const side of [-1, 1] as const) {
      addBeam(this.group, [side * 0.79, 0.97, 0.5], [side * 0.94, 1.0, 0.46], 0.035, 0.035, glossBlack, `vehicle-mirror-stalk-${side}`, false);
      addMesh(this.group, roundedBoxGeometry(0.18, 0.1, 0.1, 0.04, 3), paint, side * 1.0, 1.02, 0.44, `vehicle-mirror-housing-${side}`, { ry: side * 0.12, cast: false });
      addMesh(this.group, new PlaneGeometry(0.15, 0.075), mirrorGlass, side * 1.0, 1.02, 0.384, `vehicle-mirror-face-${side}`, { ry: Math.PI + side * 0.12, cast: false });
      // Side indicator strip.
      addMesh(this.group, new BoxGeometry(0.02, 0.014, 0.08), this.drlMat, side * 1.088, 1.02, 0.44, `vehicle-mirror-indicator-${side}`, { cast: false });
    }

    // Wheel arches + dark wheel wells.
    const frontZ = config.wheelBase / 2;
    const rearZAxle = -config.wheelBase / 2;
    const archGeo = new TorusGeometry(r + 0.068, 0.032, 8, 22, Math.PI);
    const wellGeo = new CircleGeometry(r + 0.06, 22);
    for (const axleZ of [frontZ, rearZAxle]) {
      for (const side of [-1, 1] as const) {
        addMesh(this.group, archGeo, paintDark, side * (halfW - 0.004), r + 0.012, axleZ, `vehicle-arch-${side}-${axleZ}`, { ry: Math.PI / 2, cast: false });
        addMesh(this.group, wellGeo, glossBlack, side * (halfW - 0.02), r + 0.012, axleZ, `vehicle-well-${side}-${axleZ}`, { ry: side * Math.PI / 2, cast: false, receive: false });
      }
    }

    // ------------------------------------------------------------------
    // Wheels
    // ------------------------------------------------------------------
    const wheelX = halfW - 0.095;
    const tireGeo = new CylinderGeometry(r, r, 0.235, 30, 1, false);
    const rimRingGeo = new TorusGeometry(r * 0.66, 0.022, 8, 26);
    const rimLipGeo = new CylinderGeometry(r * 0.7, r * 0.7, 0.236, 26, 1, true);
    const hubGeo = new CylinderGeometry(0.062, 0.062, 0.252, 16);
    const spokeGeo = roundedBoxGeometry(0.028, r * 0.64, 0.024, 0.01, 1);
    const diskGeo = new CylinderGeometry(r * 0.52, r * 0.52, 0.03, 22);
    const caliperGeo = roundedBoxGeometry(0.05, 0.11, 0.07, 0.02, 1);

    const buildWheel = (side: -1 | 1): Group => {
      const spinner = new Group();
      spinner.name = 'vehicle-wheel-spinner';
      // Tyre (cylinder axis rotated onto X).
      addMesh(spinner, tireGeo, rubber, 0, 0, 0, 'vehicle-tyre', { rz: Math.PI / 2 });
      // Rim barrel + lip.
      addMesh(spinner, rimLipGeo, glossBlack, 0, 0, 0, 'vehicle-rim-barrel', { rz: Math.PI / 2, cast: false });
      addMesh(spinner, rimRingGeo, alloy, side * 0.108, 0, 0, 'vehicle-rim-ring', { ry: Math.PI / 2, cast: false });
      // Brake disc + caliper tucked behind the spokes.
      addMesh(spinner, diskGeo, brakeMetal, side * 0.045, 0, 0, 'vehicle-brake-disc', { rz: Math.PI / 2, cast: false });
      addMesh(spinner, caliperGeo, caliperMat, side * 0.062, 0.12, -0.08, 'vehicle-caliper', { rz: Math.PI / 2, cast: false });
      // Hub and multi-spokes on the outer face.
      addMesh(spinner, hubGeo, alloy, 0, 0, 0, 'vehicle-hub', { rz: Math.PI / 2, cast: false });
      addMesh(spinner, new CylinderGeometry(0.03, 0.03, 0.012, 12), glossBlack, side * 0.13, 0, 0, 'vehicle-hub-cap', { rz: Math.PI / 2, cast: false });
      for (let i = 0; i < 10; i += 1) {
        const angle = (i / 10) * Math.PI * 2;
        const spoke = addMesh(
          spinner,
          spokeGeo,
          alloy,
          side * 0.098,
          Math.sin(angle) * r * 0.36,
          Math.cos(angle) * r * 0.36,
          `vehicle-spoke-${i}`,
          { rx: angle, cast: false },
        );
        spoke.castShadow = false;
      }
      return spinner;
    };

    const makePivot = (x: number, z: number, side: -1 | 1): { pivot: Group; spinner: Group } => {
      const pivot = new Group();
      pivot.name = 'vehicle-wheel';
      pivot.position.set(x, r, z);
      const spinner = buildWheel(side);
      pivot.add(spinner);
      this.group.add(pivot);
      return { pivot, spinner };
    };
    // Left = +X, right = -X (car faces +Z).
    const fl = makePivot(wheelX, frontZ, 1);
    const fr = makePivot(-wheelX, frontZ, -1);
    const bl = makePivot(wheelX, rearZAxle, 1);
    const br = makePivot(-wheelX, rearZAxle, -1);
    this.wheelFL = fl.pivot;
    this.wheelFR = fr.pivot;
    this.spinFL = fl.spinner;
    this.spinFR = fr.spinner;
    this.spinBL = bl.spinner;
    this.spinBR = br.spinner;

    // ------------------------------------------------------------------
    // Stage 5.7 category add-ons (lightweight, keeps sedan base compatible).
    // ------------------------------------------------------------------
    const category = config.category ?? 'sedan';
    if (category === 'taxi') {
      // Roof taxi sign (Luanda common light-blue taxi cue)
      addMesh(this.group, roundedBoxGeometry(0.55, 0.12, 0.18, 0.02, 3), darkPlastic, 0, 1.58, -0.15, 'vehicle-addon-taxi-base', { cast: true, receive: true });
      addMesh(this.group, new BoxGeometry(0.5, 0.1, 0.14), new MeshStandardMaterial({ color: 0xf4f4ee, emissive: 0x9fd6ff, emissiveIntensity: 0.2, roughness: 0.45, metalness: 0.05 }), 0, 1.7, -0.15, 'vehicle-addon-taxi-sign', { cast: true, receive: true });
      addMesh(this.group, new BoxGeometry(W * 1.01, 0.02, 0.18), new MeshStandardMaterial({ color: 0xdde7f2, roughness: 0.35, metalness: 0.2 }), 0, 0.72, 0.25, 'vehicle-addon-taxi-stripe', { cast: false, receive: false });
    } else if (category === 'wawa') {
      // Minibus cues: roof rack + side stripe.
      addMesh(this.group, roundedBoxGeometry(W * 0.75, 0.08, L * 0.55, 0.015, 3), darkPlastic, 0, 1.62, -0.1, 'vehicle-addon-wawa-rack', { cast: true, receive: true });
      addMesh(this.group, new BoxGeometry(W * 1.02, 0.16, L * 0.75), new MeshStandardMaterial({ color: 0x2f6fb0, roughness: 0.5, metalness: 0.1 }), 0, 0.78, 0, 'vehicle-addon-wawa-stripe', { cast: false, receive: false });
      addMesh(this.group, new BoxGeometry(W * 1.02, 0.08, L * 0.75), new MeshStandardMaterial({ color: 0xe7d36a, roughness: 0.5, metalness: 0.1 }), 0, 0.68, 0, 'vehicle-addon-wawa-stripe2', { cast: false, receive: false });
    } else if (category === 'bus') {
      addMesh(this.group, roundedBoxGeometry(W * 0.98, 1.7, L * 0.92, 0.08, 4), new MeshStandardMaterial({ color: config.color, roughness: 0.55, metalness: 0.15 }), 0, 1.55, -0.1, 'vehicle-addon-bus-body', { cast: true, receive: true });
      addMesh(this.group, new BoxGeometry(W * 0.99, 0.24, L * 0.5), new MeshStandardMaterial({ color: 0x2e5f95, roughness: 0.45, metalness: 0.1 }), 0, 1.15, 0, 'vehicle-addon-bus-band', { cast: false, receive: false });
      addMesh(this.group, new BoxGeometry(W * 0.6, 0.18, 0.04), new MeshStandardMaterial({ color: 0xf2f0e8, emissive: 0xfff2bf, emissiveIntensity: 0.25, roughness: 0.4 }), 0, 2.15, halfL * 0.82, 'vehicle-addon-bus-dest', { cast: false, receive: false });
    } else if (category === 'truck') {
      addMesh(this.group, roundedBoxGeometry(W * 0.96, 1.35, L * 0.52, 0.05, 3), new MeshStandardMaterial({ color: 0xe7e2d8, roughness: 0.7, metalness: 0.08 }), 0, 1.45, -L * 0.12, 'vehicle-addon-truck-cargo', { cast: true, receive: true });
      addMesh(this.group, roundedBoxGeometry(W * 0.9, 0.75, L * 0.22, 0.05, 3), new MeshStandardMaterial({ color: config.color, roughness: 0.45, metalness: 0.2 }), 0, 1.05, L * 0.24, 'vehicle-addon-truck-cab', { cast: true, receive: true });
    } else if (category === 'motorcycle') {
      addMesh(this.group, roundedBoxGeometry(0.34, 0.22, 1.1, 0.04, 3), new MeshStandardMaterial({ color: config.color, roughness: 0.35, metalness: 0.35 }), 0, 0.75, 0, 'vehicle-addon-moto-body', { cast: true, receive: true });
      addMesh(this.group, new CylinderGeometry(0.05, 0.05, 0.7, 10), chrome, 0, 0.62, 0.55, 'vehicle-addon-moto-fork', { rx: 0.35, cast: true, receive: false });
    }

    // ------------------------------------------------------------------
    // Damage rig: collect exterior parts into four zone groups (front, rear,
    // left, right). Reparenting via attach() keeps every part exactly where
    // it was built, and the groups start at identity so the pristine car is
    // pixel-identical. setDamage() moves/scales the groups; resetDamage()
    // restores the original geometry.
    // ------------------------------------------------------------------
    this.damageFront.name = 'vehicle-damage-front';
    this.damageRear.name = 'vehicle-damage-rear';
    this.damageLeft.name = 'vehicle-damage-left';
    this.damageRight.name = 'vehicle-damage-right';
    const frontPrefixes = [
      'vehicle-body-front', 'vehicle-grille', 'vehicle-intake', 'vehicle-splitter', 'vehicle-headlight',
      'vehicle-drl-', 'vehicle-projector-', 'vehicle-fog-', 'vehicle-badge', 'vehicle-plate-front',
    ];
    const rearPrefixes = [
      'vehicle-body-rear', 'vehicle-tail-bar', 'vehicle-taillight-housing', 'vehicle-brake-light',
      'vehicle-reverse-light', 'vehicle-diffuser', 'vehicle-exhaust', 'vehicle-reflector', 'vehicle-plate-rear',
    ];
    const sidePrefixes = (side: 1 | -1): string[] => [
      `vehicle-body-side-${side}`, `vehicle-sill-${side}`, `vehicle-crease-${side}`, `vehicle-seam-${side}-`,
      `vehicle-belt-chrome-${side}`, `vehicle-handle-${side}-`, `vehicle-arch-${side}-`, `vehicle-well-${side}-`,
      `vehicle-mirror-stalk-${side}`, `vehicle-mirror-housing-${side}`, `vehicle-mirror-face-${side}`,
      `vehicle-mirror-indicator-${side}`,
    ];
    const leftPrefixes = [...sidePrefixes(1), 'vehicle-fuel-cap'];
    const rightPrefixes = sidePrefixes(-1);
    const matches = (name: string, prefixes: readonly string[]): boolean => prefixes.some((p) => name.startsWith(p));
    for (const child of [...this.group.children]) {
      if (matches(child.name, frontPrefixes)) this.damageFront.attach(child);
      else if (matches(child.name, rearPrefixes)) this.damageRear.attach(child);
      else if (matches(child.name, leftPrefixes)) this.damageLeft.attach(child);
      else if (matches(child.name, rightPrefixes)) this.damageRight.attach(child);
    }
    this.group.add(this.damageFront, this.damageRear, this.damageLeft, this.damageRight);

    // Simple animated front door panels (visual feedback for entry/exit).
    const doorGeo = roundedBoxGeometry(0.05, 0.72, 1.02, 0.03, 2);
    const doorWinGeo = roundedBoxGeometry(0.025, 0.30, 0.70, 0.02, 2);
    const mkDoor = (side: 1 | -1) => {
      const pivot = new Group();
      pivot.name = `vehicle-door-pivot-${side}`;
      pivot.position.set(side * (halfW - 0.03), 0.72, 0.35);
      const panel = addMesh(pivot, doorGeo, new MeshStandardMaterial({ color: config.color, metalness: 0.35, roughness: 0.32 }), 0, 0, -0.51, `vehicle-door-anim-${side}`);
      panel.castShadow = true;
      addMesh(pivot, doorWinGeo, this.glassSideMat, 0, 0.42, -0.50, `vehicle-door-anim-glass-${side}`, { cast: false });
      return pivot;
    };
    this.doorFL.add(mkDoor(1));
    this.doorFR.add(mkDoor(-1));
    this.group.add(this.doorFL, this.doorFR);

    this.setLights(0, false, false);
  }

  public setPose(x: number, y: number, z: number, yaw: number): void {
    this.group.position.set(x, y, z);
    this.group.rotation.y = yaw;
  }

  public animateWheels(speed: number, steerAngle: number, dt: number): void {
    const roll = (speed * dt) / this.wheelRadius;
    this.spinFL.rotation.x += roll;
    this.spinFR.rotation.x += roll;
    this.spinBL.rotation.x += roll;
    this.spinBR.rotation.x += roll;
    this.wheelFL.rotation.y = steerAngle;
    this.wheelFR.rotation.y = steerAngle;
    // Steering wheel turns further than the road wheels (ratio ~2.6).
    this.steerSpin.rotation.z = steerAngle * 2.6;
    // Smooth door animation.
    const dl = this.doorFL.children[0];
    const dr = this.doorFR.children[0];
    if (dl) dl.rotation.y += ((-this.doorOpenLeft * 0.85) - dl.rotation.y) * Math.min(1, dt * 8);
    if (dr) dr.rotation.y += ((this.doorOpenRight * 0.85) - dr.rotation.y) * Math.min(1, dt * 8);
  }

  public setDoorOpen(side: 'left' | 'right', open: boolean): void {
    if (side === 'left') this.doorOpenLeft = open ? 1 : 0;
    else this.doorOpenRight = open ? 1 : 0;
  }

  /**
   * Drives all emissive car lamps. `nightFactor` 0 = full day, 1 = deep night.
   * Brake and reverse lamps override the tail/DRL brightness.
   */
  public setLights(nightFactor: number, braking = false, reversing = false): void {
    this.nightFactor = Math.max(0, Math.min(1, nightFactor));
    this.braking = braking;
    this.reversing = reversing;
    const n = this.nightFactor;
    // Damaged lamp clusters dim (and go dark when the corner is crushed).
    const frontHealth = 1 - 0.88 * Math.max(this.crushFront, (this.crushLeft + this.crushRight) * 0.25);
    const rearHealth = 1 - 0.8 * this.crushRear;
    this.headlightMat.emissiveIntensity = (0.35 + n * 2.6) * frontHealth;
    this.drlMat.emissiveIntensity = (0.5 + n * 1.6 + (reversing ? 0.6 : 0)) * frontHealth;
    this.tailMat.emissiveIntensity = (0.35 + n * 1.5) * rearHealth;
    this.brakeMat.emissiveIntensity = (braking ? 2.6 : 0.4 + n * 1.2) * rearHealth;
    this.reverseMat.emissiveIntensity = (reversing ? 2.2 : 0.02) * rearHealth;
    const screen = 0.95 + n * 0.3;
    this.screenMat.emissiveIntensity = screen;
    this.clusterMat.emissiveIntensity = screen;
    this.interiorLightMat.emissiveIntensity = 0.4 + n * 1.0;
    this.cabinLight.intensity = 1.8 + n * 1.4;
  }

  public getLightState(): { nightFactor: number; braking: boolean; reversing: boolean } {
    return { nightFactor: this.nightFactor, braking: this.braking, reversing: this.reversing };
  }

  /**
   * Applies controlled deformation for the four body zones (0..1 each):
   * bumpers/clips recede toward the cabin, side panels dent inward, lamps dim,
   * windscreen/rear/side glass craze (frosted, no loose shards) and paint dulls.
   * Every change is relative to the stored original transforms, so calling
   * this again with smaller values (or resetDamage) recovers the geometry.
   */
  public setDamage(crush: { front: number; rear: number; left: number; right: number }, state: VehicleDamageState = 'pristine'): void {
    const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
    const cf = clamp01(crush.front);
    const cr = clamp01(crush.rear);
    const cl = clamp01(crush.left);
    const cRight = clamp01(crush.right);
    this.crushFront = cf;
    this.crushRear = cr;
    this.crushLeft = cl;
    this.crushRight = cRight;
    this.damageState = state;

    this.damageFront.position.set(0, -0.035 * cf, -0.2 * cf);
    this.damageFront.scale.set(1 - 0.03 * cf, 1 - 0.05 * cf, 1 - 0.14 * cf);
    this.damageFront.rotation.set(0.035 * cf, 0, 0);

    this.damageRear.position.set(0, -0.03 * cr, 0.17 * cr);
    this.damageRear.scale.set(1 - 0.03 * cr, 1 - 0.045 * cr, 1 - 0.12 * cr);
    this.damageRear.rotation.set(-0.03 * cr, 0, 0);

    this.damageLeft.position.set(-0.15 * cl, -0.02 * cl, 0);
    this.damageLeft.scale.set(1 - 0.09 * cl, 1 - 0.03 * cl, 1 - 0.02 * cl);
    this.damageLeft.rotation.set(0, 0, -0.035 * cl);

    this.damageRight.position.set(0.15 * cRight, -0.02 * cRight, 0);
    this.damageRight.scale.set(1 - 0.09 * cRight, 1 - 0.03 * cRight, 1 - 0.02 * cRight);
    this.damageRight.rotation.set(0, 0, 0.035 * cRight);

    // Glass: frosted / crazed look proportional to the zone crush.
    applyGlassCraze(this.glassFrontMat, cf);
    applyGlassCraze(this.glassRearMat, cr);
    applyGlassCraze(this.glassSideMat, Math.max(cl, cRight));

    // Paint wear: dulls and darkens slightly with overall damage.
    const overall = Math.max(cf, cr, cl, cRight);
    this.paintMat.roughness = 0.26 + 0.3 * overall;
    this.paintMat.clearcoatRoughness = 0.07 + 0.35 * overall;
    this.paintMat.color.setHex(shade(this.paintColor, 1 - 0.22 * overall));

    this.setLights(this.nightFactor, this.braking, this.reversing);
  }

  /** Restores the pristine geometry, materials and lights. */
  public resetDamage(): void {
    this.setDamage({ front: 0, rear: 0, left: 0, right: 0 }, 'pristine');
  }

  public getDamageState(): VehicleDamageState {
    return this.damageState;
  }

  public getCrush(): { front: number; rear: number; left: number; right: number } {
    return { front: this.crushFront, rear: this.crushRear, left: this.crushLeft, right: this.crushRight };
  }
}

function applyGlassCraze(mat: MeshStandardMaterial, amount: number): void {
  const t = Math.max(0, Math.min(1, amount));
  mat.opacity = 0.34 + 0.4 * t;
  mat.roughness = 0.06 + 0.58 * t;
  const r = Math.round(0x1c + (0x9a - 0x1c) * t);
  const g = Math.round(0x2c + (0xa9 - 0x2c) * t);
  const b = Math.round(0x36 + (0xb3 - 0x36) * t);
  mat.color.setRGB(r / 255, g / 255, b / 255);
}

function shade(hex: number, factor: number): number {
  const r = Math.max(0, Math.min(255, Math.round(((hex >> 16) & 255) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(((hex >> 8) & 255) * factor)));
  const b = Math.max(0, Math.min(255, Math.round((hex & 255) * factor)));
  return (r << 16) | (g << 8) | b;
}
