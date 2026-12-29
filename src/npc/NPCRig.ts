import {
  BoxGeometry,
  CapsuleGeometry,
  CylinderGeometry,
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
    readonly neck: CylinderGeometry;
    readonly head: SphereGeometry;
    readonly hairCap: SphereGeometry;
    readonly hairAfro: SphereGeometry;
    readonly cap: CylinderGeometry;
    readonly upperArm: CapsuleGeometry;
    readonly lowerArm: CapsuleGeometry;
    readonly hand: BoxGeometry;
    readonly upperLeg: CapsuleGeometry;
    readonly lowerLeg: CapsuleGeometry;
    readonly foot: BoxGeometry;
    readonly shoulder: BoxGeometry;
    readonly bag: BoxGeometry;
    readonly apron: BoxGeometry;
    readonly phone: BoxGeometry;
    readonly book: BoxGeometry;
    readonly cup: CylinderGeometry;
  };
  dispose(): void;
}

export function createNPCSharedResources(): NPCSharedResources {
  const geometries = {
    torso: new CapsuleGeometry(0.19, 0.34, 4, 8),
    hips: new BoxGeometry(0.32, 0.16, 0.2),
    neck: new CylinderGeometry(0.055, 0.07, 0.1, 8),
    head: new SphereGeometry(0.17, 12, 10),
    hairCap: new SphereGeometry(0.176, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
    hairAfro: new SphereGeometry(0.2, 10, 10),
    cap: new CylinderGeometry(0.19, 0.19, 0.06, 10),
    upperArm: new CapsuleGeometry(0.055, 0.22, 3, 6),
    lowerArm: new CapsuleGeometry(0.048, 0.2, 3, 6),
    hand: new BoxGeometry(0.075, 0.09, 0.07),
    upperLeg: new CapsuleGeometry(0.075, 0.28, 3, 6),
    lowerLeg: new CapsuleGeometry(0.062, 0.28, 3, 6),
    foot: new BoxGeometry(0.11, 0.07, 0.24),
    shoulder: new BoxGeometry(0.12, 0.08, 0.12),
    bag: new BoxGeometry(0.16, 0.2, 0.08),
    apron: new BoxGeometry(0.26, 0.34, 0.03),
    phone: new BoxGeometry(0.06, 0.11, 0.012),
    book: new BoxGeometry(0.14, 0.18, 0.03),
    cup: new CylinderGeometry(0.035, 0.03, 0.09, 8),
  };
  return {
    geometries,
    dispose(): void {
      for (const g of Object.values(geometries)) g.dispose();
    },
  };
}

function mat(color: number, roughness = 0.82): MeshStandardMaterial {
  return new MeshStandardMaterial({ color, roughness, metalness: 0.05 });
}

/**
 * Procedural NPC rig. Visual only.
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
  public readonly forearmL: Group;
  public readonly forearmR: Group;
  public readonly shinL: Group;
  public readonly shinR: Group;
  public readonly propPhone: Mesh;
  public readonly propBook: Mesh;
  public readonly propCup: Mesh;

  private readonly ownedMaterials: Material[] = [];
  private heightAboveGround = 0;
  private poseOffsetY = 0;

  public constructor(shared: NPCSharedResources, appearance: NPCAppearance) {
    this.object3D = new Group();
    this.object3D.name = 'npc';
    this.character = new Group();
    this.character.name = 'npc-character';
    this.object3D.add(this.character);

    const skin = mat(appearance.skinColor, 0.72);
    const shirt = mat(appearance.shirtColor);
    const pants = mat(appearance.pantsColor);
    const shoes = mat(appearance.shoesColor, 0.9);
    const hair = mat(appearance.hairColor, 0.95);
    const accent = mat(appearance.accentColor ?? appearance.shirtColor, 0.85);
    this.ownedMaterials.push(skin, shirt, pants, shoes, hair, accent);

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

    // Legs
    this.legL = new Group();
    this.legL.position.set(-0.1, 0.9, 0);
    add(this.legL, geo.upperLeg, pants, 0, -0.18, 0, 'npc-upper-leg-l');
    this.shinL = new Group();
    this.shinL.position.set(0, -0.38, 0);
    add(this.shinL, geo.lowerLeg, pants, 0, -0.18, 0, 'npc-lower-leg-l');
    add(this.shinL, geo.foot, shoes, 0, -0.36, 0.05, 'npc-foot-l');
    this.legL.add(this.shinL);
    this.character.add(this.legL);

    this.legR = new Group();
    this.legR.position.set(0.1, 0.9, 0);
    add(this.legR, geo.upperLeg, pants, 0, -0.18, 0, 'npc-upper-leg-r');
    this.shinR = new Group();
    this.shinR.position.set(0, -0.38, 0);
    add(this.shinR, geo.lowerLeg, pants, 0, -0.18, 0, 'npc-lower-leg-r');
    add(this.shinR, geo.foot, shoes, 0, -0.36, 0.05, 'npc-foot-r');
    this.legR.add(this.shinR);
    this.character.add(this.legR);

    this.hips = new Group();
    this.hips.position.set(0, 0.9, 0);
    add(this.hips, geo.hips, pants, 0, 0.02, 0, 'npc-hips');
    this.character.add(this.hips);

    this.torso = new Group();
    this.torso.position.set(0, 1.18, 0);
    add(this.torso, geo.torso, shirt, 0, 0, 0, 'npc-torso');
    add(this.torso, geo.shoulder, shirt, -0.2, 0.16, 0, 'npc-shoulder-l');
    add(this.torso, geo.shoulder, shirt, 0.2, 0.16, 0, 'npc-shoulder-r');
    this.character.add(this.torso);

    // Arms
    this.armL = new Group();
    this.armL.position.set(-0.28, 1.34, 0);
    add(this.armL, geo.upperArm, shirt, 0, -0.14, 0, 'npc-upper-arm-l');
    this.forearmL = new Group();
    this.forearmL.position.set(0, -0.3, 0);
    add(this.forearmL, geo.lowerArm, skin, 0, -0.13, 0, 'npc-lower-arm-l');
    add(this.forearmL, geo.hand, skin, 0, -0.28, 0.01, 'npc-hand-l');
    this.armL.add(this.forearmL);
    this.character.add(this.armL);

    this.armR = new Group();
    this.armR.position.set(0.28, 1.34, 0);
    add(this.armR, geo.upperArm, shirt, 0, -0.14, 0, 'npc-upper-arm-r');
    this.forearmR = new Group();
    this.forearmR.position.set(0, -0.3, 0);
    add(this.forearmR, geo.lowerArm, skin, 0, -0.13, 0, 'npc-lower-arm-r');
    add(this.forearmR, geo.hand, skin, 0, -0.28, 0.01, 'npc-hand-r');
    this.armR.add(this.forearmR);
    this.character.add(this.armR);

    // Head
    this.head = new Group();
    this.head.position.set(0, 1.52, 0);
    add(this.head, geo.neck, skin, 0, -0.08, 0, 'npc-neck');
    add(this.head, geo.head, skin, 0, 0.12, 0, 'npc-head');
    const hairStyle = appearance.hairStyle ?? 'short';
    if (hairStyle === 'afro') {
      add(this.head, geo.hairAfro, hair, 0, 0.16, -0.01, 'npc-hair');
    } else if (hairStyle === 'buzz') {
      const buzz = add(this.head, geo.hairCap, hair, 0, 0.16, -0.01, 'npc-hair');
      buzz.scale.set(0.96, 0.55, 0.96);
    } else {
      add(this.head, geo.hairCap, hair, 0, 0.16, -0.01, 'npc-hair');
    }
    if (hairStyle === 'cap' || appearance.accessory === 'cap') {
      const cap = add(this.head, geo.cap, accent, 0, 0.24, 0.01, 'npc-cap');
      cap.scale.set(1, 1, 1.05);
    }

    // Accessory
    if (appearance.accessory === 'bag') {
      add(this.torso, geo.bag, accent, -0.24, -0.08, -0.12, 'npc-bag');
    } else if (appearance.accessory === 'apron') {
      add(this.torso, geo.apron, accent, 0, -0.08, 0.13, 'npc-apron');
    }

    // Held props (hidden by default)
    const propMatPhone = mat(0x2b2f33, 0.35);
    const propMatBook = mat(0xcbb89a, 0.9);
    const propMatCup = mat(0xd9d2c6, 0.45);
    this.ownedMaterials.push(propMatPhone, propMatBook, propMatCup);
    this.propPhone = new Mesh(geo.phone, propMatPhone);
    this.propPhone.name = 'npc-prop-phone';
    this.propPhone.position.set(0, -0.30, 0.06);
    this.propPhone.rotation.x = -0.2;
    this.propPhone.visible = false;
    this.propPhone.castShadow = true;
    this.forearmR.add(this.propPhone);

    this.propBook = new Mesh(geo.book, propMatBook);
    this.propBook.name = 'npc-prop-book';
    this.propBook.position.set(0, -0.30, 0.08);
    this.propBook.rotation.x = -0.2;
    this.propBook.visible = false;
    this.propBook.castShadow = true;
    this.forearmL.add(this.propBook);

    this.propCup = new Mesh(geo.cup, propMatCup);
    this.propCup.name = 'npc-prop-cup';
    this.propCup.position.set(0, -0.31, 0.05);
    this.propCup.visible = false;
    this.propCup.castShadow = true;
    this.forearmR.add(this.propCup);

    this.character.add(this.head);

    const h = Math.max(0.88, Math.min(1.08, appearance.heightScale ?? 1));
    const b = Math.max(0.9, Math.min(1.12, appearance.bulkScale ?? 1));
    this.character.scale.set(b, h, b);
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
    // Geometries are shared (disposed by manager). Only materials owned here.
    for (const material of this.ownedMaterials) material.dispose();
    this.object3D.removeFromParent();
  }
}
