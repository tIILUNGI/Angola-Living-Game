import type { Group, Mesh, MeshBasicMaterial, Object3D, CircleGeometry } from 'three';
import type { BufferGeometry, Material } from 'three';
import { DEFAULT_APPEARANCE, type PlayerAppearance } from './appearance/PlayerAppearance';
import { buildPlayerAvatar, PLAYER_HIP_HEIGHT, type PlayerAvatar } from './PlayerAvatar';

export { PLAYER_HIP_HEIGHT };

/**
 * Main character (Stage 5.2 visual overhaul).
 *
 * Gameplay only talks to the transform helpers and the animation pivots
 * (`upperBody`, `armL/R`, `forearmL/R`, `legL/R`, `shinL/R`, `footL/R`).
 * The actual protagonist artwork lives in `PlayerAvatar` and is built from
 * procedural PBR meshes (open hooded jacket, tee, denim, boots, satchel,
 * detailed face, fingers, watch and textured hair).
 */
export class Player {
  /** Root transform at ground level (feet). Add this to the scene. */
  public readonly object3D: Group;
  /** Body group; its Y offset lifts the body during jumps. */
  public readonly character: Group;
  /** Logical body centre (mid-torso), reserved for future attachments. */
  public readonly referenceCenter: Object3D;

  // Animation pivots
  public readonly head: Group;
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

  private readonly avatar: PlayerAvatar;
  private readonly shadow: Mesh<CircleGeometry, MeshBasicMaterial>;
  private readonly geometries: Set<BufferGeometry>;
  private readonly materials: Set<Material>;
  private appearance: PlayerAppearance = DEFAULT_APPEARANCE;
  private heightAboveGround = 0;
  /** Vertical offset applied to the whole body by a pose (e.g. seated on a bench). */
  private poseOffsetY = 0;
  private disposed = false;

  public constructor() {
    this.avatar = buildPlayerAvatar(DEFAULT_APPEARANCE);
    this.object3D = this.avatar.root;
    this.character = this.avatar.character;
    this.referenceCenter = this.avatar.referenceCenter;
    this.head = this.avatar.head;
    this.upperBody = this.avatar.upperBody;
    this.armL = this.avatar.armL;
    this.armR = this.avatar.armR;
    this.forearmL = this.avatar.forearmL;
    this.forearmR = this.avatar.forearmR;
    this.legL = this.avatar.legL;
    this.legR = this.avatar.legR;
    this.shinL = this.avatar.shinL;
    this.shinR = this.avatar.shinR;
    this.footL = this.avatar.footL;
    this.footR = this.avatar.footR;
    this.shadow = this.avatar.shadow;
    this.geometries = this.avatar.geometries;
    this.materials = this.avatar.materials;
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
    this.shadow.material.opacity = 0.26 * (1 - 0.55 * lift);
  }

  /**
   * Wardrobe customisation still drives the three exposed colour slots:
   * `shirtColor` recolours the jacket (tee stays neutral), `pantsColor`
   * recolours the jeans and `shoesColor` recolours the leather boots.
   * Secondary materials keep their shading relationship to the base colour.
   */
  public applyAppearance(appearance: PlayerAppearance): void {
    this.appearance = { ...appearance };
    for (const layer of this.avatar.shirtLayers) {
      layer.mat.color.setHex(scaleHex(appearance.shirtColor, layer.factor));
    }
    for (const layer of this.avatar.pantsLayers) {
      layer.mat.color.setHex(scaleHex(appearance.pantsColor, layer.factor));
    }
    for (const layer of this.avatar.shoeLayers) {
      layer.mat.color.setHex(scaleHex(appearance.shoesColor, layer.factor));
    }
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
}

function scaleHex(hex: number, factor: number): number {
  const r = Math.max(0, Math.min(255, Math.round(((hex >> 16) & 255) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(((hex >> 8) & 255) * factor)));
  const b = Math.max(0, Math.min(255, Math.round((hex & 255) * factor)));
  return (r << 16) | (g << 8) | b;
}
