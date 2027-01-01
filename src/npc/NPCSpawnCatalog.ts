import type { NPCAppearance, NPCDefinition } from './NPCTypes';

/**
 * Ambient Prenda NPC population (controlled, deterministic).
 * Positions are on public circulation areas near known Prenda anchors.
 * Runtime spawn validation skips any point that is not walkable/safe.
 *
 * Stage 5.2: the base entries below keep their ids, spawn points, routines and
 * personalities. `VISUAL_OVERRIDES` (at the bottom of this file) enriches each
 * appearance with silhouette, build, garments, hair and accessories so the
 * crowd reads as contemporary Luanda residents instead of uniform mannequins.
 */
const BASE_NPC_DEFINITIONS: readonly NPCDefinition[] = [
  {
    id: 'npc-banga-1',
    name: 'Vendedor Banga',
    role: 'vendor', ageGroup: 'adult',
    spawn: { id: 'banga-1', name: 'Banga Somu', x: -10, z: 129, facingYaw: Math.PI, wanderRadius: 10, canSit: false },
    appearance: { skinColor: 0x6b4a35, shirtColor: 0x2f6fb0, pantsColor: 0x3f3f46, shoesColor: 0x2a2a2a, hairColor: 0x1f1a17, hairStyle: 'short', accessory: 'apron', accentColor: 0x8b5a2b },
  },
  {
    id: 'npc-banga-2',
    name: 'Cliente Banga',
    role: 'customer', ageGroup: 'adult',
    spawn: { id: 'banga-2', name: 'Banga Somu', x: -18, z: 136, facingYaw: Math.PI / 2, wanderRadius: 9, canSit: false },
    appearance: { skinColor: 0x8a6248, shirtColor: 0xd7c38a, pantsColor: 0x4a5568, shoesColor: 0x4a3a2f, hairColor: 0x2b211b, hairStyle: 'afro', accessory: 'bag', accentColor: 0x6b4a2e },
  },
  {
    id: 'npc-banga-3',
    name: 'Passante Banga',
    role: 'resident', ageGroup: 'young',
    spawn: { id: 'banga-3', name: 'Banga Somu', x: 2, z: 140, facingYaw: -Math.PI / 2, wanderRadius: 9, canSit: true },
    appearance: { skinColor: 0x5a3f2f, shirtColor: 0xa33a2b, pantsColor: 0x2f3f56, shoesColor: 0x1f1f1f, hairColor: 0x141210, hairStyle: 'buzz' },
  },
  {
    id: 'npc-banga-4',
    name: 'Vendedora Banga',
    role: 'vendor', ageGroup: 'adult',
    spawn: { id: 'banga-4', name: 'Banga Somu', x: 6, z: 130, facingYaw: -Math.PI / 2, wanderRadius: 7, canSit: false },
    appearance: { skinColor: 0x7a563f, shirtColor: 0x2f8f6a, pantsColor: 0x4b3f2f, shoesColor: 0x3a2a22, hairColor: 0x1a1412, hairStyle: 'afro', accessory: 'apron', accentColor: 0xc98b3a },
  },
  {
    id: 'npc-cantina-1',
    name: 'Cliente Cantina',
    role: 'customer', ageGroup: 'adult',
    spawn: { id: 'cantina-1', name: 'Cantina Mamadu', x: -10, z: 106, facingYaw: 0, wanderRadius: 7, canSit: false },
    appearance: { skinColor: 0x7a563f, shirtColor: 0xf0eadf, pantsColor: 0x5a6b7d, shoesColor: 0x3b2f2a, hairColor: 0x201a16, hairStyle: 'short' },
  },
  {
    id: 'npc-cantina-2',
    name: 'Vizinho Cantina',
    role: 'resident', ageGroup: 'adult',
    spawn: { id: 'cantina-2', name: 'Cantina Mamadu', x: -20, z: 112, facingYaw: 0.4, wanderRadius: 8, canSit: false },
    appearance: { skinColor: 0x946a52, shirtColor: 0x3d8a5a, pantsColor: 0x2f3b4f, shoesColor: 0x2b2b2b, hairColor: 0x2a211b, hairStyle: 'short' },
  },
  {
    id: 'npc-cantina-3',
    name: 'Passante Cantina',
    role: 'worker', ageGroup: 'young',
    spawn: { id: 'cantina-3', name: 'Cantina Mamadu', x: -4, z: 102, facingYaw: Math.PI * 0.9, wanderRadius: 8, canSit: false },
    appearance: { skinColor: 0x614532, shirtColor: 0xc65d2e, pantsColor: 0x4a4a52, shoesColor: 0x2a2420, hairColor: 0x191614, hairStyle: 'buzz', accessory: 'bag', accentColor: 0x3d3d42 },
  },
  {
    id: 'npc-cantina-4',
    name: 'Cliente Cantina 2',
    role: 'customer', ageGroup: 'elder',
    spawn: { id: 'cantina-4', name: 'Cantina Mamadu', x: -14, z: 100, facingYaw: 0.2, wanderRadius: 6, canSit: false },
    appearance: { skinColor: 0x6a4b39, shirtColor: 0xd9d2c0, pantsColor: 0x5b5b5b, shoesColor: 0x3a2f28, hairColor: 0x6a625c, hairStyle: 'short', accessory: 'cap', accentColor: 0x8a7a6a },
  },
  {
    id: 'npc-lote11-1',
    name: 'Residente Lote 11',
    role: 'resident', ageGroup: 'adult',
    spawn: { id: 'lote11-1', name: 'Rua do Lote 11', x: 146, z: -68, facingYaw: Math.PI, wanderRadius: 10, canSit: false },
    appearance: { skinColor: 0x6f4e39, shirtColor: 0xc9a24a, pantsColor: 0x3b4558, shoesColor: 0x2f2a28, hairColor: 0x1a1715, hairStyle: 'short' },
  },
  {
    id: 'npc-lote11-2',
    name: 'Passante Lote 11',
    role: 'worker', ageGroup: 'adult',
    spawn: { id: 'lote11-2', name: 'Rua do Lote 11', x: 124, z: -52, facingYaw: Math.PI / 2, wanderRadius: 10, canSit: false },
    appearance: { skinColor: 0x825b45, shirtColor: 0x4f6ea8, pantsColor: 0x6b6258, shoesColor: 0x3a2e2a, hairColor: 0x231d19, hairStyle: 'buzz' },
  },
  {
    id: 'npc-lote11-3',
    name: 'Estudante Lote 11',
    role: 'student', ageGroup: 'young',
    spawn: { id: 'lote11-3', name: 'Rua do Lote 11', x: 160, z: -56, facingYaw: -Math.PI / 2, wanderRadius: 12, canSit: false },
    appearance: { skinColor: 0x7c5a46, shirtColor: 0xf2f2f2, pantsColor: 0x2e3a52, shoesColor: 0x202020, hairColor: 0x171514, hairStyle: 'afro', accessory: 'bag', accentColor: 0x2b4f8f },
  },
  {
    id: 'npc-praca-1',
    name: 'Passeio Praca',
    role: 'resident', ageGroup: 'adult',
    spawn: { id: 'praca-1', name: 'Largo do Prenda', x: -10, z: 18, facingYaw: 0, wanderRadius: 8, canSit: true },
    appearance: { skinColor: 0x9b7358, shirtColor: 0xe3d7c2, pantsColor: 0x4c5f7a, shoesColor: 0x5a4638, hairColor: 0x2d241f, hairStyle: 'short' },
  },
  {
    id: 'npc-praca-2',
    name: 'Morador Praca',
    role: 'elder', ageGroup: 'elder',
    spawn: { id: 'praca-2', name: 'Largo do Prenda', x: -22, z: 8, facingYaw: Math.PI * 0.3, wanderRadius: 8, canSit: true },
    appearance: { skinColor: 0x5c4031, shirtColor: 0x2e7d5b, pantsColor: 0x2f2f35, shoesColor: 0x1e1e1e, hairColor: 0x4a4540, hairStyle: 'short', accessory: 'cap', accentColor: 0xbfa77a },
  },
  {
    id: 'npc-praca-3',
    name: 'Jovem Praca',
    role: 'student', ageGroup: 'young',
    spawn: { id: 'praca-3', name: 'Largo do Prenda', x: -2, z: 10, facingYaw: Math.PI, wanderRadius: 9, canSit: false },
    appearance: { skinColor: 0x744f3b, shirtColor: 0x1f1f1f, pantsColor: 0x6d7f96, shoesColor: 0xf0efe8, hairColor: 0x141312, hairStyle: 'afro' },
  },
  {
    id: 'npc-rua-1',
    name: 'Passante Rua',
    role: 'resident', ageGroup: 'adult',
    spawn: { id: 'rua-1', name: 'Rua dos Sertanejos', x: -40, z: 52, facingYaw: Math.PI, wanderRadius: 14, canSit: false },
    appearance: { skinColor: 0x7f5a45, shirtColor: 0x7a4a2e, pantsColor: 0x39465d, shoesColor: 0x333333, hairColor: 0x1f1b18, hairStyle: 'short' },
  },
  {
    id: 'npc-rua-2',
    name: 'Passante Rua 2',
    role: 'worker', ageGroup: 'adult',
    spawn: { id: 'rua-2', name: 'Rua Eng. Francisco Sales de Lemos', x: -52, z: -20, facingYaw: 0, wanderRadius: 16, canSit: false },
    appearance: { skinColor: 0x8b654d, shirtColor: 0x5b7fa6, pantsColor: 0x2f3642, shoesColor: 0x3a3a3a, hairColor: 0x201c19, hairStyle: 'buzz' },
  },
  {
    id: 'npc-rua-3',
    name: 'Passante Rua 3',
    role: 'visitor', ageGroup: 'young',
    spawn: { id: 'rua-3', name: 'Rua Comandante Arguelles', x: -120, z: -108, facingYaw: Math.PI / 2, wanderRadius: 18, canSit: false },
    appearance: { skinColor: 0x9a735a, shirtColor: 0xd45a3a, pantsColor: 0x3a3f4a, shoesColor: 0x2a2a2a, hairColor: 0x1c1917, hairStyle: 'afro' },
  },
  {
    id: 'npc-rua-4',
    name: 'Passante Rua 4',
    role: 'resident', ageGroup: 'adult',
    spawn: { id: 'rua-4', name: 'Rua dos Militares', x: -160, z: 20, facingYaw: 0, wanderRadius: 16, canSit: false },
    appearance: { skinColor: 0x5f4333, shirtColor: 0x7fb0c9, pantsColor: 0x4d4a44, shoesColor: 0x2e2a28, hairColor: 0x151312, hairStyle: 'short' },
  },
  {
    id: 'npc-rua-5',
    name: 'Senhora Rua',
    role: 'resident', ageGroup: 'elder',
    spawn: { id: 'rua-5', name: 'Rua dos Sertanejos', x: -70, z: 55, facingYaw: -Math.PI / 2, wanderRadius: 12, canSit: false },
    appearance: { skinColor: 0x7b5944, shirtColor: 0xb06aa8, pantsColor: 0x4a4652, shoesColor: 0x4a3a30, hairColor: 0x7a726c, hairStyle: 'afro', accessory: 'bag', accentColor: 0x7a5a44 },
  },
  {
    id: 'npc-rua-6',
    name: 'Trabalhador Rua',
    role: 'worker', ageGroup: 'adult',
    spawn: { id: 'rua-6', name: 'Rua Eng. Francisco Sales de Lemos', x: -30, z: -90, facingYaw: Math.PI, wanderRadius: 14, canSit: false },
    appearance: { skinColor: 0x664737, shirtColor: 0x6f8a4a, pantsColor: 0x3c4657, shoesColor: 0x5a4a3a, hairColor: 0x181615, hairStyle: 'buzz', accessory: 'cap', accentColor: 0x4a5a3a },
  },
  // Nightlife / night characters (adults)
  {
    id: 'npc-noite-1', name: 'Késia', role: 'visitor', ageGroup: 'adult',
    spawn: { id: 'noite-1', name: 'Rua dos Sertanejos', x: -58, z: 34, facingYaw: Math.PI/2, wanderRadius: 6, canSit: false },
    appearance: { skinColor: 0x7a533d, shirtColor: 0xc94a7a, pantsColor: 0x2a2230, shoesColor: 0x1f1a1a, hairColor: 0x1a1412, hairStyle: 'afro', accentColor: 0xd8b06a },
    personality: { sociability: 0.8, movement: 0.35, talkativeness: 0.8, sitsOften: 0.1, commerceInterest: 0.2, curiosity: 0.6, environmentAttention: 0.9 }
  },
  {
    id: 'npc-noite-2', name: 'Marta', role: 'visitor', ageGroup: 'adult',
    spawn: { id: 'noite-2', name: 'Rua dos Sertanejos', x: -62, z: 40, facingYaw: -Math.PI/2, wanderRadius: 5, canSit: false },
    appearance: { skinColor: 0x8b654f, shirtColor: 0x7a2f5a, pantsColor: 0x1f1f28, shoesColor: 0x2a2222, hairColor: 0x2a1f1d, hairStyle: 'short', accentColor: 0xe0c080 },
    personality: { sociability: 0.75, movement: 0.3, talkativeness: 0.75, sitsOften: 0.1, commerceInterest: 0.2, curiosity: 0.5, environmentAttention: 0.9 }
  },
  {
    id: 'npc-noite-3', name: 'Paulo', role: 'resident', ageGroup: 'adult',
    spawn: { id: 'noite-3', name: 'Beco lateral', x: -88, z: -10, facingYaw: 0, wanderRadius: 4, canSit: false },
    appearance: { skinColor: 0x5a3f31, shirtColor: 0x2f3440, pantsColor: 0x3a3a3a, shoesColor: 0x1e1e1e, hairColor: 0x121110, hairStyle: 'buzz' },
    personality: { sociability: 0.55, movement: 0.2, talkativeness: 0.5, sitsOften: 0.2, commerceInterest: 0.1, curiosity: 0.4, environmentAttention: 0.8 }
  },
  {
    id: 'npc-noite-4', name: 'Zeca', role: 'resident', ageGroup: 'adult',
    spawn: { id: 'noite-4', name: 'Beco lateral', x: -92, z: -14, facingYaw: Math.PI/3, wanderRadius: 4, canSit: false },
    appearance: { skinColor: 0x6b4b39, shirtColor: 0x5a4a3a, pantsColor: 0x2f2f33, shoesColor: 0x242424, hairColor: 0x171514, hairStyle: 'short', accessory: 'cap', accentColor: 0x3a3a3a },
    personality: { sociability: 0.5, movement: 0.2, talkativeness: 0.45, sitsOften: 0.2, commerceInterest: 0.1, curiosity: 0.4, environmentAttention: 0.8 }
  },
  {
    id: 'npc-noite-5', name: 'Nando', role: 'resident', ageGroup: 'young',
    spawn: { id: 'noite-5', name: 'Curva escura', x: 35, z: -70, facingYaw: Math.PI, wanderRadius: 5, canSit: false },
    appearance: { skinColor: 0x704f3b, shirtColor: 0x1f2a33, pantsColor: 0x2c2c2c, shoesColor: 0x111111, hairColor: 0x111111, hairStyle: 'afro' },
    personality: { sociability: 0.4, movement: 0.25, talkativeness: 0.35, sitsOften: 0.1, commerceInterest: 0.05, curiosity: 0.35, environmentAttention: 0.9 }
  },
  {
    id: 'npc-noite-6', name: 'Tino', role: 'resident', ageGroup: 'young',
    spawn: { id: 'noite-6', name: 'Curva escura', x: 39, z: -74, facingYaw: Math.PI/2, wanderRadius: 5, canSit: false },
    appearance: { skinColor: 0x5e4334, shirtColor: 0x3a2e2a, pantsColor: 0x1e2430, shoesColor: 0x1a1a1a, hairColor: 0x141312, hairStyle: 'buzz', accessory: 'cap', accentColor: 0x222222 },
    personality: { sociability: 0.35, movement: 0.25, talkativeness: 0.3, sitsOften: 0.1, commerceInterest: 0.05, curiosity: 0.35, environmentAttention: 0.9 }
  },

  // Stage 5.7: representative service/school NPCs (placed on walkable public areas).
  {
    id: 'npc-police-1', name: 'Agente Mário', role: 'worker', ageGroup: 'adult',
    spawn: { id: 'police-1', name: 'Patrulha Prenda', x: -26, z: 24, facingYaw: Math.PI * 0.2, wanderRadius: 12, canSit: false },
    appearance: { skinColor: 0x6d4e3a, shirtColor: 0x2f4f7a, pantsColor: 0x1f2c3f, shoesColor: 0x1a1a1a, hairColor: 0x1a1715, hairStyle: 'short', accessory: 'cap', accentColor: 0x203a5f },
    personality: { sociability: 0.55, movement: 0.45, talkativeness: 0.35, sitsOften: 0.05, commerceInterest: 0.05, curiosity: 0.5, environmentAttention: 0.95 }
  },
  {
    id: 'npc-police-2', name: 'Agente Lúcia', role: 'worker', ageGroup: 'adult',
    spawn: { id: 'police-2', name: 'Patrulha Prenda', x: -18, z: 28, facingYaw: -Math.PI * 0.3, wanderRadius: 10, canSit: false },
    appearance: { skinColor: 0x7a563f, shirtColor: 0x2f4f7a, pantsColor: 0x1f2c3f, shoesColor: 0x1a1a1a, hairColor: 0x1a1412, hairStyle: 'bun', accessory: 'cap', accentColor: 0x203a5f },
    personality: { sociability: 0.6, movement: 0.4, talkativeness: 0.4, sitsOften: 0.05, commerceInterest: 0.05, curiosity: 0.5, environmentAttention: 0.95 }
  },
  {
    id: 'npc-health-1', name: 'Enfermeira Rosa', role: 'worker', ageGroup: 'adult',
    spawn: { id: 'health-1', name: 'Hospital do Prenda', x: 100, z: -150, facingYaw: Math.PI, wanderRadius: 10, canSit: false },
    appearance: { skinColor: 0x8a6248, shirtColor: 0xf2f5f7, pantsColor: 0xd7e6ee, shoesColor: 0xf0efe8, hairColor: 0x2b211b, hairStyle: 'bun', accessory: 'bag', accentColor: 0x5fa3c8 },
    personality: { sociability: 0.7, movement: 0.35, talkativeness: 0.55, sitsOften: 0.1, commerceInterest: 0.1, curiosity: 0.45, environmentAttention: 0.9 }
  },
  {
    id: 'npc-health-2', name: 'Técnico Paulo', role: 'worker', ageGroup: 'adult',
    spawn: { id: 'health-2', name: 'Hospital do Prenda', x: 108, z: -146, facingYaw: Math.PI / 2, wanderRadius: 9, canSit: false },
    appearance: { skinColor: 0x6b4a35, shirtColor: 0xddeef7, pantsColor: 0x8aa3b5, shoesColor: 0xe8ecef, hairColor: 0x1f1a17, hairStyle: 'short' },
    personality: { sociability: 0.55, movement: 0.4, talkativeness: 0.4, sitsOften: 0.1, commerceInterest: 0.1, curiosity: 0.4, environmentAttention: 0.85 }
  },
  {
    id: 'npc-student-1', name: 'Helena', role: 'student', ageGroup: 'young',
    spawn: { id: 'student-1', name: 'Zona escolar', x: -4, z: 26, facingYaw: 0, wanderRadius: 10, canSit: false },
    appearance: { skinColor: 0x7c5a46, shirtColor: 0xf5f5f2, pantsColor: 0x2e3a52, shoesColor: 0x202020, hairColor: 0x171514, hairStyle: 'braids', accessory: 'bag', accentColor: 0x2b4f8f },
    personality: { sociability: 0.8, movement: 0.6, talkativeness: 0.7, sitsOften: 0.1, commerceInterest: 0.2, curiosity: 0.7, environmentAttention: 0.6 }
  },
  {
    id: 'npc-student-2', name: 'João', role: 'student', ageGroup: 'young',
    spawn: { id: 'student-2', name: 'Zona escolar', x: 2, z: 30, facingYaw: Math.PI, wanderRadius: 10, canSit: false },
    appearance: { skinColor: 0x6f4e39, shirtColor: 0xf5f5f2, pantsColor: 0x2e3a52, shoesColor: 0x202020, hairColor: 0x141312, hairStyle: 'buzz', accessory: 'bag', accentColor: 0x2b4f8f },
    personality: { sociability: 0.75, movement: 0.65, talkativeness: 0.65, sitsOften: 0.1, commerceInterest: 0.2, curiosity: 0.7, environmentAttention: 0.6 }
  },
  {
    id: 'npc-teacher-1', name: 'Professora Ana', role: 'worker', ageGroup: 'adult',
    spawn: { id: 'teacher-1', name: 'Zona escolar', x: -8, z: 32, facingYaw: Math.PI * 0.8, wanderRadius: 8, canSit: false },
    appearance: { skinColor: 0x825b45, shirtColor: 0xe9d8b5, pantsColor: 0x4a5568, shoesColor: 0x4a3a2f, hairColor: 0x2a211b, hairStyle: 'bun', accessory: 'bag', accentColor: 0x8a6a42 },
    personality: { sociability: 0.7, movement: 0.3, talkativeness: 0.6, sitsOften: 0.2, commerceInterest: 0.15, curiosity: 0.45, environmentAttention: 0.8 }
  }
];

