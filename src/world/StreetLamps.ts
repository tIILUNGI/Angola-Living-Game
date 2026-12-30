import { BoxGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial, PointLight, SphereGeometry } from 'three';

export interface StreetLampDef { x: number; z: number; yaw?: number; }

export class StreetLamps {
  public readonly group = new Group();
  private readonly bulbs: MeshStandardMaterial[] = [];
  private readonly lights: PointLight[] = [];
  private readonly lightPositions: { x: number; z: number }[] = [];
  private nightFactor = 0;
  private maxLights = 999;
  private distanceScale = 1;
  private enabledMask: boolean[] | null = null;
  private lastCullX = NaN;
  private lastCullZ = NaN;
  private cullAccum = 999;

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
      const pl = new PointLight(0xffd89a, 0, 26, 2);
      pl.position.set(0.55, 3.85, 0);
      pl.castShadow = false;
      g.add(pl);
      this.lights.push(pl);
      this.lightPositions.push({ x: def.x + Math.cos(def.yaw ?? 0) * 0.55, z: def.z - Math.sin(def.yaw ?? 0) * 0.55 });
      this.group.add(g);
    }
    // store shared geos/materials for disposal? simple: keep refs
    (this as any)._geos = [poleGeo, armGeo, headGeo, bulbGeo];
    (this as any)._mats = [poleMat, lampMat, ...this.bulbs];
  }

  public applyQuality(opts: { distanceScale: number; maxLights: number }): void {
    this.distanceScale = opts.distanceScale;
    this.maxLights = opts.maxLights;
  }

  public setNightFactor(factor: number, playerPos?: { x: number; z: number }, dt = 0): void {
    this.nightFactor = Math.max(0, Math.min(1, factor));
    const f = this.nightFactor;
    this.cullAccum += dt;
    // Select closest lights to player when there is a budget.
    if (playerPos && this.maxLights < this.lights.length) {
      const moved = Number.isNaN(this.lastCullX) || Math.hypot(playerPos.x - this.lastCullX, playerPos.z - this.lastCullZ) > 6;
      if (moved || this.cullAccum >= 1.0 || !this.enabledMask) {
        this.cullAccum = 0;
        this.lastCullX = playerPos.x;
        this.lastCullZ = playerPos.z;
        const scored = this.lightPositions.map((p, i) => ({ i, d: (p.x - playerPos.x) ** 2 + (p.z - playerPos.z) ** 2 }));
        scored.sort((a, b) => a.d - b.d);
        this.enabledMask = new Array(this.lights.length).fill(false);
        for (let k = 0; k < Math.min(this.maxLights, scored.length); k++) this.enabledMask[scored[k]!.i] = true;
      }
    } else {
      this.enabledMask = null;
    }
    for (let i = 0; i < this.lights.length; i++) {
      const on = f > 0.02 && (this.enabledMask ? this.enabledMask[i] : true);
      this.bulbs[i]!.emissiveIntensity = on ? f * 2.2 : 0;
      this.lights[i]!.distance = 26 * this.distanceScale;
      this.lights[i]!.intensity = on ? f * 3.8 : 0;
      this.lights[i]!.visible = on;
    }
  }

  public dispose(): void {
    for (const l of this.lights) l.dispose();
    for (const g of (this as any)._geos ?? []) g.dispose();
    for (const m of (this as any)._mats ?? []) m.dispose();
  }
}

export function createPrendaStreetLamps(): StreetLampDef[] {
  return [
    // Rua dos Mulenvos / main east-west (both sides spacing)
    { x: -140, z: 22, yaw: Math.PI }, { x: -110, z: 22, yaw: Math.PI }, { x: -80, z: 22, yaw: Math.PI },
    { x: -50, z: 22, yaw: Math.PI }, { x: -20, z: 22, yaw: Math.PI }, { x: 10, z: 22, yaw: Math.PI },
    { x: 40, z: 22, yaw: Math.PI }, { x: 70, z: 22, yaw: Math.PI }, { x: 100, z: 22, yaw: Math.PI },
    { x: -110, z: -22, yaw: 0 }, { x: -70, z: -22, yaw: 0 }, { x: -30, z: -22, yaw: 0 }, { x: 10, z: -22, yaw: 0 }, { x: 50, z: -22, yaw: 0 },

    // Rua dos Sertanejos / north-south segments
    { x: -55, z: 50, yaw: Math.PI/2 }, { x: -55, z: 80, yaw: Math.PI/2 }, { x: -55, z: 110, yaw: Math.PI/2 },
    { x: -55, z: -40, yaw: Math.PI/2 }, { x: -55, z: -70, yaw: Math.PI/2 },

    // Cantina / Banga Somu area
    { x: -25, z: 100, yaw: Math.PI/2 }, { x: 5, z: 100, yaw: -Math.PI/2 },
    { x: -25, z: 130, yaw: Math.PI/2 }, { x: 5, z: 130, yaw: -Math.PI/2 },
    { x: -10, z: 150, yaw: Math.PI }, { x: -30, z: 150, yaw: Math.PI },

    // Largo do Prenda / praça
    { x: -10, z: 10, yaw: 0 }, { x: -30, z: 30, yaw: Math.PI/2 }, { x: 10, z: 35, yaw: -Math.PI/2 }, { x: -35, z: -5, yaw: 0 },

    // Lote 11 / east
    { x: 90, z: -44, yaw: Math.PI }, { x: 120, z: -44, yaw: Math.PI }, { x: 150, z: -60, yaw: Math.PI },

    // Residential / secondary
    { x: -90, z: -95, yaw: 0 }, { x: -130, z: -95, yaw: 0 }, { x: 35, z: -80, yaw: Math.PI/2 }, { x: 70, z: -80, yaw: 0 },
  ];
}
