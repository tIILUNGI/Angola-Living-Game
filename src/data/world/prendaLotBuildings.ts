import type { BuildingDefinition } from '../../environment/buildings/BuildingDefinitions';
import type { LotWorldPlacement } from './prendaLots';

function hash(s: string): number { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function pick<T>(arr: readonly T[], n: number): T { return arr[n % arr.length]; }

const WALLS = ['plaster-cream','plaster-sand','plaster-ochre','plaster-rose','plaster-blue','plaster-green','plaster-terracotta','plaster-white'] as const;
const TRIMS = ['trim-white','trim-cream','trim-grey'] as const;
const FRAMES = ['frame-dark','frame-wood','frame-green','frame-aluminium','frame-white'] as const;
const ROOFS = ['roof-tile','roof-tile-weathered','roof-zinc'] as const;
const SIGNS = ['MERCADORIA','LOJA DO BAIRRO','SALAO','OFICINA','PAPELARIA','KIOSQUE'];
const SIGN_BG = ['#2f6b3a','#6a2e5a','#1f6a4a','#8a4a2a','#2f4f7a','#8a6a1f'];
const AWN = ['fabric-red','fabric-green','fabric-blue','fabric-cream'] as const;

const SKIP = new Set(['lote-01','lote-02','lote-03','lote-04','lote-05','lote-06']);

export function createLotBuildings(placements: readonly LotWorldPlacement[]): readonly BuildingDefinition[] {
  return placements
    .filter((p) => (p.kind === 'residential' || p.kind === 'cooperantes') && !SKIP.has(p.lotId))
    .map((p) => {
      const h = hash(p.lotId);
      const cooperantes = p.kind === 'cooperantes';
      const variant = cooperantes ? 'cooperantes' : (h % 4 === 0 ? 'mixed' : h % 4 === 1 ? 'apartment-a' : h % 4 === 2 ? 'apartment-b' : 'mixed-b');
      const floors = cooperantes ? 5 : variant.startsWith('mixed') ? 3 : (3 + (h % 2));
      const floorHeight = cooperantes ? 3.1 : 3.0;
      const wallHeight = floors * floorHeight + 0.4;
      const roofType = cooperantes ? 'flat' : (variant === 'apartment-b' ? 'hip' : (h % 3 === 0 ? 'flat' : 'gable'));
      const wall = cooperantes ? 'plaster-sand' : pick(WALLS, h);
      const trim = cooperantes ? 'trim-white' : pick(TRIMS, h >>> 2);
      const frame = cooperantes ? 'frame-aluminium' : pick(FRAMES, h >>> 4);
      const roof = cooperantes ? 'roof-tile-weathered' : pick(ROOFS, h >>> 6);
      const balconies = cooperantes ? [1,2,3,4] : floors >= 4 ? [1,2,3] : [1,2];
      const id = cooperantes ? 'lote-11-predio-cooperantes' : p.lotId;
      const columns = Math.max(4, Math.round(p.width / 4.2));
      const sideColumns = Math.max(2, Math.round(p.depth / 4.2));
      const mixed = variant.startsWith('mixed');
      return {
        id,
        name: p.name,
        kind: cooperantes ? 'apartment' : (mixed ? 'mixed-use' : 'apartment'),
        facing: p.facing,
        center: { x: p.center.x, z: p.center.z },
        width: p.width,
        depth: p.depth,
        floors,
        floorHeight,
        wallHeight,
        wall,
        plinth: 'concrete' as const,
        trim,
        frame,
        roof,
        roofType,
        roofRise: roofType === 'hip' ? 1.2 : roofType === 'gable' ? 1.0 : 0,
        windows: { columns, sideColumns, grilles: true, balconies },
        storefront: mixed ? { sign: pick(SIGNS, h >>> 3) + ' L' + p.lotId.replace(/[^0-9]/g,'') , background: pick(SIGN_BG, h >>> 5), foreground: '#fff8e6', bays: 1, awning: pick(AWN, h >>> 1) } : undefined,
        waterTank: true,
        rooftopRoom: cooperantes || (h % 5 === 0),
        accent: cooperantes ? ('ceramic-blue' as const) : (h % 3 === 0 ? ('ceramic' as const) : undefined),
        provenance: p.placementProvenance,
      } satisfies BuildingDefinition;
    });
}
