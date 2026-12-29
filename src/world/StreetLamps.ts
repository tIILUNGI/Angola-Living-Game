import { BoxGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial, SphereGeometry } from 'three';

export interface StreetLampDef { x: number; z: number; yaw?: number; }

export class StreetLamps {
  public readonly group = new Group();
  private readonly bulbs: MeshStandardMaterial[] = [];

  public constructor(defs: readonly StreetLampDef[]) {
    this.group.name = 'street-lamps';
    const poleMat = new MeshStandardMaterial({ color: 0x5a5a5a, roughness: 0.7, metalness: 0.5 });
    const lampMat = new MeshStandardMaterial({ color: 0xd8d0c0, roughness: 0.5, metalness: 0.2 });
    const poleGeo = new CylinderGeometry(0.06, 0.08, 4.2, 8);
    const armGeo = new BoxGeometry(0.7, 0.06, 0.06);
    const headGeo = new BoxGeometry(0.28, 0.12, 0.18);
    const bulbGeo = new SphereGeometry(0.08, 8, 8);
    for (const def of defs) {
      const g = new Group();
      g.position.set(def.x, 0, def.z);
      g.rotation.y = def.yaw ?? 0;
      const pole = new Mesh(poleGeo, poleMat); pole.position.y = 2.1; pole.castShadow = true; g.add(pole);
      const arm = new Mesh(armGeo, poleMat); arm.position.set(0.28, 4.1, 0); arm.castShadow = true; g.add(arm);
      const head = new Mesh(headGeo, lampMat); head.position.set(0.55, 4.05, 0); g.add(head);
      const bulbMat = new MeshStandardMaterial({ color: 0xfff2cc, emissive: 0xffd37a, emissiveIntensity: 0, roughness: 0.3, metalness: 0.1 });
      const bulb = new Mesh(bulbGeo, bulbMat); bulb.position.set(0.55, 3.96, 0); g.add(bulb);
      this.bulbs.push(bulbMat);
      this.group.add(g);
    }
    // store shared geos/materials for disposal? simple: keep refs
    (this as any)._geos = [poleGeo, armGeo, headGeo, bulbGeo];
    (this as any)._mats = [poleMat, lampMat, ...this.bulbs];
  }

  public setNightFactor(factor: number): void {
    const f = Math.max(0, Math.min(1, factor));
    for (const b of this.bulbs) b.emissiveIntensity = f * 2.2;
  }

  public dispose(): void {
    for (const g of (this as any)._geos ?? []) g.dispose();
    for (const m of (this as any)._mats ?? []) m.dispose();
  }
}

export function createPrendaStreetLamps(): StreetLampDef[] {
  return [
    // Rua dos Mulenvos / main east-west
    { x: -60, z: 22, yaw: Math.PI }, { x: -30, z: 22, yaw: Math.PI }, { x: 0, z: 22, yaw: Math.PI }, { x: 30, z: 22, yaw: Math.PI }, { x: 60, z: 22, yaw: Math.PI },
    // Rua dos Sertanejos
    { x: -60, z: -12, yaw: 0 }, { x: -20, z: -12, yaw: 0 }, { x: 20, z: -12, yaw: 0 },
    // near Cantina / Banga Somu
    { x: -20, z: 96, yaw: Math.PI/2 }, { x: 0, z: 126, yaw: -Math.PI/2 }, { x: -20, z: 150, yaw: Math.PI/2 },
    // Lote 11 / north road
    { x: 90, z: -44, yaw: Math.PI }, { x: 130, z: -44, yaw: Math.PI },
    // praça
    { x: -10, z: 10, yaw: 0 }, { x: -30, z: 30, yaw: Math.PI/2 },
  ];
}
