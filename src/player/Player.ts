import {
  BoxGeometry,
  CapsuleGeometry,
  CircleGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  SphereGeometry,
} from 'three';
import type { BufferGeometry, Material } from 'three';
import { DEFAULT_APPEARANCE, type PlayerAppearance } from './appearance/PlayerAppearance';

/** Height of the hip / upper-body pivot above the player's feet (metres). */
export const PLAYER_HIP_HEIGHT = 0.92;

/**
 * Procedural placeholder character (Stage 3.2 visual evolution).
 *
 * Visual layer only: builds the humanoid rig, applies transforms and exposes
 * limb pivots animated by PlayerAnimation.
 */
export class Player {
  /** Root transform at ground level (feet). Add this to the scene. */
  public readonly object3D: Group;
  /** Body group; its Y offset lifts the body during jumps. */
  public readonly character: Group;
  /** Logical body centre (mid-torso), reserved for future attachments. */
  public readonly referenceCenter: Object3D;

  // Animation pivots
  public readonly upperBody: Group;
  public readonly armL: Group;
  public readonly armR: Group;
  public readonly forearmL: Group;
  public readonly forearmR: Group;
  public readonly legL: Group;
  public readonly legR: Group;
  public readonly shinL: Group;
  public readonly shinR: Group;
  public readonly footL: Group;
  public readonly footR: Group;

  private readonly shadow: Mesh<CircleGeometry, MeshBasicMaterial>;
  private readonly geometries = new Set<BufferGeometry>();
  private readonly materials = new Set<Material>();
  private readonly shirtMats: MeshStandardMaterial[] = [];
  private readonly pantsMats: MeshStandardMaterial[] = [];
  private shoesMats: MeshStandardMaterial[] = [];
  private appearance: PlayerAppearance = DEFAULT_APPEARANCE;
  private heightAboveGround = 0;
  /** Vertical offset applied to the whole body by a pose (e.g. seated on a bench). */
  private poseOffsetY = 0;
  private disposed = false;

