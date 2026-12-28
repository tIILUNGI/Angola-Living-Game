import type { NPCDefinition } from './NPCTypes';

/**
 * Initial Stage 4.1 NPC population (small, controlled).
 * Positions are on public circulation areas near known Prenda anchors.
 * Runtime spawn validation skips any point that is not walkable/safe.
 */
export const PRENDA_NPC_DEFINITIONS: readonly NPCDefinition[] = [
  {
    id: 'npc-banga-1',
    name: 'Vendedor Banga',
    spawn: { id: 'banga-1', name: 'Banga Somu', x: -10, z: 129, facingYaw: Math.PI, wanderRadius: 10, canSit: false },
    appearance: { skinColor: 0x6b4a35, shirtColor: 0x2f6fb0, pantsColor: 0x3f3f46, shoesColor: 0x2a2a2a, hairColor: 0x1f1a17 },
  },
  {
    id: 'npc-banga-2',
    name: 'Cliente Banga',
    spawn: { id: 'banga-2', name: 'Banga Somu', x: -18, z: 136, facingYaw: Math.PI / 2, wanderRadius: 9, canSit: false },
    appearance: { skinColor: 0x8a6248, shirtColor: 0xd7c38a, pantsColor: 0x4a5568, shoesColor: 0x4a3a2f, hairColor: 0x2b211b },
  },
  {
    id: 'npc-banga-3',
    name: 'Passante Banga',
    spawn: { id: 'banga-3', name: 'Banga Somu', x: 2, z: 140, facingYaw: -Math.PI / 2, wanderRadius: 9, canSit: true },
    appearance: { skinColor: 0x5a3f2f, shirtColor: 0xa33a2b, pantsColor: 0x2f3f56, shoesColor: 0x1f1f1f, hairColor: 0x141210 },
  },
  {
    id: 'npc-cantina-1',
    name: 'Cliente Cantina',
    spawn: { id: 'cantina-1', name: 'Cantina Mamadu', x: -10, z: 106, facingYaw: 0, wanderRadius: 7, canSit: false },
    appearance: { skinColor: 0x7a563f, shirtColor: 0xf0eadf, pantsColor: 0x5a6b7d, shoesColor: 0x3b2f2a, hairColor: 0x201a16 },
  },
  {
    id: 'npc-cantina-2',
    name: 'Vizinho Cantina',
    spawn: { id: 'cantina-2', name: 'Cantina Mamadu', x: -20, z: 112, facingYaw: 0.4, wanderRadius: 8, canSit: false },
    appearance: { skinColor: 0x946a52, shirtColor: 0x3d8a5a, pantsColor: 0x2f3b4f, shoesColor: 0x2b2b2b, hairColor: 0x2a211b },
  },
  {
    id: 'npc-cantina-3',
    name: 'Passante Cantina',
    spawn: { id: 'cantina-3', name: 'Cantina Mamadu', x: -4, z: 102, facingYaw: Math.PI * 0.9, wanderRadius: 8, canSit: false },
    appearance: { skinColor: 0x614532, shirtColor: 0xc65d2e, pantsColor: 0x4a4a52, shoesColor: 0x2a2420, hairColor: 0x191614 },
  },
  {
    id: 'npc-lote11-1',
    name: 'Residente Lote 11',
    spawn: { id: 'lote11-1', name: 'Rua do Lote 11', x: 146, z: -68, facingYaw: Math.PI, wanderRadius: 10, canSit: false },
    appearance: { skinColor: 0x6f4e39, shirtColor: 0xc9a24a, pantsColor: 0x3b4558, shoesColor: 0x2f2a28, hairColor: 0x1a1715 },
  },
  {
    id: 'npc-lote11-2',
    name: 'Passante Lote 11',
    spawn: { id: 'lote11-2', name: 'Rua do Lote 11', x: 124, z: -52, facingYaw: Math.PI / 2, wanderRadius: 10, canSit: false },
    appearance: { skinColor: 0x825b45, shirtColor: 0x4f6ea8, pantsColor: 0x6b6258, shoesColor: 0x3a2e2a, hairColor: 0x231d19 },
  },
  {
    id: 'npc-praca-1',
    name: 'Passeio Praca',
    spawn: { id: 'praca-1', name: 'Largo do Prenda', x: -10, z: 18, facingYaw: 0, wanderRadius: 8, canSit: true },
    appearance: { skinColor: 0x9b7358, shirtColor: 0xe3d7c2, pantsColor: 0x4c5f7a, shoesColor: 0x5a4638, hairColor: 0x2d241f },
  },
  {
    id: 'npc-praca-2',
    name: 'Morador Praca',
    spawn: { id: 'praca-2', name: 'Largo do Prenda', x: -22, z: 8, facingYaw: Math.PI * 0.3, wanderRadius: 8, canSit: true },
    appearance: { skinColor: 0x5c4031, shirtColor: 0x2e7d5b, pantsColor: 0x2f2f35, shoesColor: 0x1e1e1e, hairColor: 0x161413 },
  },
  {
    id: 'npc-rua-1',
    name: 'Passante Rua',
    spawn: { id: 'rua-1', name: 'Rua dos Sertanejos', x: -40, z: 52, facingYaw: Math.PI, wanderRadius: 14, canSit: false },
    appearance: { skinColor: 0x7f5a45, shirtColor: 0x7a4a2e, pantsColor: 0x39465d, shoesColor: 0x333333, hairColor: 0x1f1b18 },
  },
  {
    id: 'npc-rua-2',
    name: 'Passante Rua 2',
    spawn: { id: 'rua-2', name: 'Rua Eng. Francisco Sales de Lemos', x: -52, z: -20, facingYaw: 0, wanderRadius: 16, canSit: false },
    appearance: { skinColor: 0x8b654d, shirtColor: 0x5b7fa6, pantsColor: 0x2f3642, shoesColor: 0x3a3a3a, hairColor: 0x201c19 },
  },
];