/**
 * Stage 5.2 visual overrides, keyed by NPC id. Only appearance fields are
 * touched; everything else about the NPC (spawn, routine, personality) comes
 * from the base definition. Diversity goals: mixed silhouettes and builds,
 * contemporary Angolan casual/work/nightlife clothing (tees, blouses, hoodies,
 * jackets, workwear, dresses), wax-print capulanas used as skirts/wraps, and
 * varied hair (short, buzz, afro, braids, locs, bun, wrap, bald, cap).
 */
const VISUAL_OVERRIDES: Record<string, Partial<NPCAppearance>> = {
  'npc-banga-1': { silhouette: 'masculine', build: 'stocky', outfit: 'workwear', sleeves: 'short', bottoms: 'pants', pattern: 'solid', hairStyle: 'buzz', facialHair: 'goatee', accessories: ['apron', 'watch'], ageGroup: 'adult' },
  'npc-banga-2': { silhouette: 'feminine', build: 'regular', outfit: 'blouse', sleeves: 'long', bottoms: 'skirt', pattern: 'stripe', hairStyle: 'afro', accessories: ['bag', 'earrings'], ageGroup: 'adult' },
  'npc-banga-3': { silhouette: 'masculine', build: 'slim', outfit: 'tee', sleeves: 'short', bottoms: 'shorts', pattern: 'solid', hairStyle: 'buzz', accessories: ['watch', 'necklace'], ageGroup: 'young' },
  'npc-banga-4': { silhouette: 'feminine', build: 'curvy', outfit: 'blouse', sleeves: 'short', bottoms: 'capulana', pattern: 'capulana', hairStyle: 'wrap', accessories: ['apron', 'earrings'], ageGroup: 'adult' },
  'npc-cantina-1': { silhouette: 'masculine', build: 'regular', outfit: 'tee', sleeves: 'short', bottoms: 'jeans', pattern: 'solid', hairStyle: 'short', accessories: ['watch'], ageGroup: 'adult' },
  'npc-cantina-2': { silhouette: 'masculine', build: 'stocky', outfit: 'workwear', sleeves: 'long', bottoms: 'pants', pattern: 'solid', hairStyle: 'buzz', facialHair: 'full', accessories: ['watch'], ageGroup: 'adult' },
  'npc-cantina-3': { silhouette: 'masculine', build: 'slim', outfit: 'tee', sleeves: 'short', bottoms: 'jeans', pattern: 'stripe', hairStyle: 'locs', accessories: ['bag'], ageGroup: 'young' },
  'npc-cantina-4': { silhouette: 'masculine', build: 'regular', outfit: 'jacket', sleeves: 'long', bottoms: 'pants', pattern: 'solid', hairStyle: 'short', facialHair: 'mustache', accessories: ['cap', 'glasses'], ageGroup: 'elder' },
  'npc-lote11-1': { silhouette: 'feminine', build: 'regular', outfit: 'blouse', sleeves: 'short', bottoms: 'skirt', pattern: 'solid', hairStyle: 'bun', accessories: ['necklace', 'earrings'], ageGroup: 'adult' },
  'npc-lote11-2': { silhouette: 'masculine', build: 'regular', outfit: 'workwear', sleeves: 'short', bottoms: 'pants', pattern: 'solid', hairStyle: 'short', facialHair: 'goatee', accessories: ['watch'], ageGroup: 'adult' },
  'npc-lote11-3': { silhouette: 'feminine', build: 'slim', outfit: 'tee', sleeves: 'short', bottoms: 'jeans', pattern: 'solid', hairStyle: 'afro', accessories: ['bag', 'earrings'], ageGroup: 'young' },
  'npc-praca-1': { silhouette: 'feminine', build: 'regular', outfit: 'dress', sleeves: 'short', bottoms: 'skirt', pattern: 'solid', hairStyle: 'braids', accessories: ['bag', 'earrings'], ageGroup: 'adult' },
  'npc-praca-2': { silhouette: 'masculine', build: 'regular', outfit: 'jacket', sleeves: 'long', bottoms: 'pants', pattern: 'solid', hairStyle: 'short', facialHair: 'full', accessories: ['cap', 'glasses'], ageGroup: 'elder' },
  'npc-praca-3': { silhouette: 'masculine', build: 'slim', outfit: 'tee', sleeves: 'short', bottoms: 'jeans', pattern: 'solid', hairStyle: 'afro', accessories: ['necklace'], ageGroup: 'young' },
  'npc-rua-1': { silhouette: 'masculine', build: 'regular', outfit: 'hoodie', sleeves: 'long', bottoms: 'jeans', pattern: 'solid', hairStyle: 'buzz', facialHair: 'goatee', accessories: ['watch'], ageGroup: 'adult' },
  'npc-rua-2': { silhouette: 'masculine', build: 'stocky', outfit: 'workwear', sleeves: 'long', bottoms: 'pants', pattern: 'solid', hairStyle: 'short', accessories: ['watch'], ageGroup: 'adult' },
  'npc-rua-3': { silhouette: 'feminine', build: 'slim', outfit: 'tee', sleeves: 'short', bottoms: 'shorts', pattern: 'solid', hairStyle: 'locs', accessories: ['earrings', 'bangles', 'glasses'], ageGroup: 'young' },
  'npc-rua-4': { silhouette: 'feminine', build: 'regular', outfit: 'blouse', sleeves: 'long', bottoms: 'capulana', pattern: 'capulana', hairStyle: 'wrap', accessories: ['bag', 'earrings'], ageGroup: 'adult' },
  'npc-rua-5': { silhouette: 'feminine', build: 'curvy', outfit: 'dress', sleeves: 'short', bottoms: 'skirt', pattern: 'stripe', hairStyle: 'bun', accessories: ['bag', 'glasses', 'earrings'], ageGroup: 'elder' },
  'npc-rua-6': { silhouette: 'masculine', build: 'stocky', outfit: 'workwear', sleeves: 'short', bottoms: 'pants', pattern: 'solid', hairStyle: 'buzz', facialHair: 'full', accessories: ['cap', 'watch'], ageGroup: 'adult' },
  'npc-noite-1': { silhouette: 'feminine', build: 'curvy', outfit: 'dress', sleeves: 'short', bottoms: 'skirt', pattern: 'stripe', hairStyle: 'braids', accessories: ['earrings', 'necklace', 'bag'], ageGroup: 'adult' },
  'npc-noite-2': { silhouette: 'feminine', build: 'regular', outfit: 'blouse', sleeves: 'long', bottoms: 'jeans', pattern: 'solid', hairStyle: 'bun', accessories: ['earrings', 'watch', 'necklace'], ageGroup: 'adult' },
  'npc-noite-3': { silhouette: 'masculine', build: 'regular', outfit: 'hoodie', sleeves: 'long', bottoms: 'pants', pattern: 'solid', hairStyle: 'buzz', accessories: ['watch'], ageGroup: 'adult' },
  'npc-noite-4': { silhouette: 'masculine', build: 'stocky', outfit: 'jacket', sleeves: 'long', bottoms: 'jeans', pattern: 'solid', hairStyle: 'short', facialHair: 'goatee', accessories: ['cap'], ageGroup: 'adult' },
  'npc-noite-5': { silhouette: 'masculine', build: 'slim', outfit: 'tee', sleeves: 'short', bottoms: 'jeans', pattern: 'solid', hairStyle: 'locs', accessories: ['necklace'], ageGroup: 'young' },
  'npc-noite-6': { silhouette: 'masculine', build: 'slim', outfit: 'hoodie', sleeves: 'long', bottoms: 'shorts', pattern: 'solid', hairStyle: 'buzz', accessories: ['cap', 'watch'], ageGroup: 'young' },
};

export const PRENDA_NPC_DEFINITIONS: readonly NPCDefinition[] = BASE_NPC_DEFINITIONS.map((def) => {
  const visual = VISUAL_OVERRIDES[def.id];
  return visual ? { ...def, appearance: { ...def.appearance, ...visual } } : def;
});
