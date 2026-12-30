import { PointLight, Group } from 'three';

export interface NightLightDef { x:number; y:number; z:number; color:number; intensity:number; distance:number; }

export class NightLights {
  public readonly group = new Group();
  private readonly lights: { light: PointLight; def: NightLightDef }[] = [];
  private nightFactor = 0;
  private distanceScale = 1;
  private maxLights = 999;

  public constructor(defs: readonly NightLightDef[]) {
    this.group.name = 'night-lights';
    for (const def of defs) {
      const light = new PointLight(def.color, 0, def.distance, 2);
      light.position.set(def.x, def.y, def.z);
      light.castShadow = false;
      this.group.add(light);
      this.lights.push({ light, def });
    }
  }

  public applyQuality(opts: { distanceScale: number; maxLights: number }): void {
    this.distanceScale = opts.distanceScale;
    this.maxLights = opts.maxLights;
    // re-apply current factor
    this.setNightFactor(this.nightFactor);
  }

  public setNightFactor(factor: number): void {
    this.nightFactor = Math.max(0, Math.min(1, factor));
    const f = this.nightFactor;
    for (let i = 0; i < this.lights.length; i++) {
      const entry = this.lights[i]!;
      const enabled = i < this.maxLights;
      entry.light.distance = entry.def.distance * this.distanceScale;
      entry.light.intensity = enabled ? entry.def.intensity * f : 0;
      entry.light.visible = enabled && f > 0.02;
    }
  }

  public dispose(): void {
    for (const { light } of this.lights) {
      light.dispose();
      this.group.remove(light);
    }
    this.lights.length = 0;
  }
}

export function createPrendaNightLights(): NightLightDef[] {
  const warm = 0xffc37a;
  const cool = 0xdde7ff;
  return [
    // Banga Somu stalls / generator-lit area
    { x: -18, y: 3.2, z: 132, color: warm, intensity: 2.2, distance: 22 },
    { x: -6,  y: 3.0, z: 140, color: warm, intensity: 1.8, distance: 18 },
    { x: 6,   y: 3.0, z: 132, color: warm, intensity: 1.6, distance: 18 },
    // Cantina Mamadu entrance
    { x: -10, y: 3.0, z: 108, color: warm, intensity: 1.8, distance: 16 },
    // Main road / plaza lamps
    { x: -10, y: 4.2, z: 18,  color: cool, intensity: 1.4, distance: 24 },
    { x: 40,  y: 4.2, z: 18,  color: cool, intensity: 1.2, distance: 22 },
    { x: -60, y: 4.2, z: 18,  color: cool, intensity: 1.2, distance: 22 },
    { x: 90,  y: 4.2, z: -40, color: cool, intensity: 1.1, distance: 22 },
    { x: 140, y: 4.2, z: -60, color: cool, intensity: 1.0, distance: 20 },
    // Residential spots (sparse)
    { x: -80, y: 3.5, z: -10, color: warm, intensity: 0.9, distance: 16 },
    { x: 30,  y: 3.5, z: -90, color: warm, intensity: 0.9, distance: 16 },
  ];
}
