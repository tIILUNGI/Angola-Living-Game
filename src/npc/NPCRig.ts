import {
  BoxGeometry,
  CapsuleGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
} from 'three';
import type { BufferGeometry, Material } from 'three';
import type { NPCAppearance } from './NPCTypes';

export interface NPCSharedResources {
  readonly geometries: {
    readonly torso: CapsuleGeometry;
    readonly hips: BoxGeometry;
    readonly head: SphereGeometry;
    readonly hair: SphereGeometry;
    readonly arm: BoxGeometry;
    readonly hand: BoxGeometry;
    readonly leg: BoxGeometry;
    readonly foot: BoxGeometry;
  };
  dispose(): void;
}

export function createNPCSharedResources(): NPCSharedResources {
  const geometries = {
    torso: new CapsuleGeometry(0.2, 0.42, 4, 8),
    hips: new BoxGeometry(0.32, 0.18, 0.2),
    head: new SphereGeometry(0.18, 10, 10),
    hair: new SphereGeometry(0.185, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2),
    arm: new BoxGeometry(0.11, 0.56, 0.11),
    hand: new BoxGeometry(0.09, 0.1, 0.09),
    leg: new BoxGeometry(0.13, 0.72, 0.14),
    foot: new BoxGeometry(0.12, 0.08, 0.22),
  };
  return {
    geometries,
    dispose(): void {
      for (const g of Object.values(geometries)) g.dispose();
    },
  };
}

function mat(color: number): MeshStandardMaterial {
  return new MeshStandardMaterial({ color, roughness: 0.82, metalness: 0.06 });
}

/**
 * Lightweight procedural NPC rig. Visual only.
 * Feet are at local y=0 in the character group; object3D is placed at ground level.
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

  private readonly ownedMaterials: Material[] = [];
  private heightAboveGround = 0;
  private poseOffsetY = 0;

  public constructor(shared: NPCSharedResources, appearance: NPCAppearance) {
    this.object3D = new Group();
    this.object3D.name = 'npc';
    this.character = new Group();
    this.character.name = 'npc-character';
    this.object3D.add(this.character);

    const skin = mat(appearance.skinColor);
    const shirt = mat(appearance.shirtColor);
    const pants = mat(appearance.pantsColor);
    const shoes = mat(appearance.shoesColor);
    const hair = mat(appearance.hairColor);
    this.ownedMaterials.push(skin, shirt, pants, shoes, hair);

    const geo = shared.geometries;
    const add = (g: Group, geometry: BufferGeometry, material: Material, x: number, y: number, z: number, name: string): Mesh => {
      const m = new Mesh(geometry, material);
      m.name = name;
      m.position.set(x, y, z);
      m.castShadow = true;
      m.receiveShadow = true;
      g.add(m);
      return m;
    };

    // Legs (pivot at hip)
    this.legL = new Group();
    this.legL.position.set(-0.1, 0.78, 0);
    add(this.legL, geo.leg, pants, 0, -0.36, 0, 'npc-leg-l');
    add(this.legL, geo.foot, shoes, 0, -0.74, 0.04, 'npc-foot-l');
    this.character.add(this.legL);

    this.legR = new Group();
    this.legR.position.set(0.1, 0.78, 0);
    add(this.legR, geo.leg, pants, 0, -0.36, 0, 'npc-leg-r');
    add(this.legR, geo.foot, shoes, 0, -0.74, 0.04, 'npc-foot-r');
    this.character.add(this.legR);

    this.hips = new Group();
    this.hips.position.set(0, 0.82, 0);
    add(this.hips, geo.hips, pants, 0, 0, 0, 'npc-hips');
    this.character.add(this.hips);

    this.torso = new Group();
    this.torso.position.set(0, 1.12, 0);
    add(this.torso, geo.torso, shirt, 0, 0, 0, 'npc-torso');
    this.character.add(this.torso);

    this.armL = new Group();
    this.armL.position.set(-0.28, 1.34, 0);
    add(this.armL, geo.arm, shirt, 0, -0.26, 0, 'npc-arm-l');
    add(this.armL, geo.hand, skin, 0, -0.58, 0, 'npc-hand-l');
    this.character.add(this.armL);

    this.armR = new Group();
    this.armR.position.set(0.28, 1.34, 0);
    add(this.armR, geo.arm, shirt, 0, -0.26, 0, 'npc-arm-r');
    add(this.armR, geo.hand, skin, 0, -0.58, 0, 'npc-hand-r');
    this.character.add(this.armR);

    this.head = new Group();
    this.head.position.set(0, 1.55, 0);
    add(this.head, geo.head, skin, 0, 0, 0, 'npc-head');
    add(this.head, geo.hair, hair, 0, 0.04, -0.01, 'npc-hair');
    this.character.add(this.head);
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
    // Geometries are shared (disposed by manager). Only materials owned here.
    for (const material of this.ownedMaterials) material.dispose();
    this.object3D.removeFromParent();
  }
}
