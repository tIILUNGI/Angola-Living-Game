/** Shared material identifiers. Every environment system resolves materials through MaterialLibrary. */
export type PlasterKey =
  | 'plaster-cream'
  | 'plaster-ochre'
  | 'plaster-terracotta'
  | 'plaster-rose'
  | 'plaster-blue'
  | 'plaster-green'
  | 'plaster-sand'
  | 'plaster-white'
  | 'plaster-yellow';

export type ConcreteKey = 'concrete' | 'concrete-light' | 'concrete-dark';
export type TrimKey = 'trim-white' | 'trim-cream' | 'trim-grey';
export type RoofKey = 'roof-tile' | 'roof-tile-weathered' | 'roof-zinc';
export type FrameKey =
  | 'frame-white'
  | 'frame-wood'
  | 'frame-aluminium'
  | 'frame-green'
  | 'frame-dark';
export type FabricKey = 'fabric-red' | 'fabric-green' | 'fabric-blue' | 'fabric-cream';

export type MaterialKey =
  | PlasterKey
  | ConcreteKey
  | TrimKey
  | RoofKey
  | FrameKey
  | FabricKey
  | 'glass'
  | 'glass-light'
  | 'glass-night'
  | 'glass-off'
  | 'metal-dark'
  | 'metal-green'
  | 'metal-rust'
  | 'metal-galvanized'
  | 'wood'
  | 'wood-dark'
  | 'wood-green'
  | 'wood-blue'
  | 'ceramic'
  | 'ceramic-blue'
  | 'asphalt'
  | 'sidewalk'
  | 'curb'
  | 'plaza'
  | 'plaza-mosaic'
  | 'dirt'
  | 'gravel'
  | 'soil'
  | 'water'
  | 'grass'
  | 'paint-white'
  | 'paint-yellow'
  | 'paint-red'
  | 'trunk'
  | 'foliage'
  | 'foliage-dark'
  | 'foliage-light'
  | 'shrub'
  | 'flower-red'
  | 'rubber'
  | 'roof-deck'
  | 'container-blue'
  | 'container-green'
  | 'container-rust'
  | 'lamp-glow'
  | 'solar-panel';

export const ALL_MATERIAL_KEYS: readonly MaterialKey[] = [
  'plaster-cream',
  'plaster-ochre',
  'plaster-terracotta',
  'plaster-rose',
  'plaster-blue',
  'plaster-green',
  'plaster-sand',
  'plaster-white',
  'plaster-yellow',
  'concrete',
  'concrete-light',
  'concrete-dark',
  'trim-white',
  'trim-cream',
  'trim-grey',
  'roof-tile',
  'roof-tile-weathered',
  'roof-zinc',
  'frame-white',
  'frame-wood',
  'frame-aluminium',
  'frame-green',
  'frame-dark',
  'fabric-red',
  'fabric-green',
  'fabric-blue',
  'fabric-cream',
  'glass',
  'glass-light',
  'glass-night',
  'glass-off',
  'metal-dark',
  'metal-green',
  'metal-rust',
  'metal-galvanized',
  'wood',
  'wood-dark',
  'wood-green',
  'wood-blue',
  'ceramic',
  'ceramic-blue',
  'asphalt',
  'sidewalk',
  'curb',
  'plaza',
  'plaza-mosaic',
  'dirt',
  'gravel',
  'soil',
  'water',
  'grass',
  'paint-white',
  'paint-yellow',
  'paint-red',
  'trunk',
  'foliage',
  'foliage-dark',
  'foliage-light',
  'shrub',
  'flower-red',
  'rubber',
  'roof-deck',
  'container-blue',
  'container-green',
  'container-rust',
  'lamp-glow',
  'solar-panel',
];
