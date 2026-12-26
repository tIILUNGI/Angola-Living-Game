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

/** Height of the hip / upper-body pivot above the player's feet (metres). */
export const PLAYER_HIP_HEIGHT = 0.88;

/**
 * Procedural placeholder character (Stage 2).
 *
 * This class is the visual layer only: it builds the humanoid rig, applies
 * transforms and exposes the limb pivots animated by PlayerAnimation.
 *
 * Future GLB/glTF replacement: keep `object3D` as the root transform holder and
 * swap the `character` group for a loaded GLTF scene, then drive it with an
 * AnimationMixer instead of the procedural PlayerAnimation. `referenceCenter`
 * marks the logical body centre for attachments and camera/aim helpers.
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
  public readonly legL: Group;
  public readonly legR: Group;

  private readonly shadow: Mesh<CircleGeometry, MeshBasicMaterial>;
  private readonly geometries = new Set<BufferGeometry>();
  private readonly materials = new Set<Material>();
  private disposed = false;

  public constructor() {
    this.object3D = new Group();
    this.object3D.name = 'player-root';

    const skin = this.trackMaterial(
      new MeshStandardMaterial({ color: 0x7a4a2a, roughness: 0.85, metalness: 0 }),
    );
    const shirt = this.trackMaterial(
      new MeshStandardMaterial({ color: 0xb85a2b, roughness: 0.9, metalness: 0 }),
    );
    const pants = this.trackMaterial(
      new MeshStandardMaterial({ color: 0x27364f, roughness: 0.95, metalness: 0 }),
    );
    const shoes = this.trackMaterial(
      new MeshStandardMaterial({ color: 0x24170f, roughness: 0.9, metalness: 0 }),
    );
    const hair = this.trackMaterial(
      new MeshStandardMaterial({ color: 0x17110d, roughness: 0.95, metalness: 0 }),
    );
    const accent = this.trackMaterial(
      new MeshStandardMaterial({ color: 0xd9a441, roughness: 0.6, metalness: 0.2 }),
    );
    const eyeMat = this.trackMaterial(
      new MeshStandardMaterial({ color: 0x0e0906, roughness: 0.8, metalness: 0 }),
    );

    const legGeo = this.trackGeometry(new CapsuleGeometry(0.1, 0.58, 4, 10));
    const shoeGeo = this.trackGeometry(new BoxGeometry(0.19, 0.12, 0.3));
    const armGeo = this.trackGeometry(new CapsuleGeometry(0.065, 0.42, 4, 10));
    const handGeo = this.trackGeometry(new SphereGeometry(0.07, 10, 8));
    const torsoGeo = this.trackGeometry(new CapsuleGeometry(0.225, 0.34, 6, 14));
    const beltGeo = this.trackGeometry(new CylinderGeometry(0.232, 0.232, 0.06, 14));
    const buckleGeo = this.trackGeometry(new BoxGeometry(0.075, 0.055, 0.03));
    const neckGeo = this.trackGeometry(new CylinderGeometry(0.06, 0.07, 0.1, 8));
    const headGeo = this.trackGeometry(new SphereGeometry(0.165, 14, 12));
    const hairGeo = this.trackGeometry(
      new SphereGeometry(0.174, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
    );
    const eyeGeo = this.trackGeometry(new SphereGeometry(0.018, 6, 6));
    const shadowGeo = this.trackGeometry(new CircleGeometry(0.5, 20));
    const shadowMat = this.trackMaterial(
      new MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25, depthWrite: false }),
    );

    // Ground contact shadow (parented to root so it stays on the ground on jumps).
    this.shadow = new Mesh(shadowGeo, shadowMat);
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.y = 0.02;
    this.shadow.renderOrder = 1;

    this.character = new Group();
    this.character.name = 'player-character';
    this.object3D.add(this.shadow, this.character);

    // --- Legs (pivot at the hip) ---
    this.legL = new Group();
    this.legL.name = 'player-leg-left';
    this.legL.position.set(-0.13, PLAYER_HIP_HEIGHT, 0);
    const legMeshL = new Mesh(legGeo, pants);
    legMeshL.position.y = -0.4;
    const shoeL = new Mesh(shoeGeo, shoes);
    shoeL.position.set(0, -0.82, 0.055);
    this.legL.add(legMeshL, shoeL);

    this.legR = new Group();
    this.legR.name = 'player-leg-right';
    this.legR.position.set(0.13, PLAYER_HIP_HEIGHT, 0);
    const legMeshR = new Mesh(legGeo, pants);
    legMeshR.position.y = -0.4;
    const shoeR = new Mesh(shoeGeo, shoes);
    shoeR.position.set(0, -0.82, 0.055);
    this.legR.add(legMeshR, shoeR);

    // --- Upper body (pivot at the hip, children are relative to the hip) ---
    this.upperBody = new Group();
    this.upperBody.name = 'player-upper-body';
    this.upperBody.position.y = PLAYER_HIP_HEIGHT;

    const torso = new Mesh(torsoGeo, shirt);
    torso.position.y = 0.36;

    const belt = new Mesh(beltGeo, shoes);
    belt.position.y = 0.075;
    const buckle = new Mesh(buckleGeo, accent);
    buckle.position.set(0, 0.075, 0.228);

    const neck = new Mesh(neckGeo, skin);
    neck.position.y = 0.7;

    const head = new Mesh(headGeo, skin);
    head.position.y = 0.86;

    const hairMesh = new Mesh(hairGeo, hair);
    hairMesh.position.set(0, 0.875, -0.012);
    hairMesh.rotation.x = -0.22;

    const eyeL = new Mesh(eyeGeo, eyeMat);
    eyeL.position.set(-0.06, 0.875, 0.152);
    const eyeR = new Mesh(eyeGeo, eyeMat);
    eyeR.position.set(0.06, 0.875, 0.152);

    this.armL = new Group();
    this.armL.name = 'player-arm-left';
    this.armL.position.set(-0.285, 0.5, 0);
    const armMeshL = new Mesh(armGeo, shirt);
    armMeshL.position.y = -0.28;
    const handL = new Mesh(handGeo, skin);
    handL.position.y = -0.585;
    this.armL.add(armMeshL, handL);

    this.armR = new Group();
    this.armR.name = 'player-arm-right';
    this.armR.position.set(0.285, 0.5, 0);
    const armMeshR = new Mesh(armGeo, shirt);
    armMeshR.position.y = -0.28;
    const handR = new Mesh(handGeo, skin);
    handR.position.y = -0.585;
    this.armR.add(armMeshR, handR);

    this.upperBody.add(torso, belt, buckle, neck, head, hairMesh, eyeL, eyeR, this.armL, this.armR);

    this.referenceCenter = new Object3D();
    this.referenceCenter.name = 'player-reference-center';
    this.referenceCenter.position.set(0, 0.95, 0);

    this.character.add(this.legL, this.legR, this.upperBody, this.referenceCenter);
  }

  /**
   * Places the character in the world. `y` is the feet height (may be above
   * `groundY` while airborne). The root stays on the ground plane.
   */
  public setTransform(
    x: number,
    y: number,
    z: number,
    facingYaw: number,
    groundY = 0,
  ): void {
    const heightAboveGround = Math.max(0, y - groundY);
    this.object3D.position.set(x, groundY, z);
    this.object3D.rotation.y = facingYaw;
    this.character.position.y = heightAboveGround;

    const lift = Math.min(1, heightAboveGround / 2);
    this.shadow.scale.setScalar(1 - 0.35 * lift);
    this.shadow.material.opacity = 0.25 * (1 - 0.55 * lift);
  }

  public dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    this.object3D.removeFromParent();
    for (const geometry of this.geometries) {
      geometry.dispose();
    }
    for (const material of this.materials) {
      material.dispose();
    }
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