  public constructor() {
    this.object3D = new Group();
    this.object3D.name = 'player-root';

    const skin = this.trackMaterial(new MeshStandardMaterial({ color: 0x7a4a2a, roughness: 0.82, metalness: 0.02 }));
    const shirt = this.trackMaterial(new MeshStandardMaterial({ color: 0x2f7a4f, roughness: 0.9, metalness: 0.01 }));
    const shirtDark = this.trackMaterial(new MeshStandardMaterial({ color: 0x26633f, roughness: 0.92, metalness: 0.01 }));
    const pants = this.trackMaterial(new MeshStandardMaterial({ color: 0x3f5577, roughness: 0.95, metalness: 0.01 }));
    const shoes = this.trackMaterial(new MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.88, metalness: 0.03 }));
    this.shirtMats.push(shirt, shirtDark);
    this.pantsMats.push(pants);
    this.shoesMats.push(shoes);
    const sole = this.trackMaterial(new MeshStandardMaterial({ color: 0xd8d2c8, roughness: 0.95, metalness: 0.0 }));
    const hair = this.trackMaterial(new MeshStandardMaterial({ color: 0x14100d, roughness: 0.96, metalness: 0.0 }));
    const accent = this.trackMaterial(new MeshStandardMaterial({ color: 0xd9a441, roughness: 0.55, metalness: 0.18 }));
    const eyeWhite = this.trackMaterial(new MeshStandardMaterial({ color: 0xe8dccf, roughness: 0.7, metalness: 0.0 }));
    const eyeMat = this.trackMaterial(new MeshStandardMaterial({ color: 0x0f0b08, roughness: 0.8, metalness: 0.0 }));
    const brow = this.trackMaterial(new MeshStandardMaterial({ color: 0x1a1410, roughness: 0.95, metalness: 0.0 }));

    const upperLegGeo = this.trackGeometry(new CapsuleGeometry(0.095, 0.28, 4, 10));
    const lowerLegGeo = this.trackGeometry(new CapsuleGeometry(0.078, 0.26, 4, 10));
    const footGeo = this.trackGeometry(new BoxGeometry(0.16, 0.09, 0.28));
    const soleGeo = this.trackGeometry(new BoxGeometry(0.165, 0.03, 0.29));
    const upperArmGeo = this.trackGeometry(new CapsuleGeometry(0.058, 0.24, 4, 10));
    const lowerArmGeo = this.trackGeometry(new CapsuleGeometry(0.05, 0.22, 4, 10));
    const handGeo = this.trackGeometry(new BoxGeometry(0.075, 0.1, 0.055));
    const torsoGeo = this.trackGeometry(new BoxGeometry(0.36, 0.42, 0.2));
    const chestGeo = this.trackGeometry(new BoxGeometry(0.34, 0.16, 0.22));
    const hipGeo = this.trackGeometry(new BoxGeometry(0.34, 0.14, 0.2));
    const shoulderGeo = this.trackGeometry(new CapsuleGeometry(0.055, 0.18, 4, 8));
    const beltGeo = this.trackGeometry(new BoxGeometry(0.35, 0.06, 0.21));
    const buckleGeo = this.trackGeometry(new BoxGeometry(0.07, 0.05, 0.03));
    const neckGeo = this.trackGeometry(new CylinderGeometry(0.055, 0.07, 0.1, 10));
    const headGeo = this.trackGeometry(new SphereGeometry(0.155, 16, 14));
    const jawGeo = this.trackGeometry(new BoxGeometry(0.18, 0.08, 0.16));
    const hairGeo = this.trackGeometry(new SphereGeometry(0.162, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.58));
    const earGeo = this.trackGeometry(new SphereGeometry(0.028, 8, 8));
    const eyeGeo = this.trackGeometry(new SphereGeometry(0.018, 8, 8));
    const eyeWhiteGeo = this.trackGeometry(new SphereGeometry(0.024, 8, 8));
    const browGeo = this.trackGeometry(new BoxGeometry(0.06, 0.012, 0.02));
    const noseGeo = this.trackGeometry(new BoxGeometry(0.03, 0.05, 0.04));
    const shadowGeo = this.trackGeometry(new CircleGeometry(0.46, 20));
    const shadowMat = this.trackMaterial(
      new MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.24, depthWrite: false }),
    );

    // Ground contact shadow (stays on ground).
    this.shadow = new Mesh(shadowGeo, shadowMat);
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.y = 0.02;
    this.shadow.renderOrder = 1;

    this.character = new Group();
    this.character.name = 'player-character';
    this.object3D.add(this.shadow, this.character);

    // --- Legs (pivot at hip) ---
    this.legL = new Group();
    this.legL.name = 'player-leg-left';
    this.legL.position.set(-0.11, PLAYER_HIP_HEIGHT, 0);
    const upperLegL = new Mesh(upperLegGeo, pants);
    upperLegL.position.y = -0.2;
    this.shinL = new Group();
    this.shinL.name = 'player-shin-left';
    this.shinL.position.y = -0.42;
    const lowerLegL = new Mesh(lowerLegGeo, pants);
    lowerLegL.position.y = -0.2;
    this.footL = new Group();
    this.footL.name = 'player-foot-left';
    this.footL.position.y = -0.42;
    const footL = new Mesh(footGeo, shoes);
    footL.position.set(0, -0.045, 0.05);
    const soleL = new Mesh(soleGeo, sole);
    soleL.position.set(0, -0.09, 0.052);
    this.footL.add(footL, soleL);
    this.shinL.add(lowerLegL, this.footL);
    this.legL.add(upperLegL, this.shinL);

    this.legR = new Group();
    this.legR.name = 'player-leg-right';
    this.legR.position.set(0.11, PLAYER_HIP_HEIGHT, 0);
    const upperLegR = new Mesh(upperLegGeo, pants);
    upperLegR.position.y = -0.2;
    this.shinR = new Group();
    this.shinR.name = 'player-shin-right';
    this.shinR.position.y = -0.42;
    const lowerLegR = new Mesh(lowerLegGeo, pants);
    lowerLegR.position.y = -0.2;
    this.footR = new Group();
    this.footR.name = 'player-foot-right';
    this.footR.position.y = -0.42;
    const footR = new Mesh(footGeo, shoes);
    footR.position.set(0, -0.045, 0.05);
    const soleR = new Mesh(soleGeo, sole);
    soleR.position.set(0, -0.09, 0.052);
    this.footR.add(footR, soleR);
    this.shinR.add(lowerLegR, this.footR);
    this.legR.add(upperLegR, this.shinR);

    // --- Upper body (pivot at hip) ---
    this.upperBody = new Group();
    this.upperBody.name = 'player-upper-body';
    this.upperBody.position.y = PLAYER_HIP_HEIGHT;

    const hips = new Mesh(hipGeo, pants);
    hips.position.y = 0.08;
    const torso = new Mesh(torsoGeo, shirt);
    torso.position.y = 0.33;
    const chest = new Mesh(chestGeo, shirtDark);
    chest.position.y = 0.49;
    const belt = new Mesh(beltGeo, shoes);
    belt.position.y = 0.16;
    const buckle = new Mesh(buckleGeo, accent);
    buckle.position.set(0, 0.16, 0.11);

    const shoulderBar = new Mesh(shoulderGeo, shirt);
    shoulderBar.rotation.z = Math.PI / 2;
    shoulderBar.position.y = 0.54;

    const neck = new Mesh(neckGeo, skin);
    neck.position.y = 0.67;

    const head = new Mesh(headGeo, skin);
    head.position.y = 0.84;
    const jaw = new Mesh(jawGeo, skin);
    jaw.position.set(0, 0.77, 0.03);
    const hairMesh = new Mesh(hairGeo, hair);
    hairMesh.position.set(0, 0.855, -0.01);
    hairMesh.rotation.x = -0.2;
    const earL = new Mesh(earGeo, skin);
    earL.position.set(-0.155, 0.83, 0.0);
    const earR = new Mesh(earGeo, skin);
    earR.position.set(0.155, 0.83, 0.0);
    const eyeWhiteL = new Mesh(eyeWhiteGeo, eyeWhite);
    eyeWhiteL.position.set(-0.05, 0.86, 0.135);
    const eyeWhiteR = new Mesh(eyeWhiteGeo, eyeWhite);
    eyeWhiteR.position.set(0.05, 0.86, 0.135);
    const eyeL = new Mesh(eyeGeo, eyeMat);
    eyeL.position.set(-0.05, 0.855, 0.152);
    const eyeR = new Mesh(eyeGeo, eyeMat);
    eyeR.position.set(0.05, 0.855, 0.152);
    const browL = new Mesh(browGeo, brow);
    browL.position.set(-0.052, 0.895, 0.145);
    browL.rotation.z = 0.08;
    const browR = new Mesh(browGeo, brow);
    browR.position.set(0.052, 0.895, 0.145);
    browR.rotation.z = -0.08;
    const nose = new Mesh(noseGeo, skin);
    nose.position.set(0, 0.83, 0.155);

    // Arms
    this.armL = new Group();
    this.armL.name = 'player-arm-left';
    this.armL.position.set(-0.24, 0.52, 0);
    const upperArmL = new Mesh(upperArmGeo, shirt);
    upperArmL.position.y = -0.16;
    this.forearmL = new Group();
    this.forearmL.name = 'player-forearm-left';
    this.forearmL.position.y = -0.32;
    const lowerArmL = new Mesh(lowerArmGeo, skin);
    lowerArmL.position.y = -0.15;
    const handL = new Mesh(handGeo, skin);
    handL.position.y = -0.33;
    this.forearmL.add(lowerArmL, handL);
    this.armL.add(upperArmL, this.forearmL);

    this.armR = new Group();
    this.armR.name = 'player-arm-right';
    this.armR.position.set(0.24, 0.52, 0);
    const upperArmR = new Mesh(upperArmGeo, shirt);
    upperArmR.position.y = -0.16;
    this.forearmR = new Group();
    this.forearmR.name = 'player-forearm-right';
    this.forearmR.position.y = -0.32;
    const lowerArmR = new Mesh(lowerArmGeo, skin);
    lowerArmR.position.y = -0.15;
    const handR = new Mesh(handGeo, skin);
    handR.position.y = -0.33;
    this.forearmR.add(lowerArmR, handR);
    this.armR.add(upperArmR, this.forearmR);

    this.upperBody.add(
      hips, torso, chest, belt, buckle, shoulderBar, neck, head, jaw, hairMesh,
      earL, earR, eyeWhiteL, eyeWhiteR, eyeL, eyeR, browL, browR, nose,
      this.armL, this.armR,
    );

    this.referenceCenter = new Object3D();
    this.referenceCenter.name = 'player-reference-center';
    this.referenceCenter.position.set(0, 0.95, 0);

    this.character.add(this.legL, this.legR, this.upperBody, this.referenceCenter);
  }

  /**
   * Sets a pose-driven vertical offset for the whole character (legs + torso).
   * Kept separate from `setTransform` so the animation and the gameplay
   * transform can run in any order without overwriting each other.
   */
  public setPoseOffsetY(offsetY: number): void {
    this.poseOffsetY = Number.isFinite(offsetY) ? offsetY : 0;
    this.character.position.y = this.heightAboveGround + this.poseOffsetY;
  }

  public getPoseOffsetY(): number {
    return this.poseOffsetY;
  }

  public setTransform(x: number, y: number, z: number, facingYaw: number, groundY = 0): void {
    const heightAboveGround = Math.max(0, y - groundY);
    this.heightAboveGround = heightAboveGround;
    this.object3D.position.set(x, groundY, z);
    this.object3D.rotation.y = facingYaw;
    this.character.position.y = heightAboveGround + this.poseOffsetY;

    const lift = Math.min(1, heightAboveGround / 2);
    this.shadow.scale.setScalar(1 - 0.35 * lift);
    this.shadow.material.opacity = 0.24 * (1 - 0.55 * lift);
  }

  public applyAppearance(appearance: PlayerAppearance): void {
    this.appearance = { ...appearance };
    for (const m of this.shirtMats) m.color.setHex(appearance.shirtColor);
    for (const m of this.pantsMats) m.color.setHex(appearance.pantsColor);
    for (const m of this.shoesMats) m.color.setHex(appearance.shoesColor);
  }

  public getAppearance(): PlayerAppearance {
    return this.appearance;
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.object3D.removeFromParent();
    for (const geometry of this.geometries) geometry.dispose();
    for (const material of this.materials) material.dispose();
    this.geometries.clear();
    this.materials.clear();
  }

  private trackGeometry<T extends BufferGeometry>(geometry: T): T {
    this.geometries.add(geometry);
    return geometry;
  }

  private trackMaterial<T extends Material>(material: T): T {
    this.materials.add(material);
    return material;
  }
}
