import type { Group, Scene } from 'three';
import type { MaterialLibrary } from '../../environment/materials/MaterialLibrary';
import { createInterior, type InteriorInstance } from './InteriorRuntime';
import type { InteriorDefinition } from './InteriorTypes';

export class InteriorController {
  private readonly definitions = new Map<string, InteriorDefinition>();
  private active: InteriorInstance | null = null;

  public register(def: InteriorDefinition): void {
    this.definitions.set(def.id, def);
  }

  public getActive(): InteriorInstance | null {
    return this.active;
  }

  public getActiveId(): string | null {
    return this.active?.definition.id ?? null;
  }

  public isInside(): boolean {
    return this.active !== null;
  }

  public enter(id: string, parent: Group | Scene, materials?: MaterialLibrary): InteriorInstance {
    this.exit(parent);
    const def = this.definitions.get(id);
    if (!def) throw new Error(`Interior não registado: ${id}`);
    const instance = createInterior(def, materials);
    this.active = instance;
    parent.add(instance.group);
    return instance;
  }

  public exit(parent: Group | Scene): void {
    if (!this.active) return;
    parent.remove(this.active.group);
    this.active.dispose();
    this.active = null;
  }

  public dispose(parent: Group | Scene): void {
    this.exit(parent);
    this.definitions.clear();
  }
}
