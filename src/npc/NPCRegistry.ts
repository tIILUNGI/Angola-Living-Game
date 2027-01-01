import type { NPCController } from './NPCController';

export class NPCRegistry {
  private readonly byId = new Map<string, NPCController>();

  public add(npc: NPCController): void {
    if (this.byId.has(npc.id)) {
      throw new Error(`NPC duplicado: ${npc.id}`);
    }
    this.byId.set(npc.id, npc);
  }

  public get(id: string): NPCController | undefined {
    return this.byId.get(id);
  }

  public has(id: string): boolean {
    return this.byId.has(id);
  }

  public remove(id: string): NPCController | undefined {
    const existing = this.byId.get(id);
    if (!existing) return undefined;
    this.byId.delete(id);
    return existing;
  }

  public list(): readonly NPCController[] {
    return Array.from(this.byId.values());
  }

  public size(): number {
    return this.byId.size;
  }

  public clear(): NPCController[] {
    const all = this.list();
    this.byId.clear();
    return [...all];
  }
}
