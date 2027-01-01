export interface PlayerAppearance {
  readonly shirtColor: number;
  readonly pantsColor: number;
  readonly shoesColor: number;
}

/**
 * Default look echoes the Stage 5.2 protagonist reference: charcoal-olive
 * hooded bomber over an off-white tee, dark indigo denim and black boots.
 * The wardrobe still recolours jacket, denim and boots independently.
 */
export const DEFAULT_APPEARANCE: PlayerAppearance = {
  shirtColor: 0x3d423c,
  pantsColor: 0x293b58,
  shoesColor: 0x1b1917,
};

export const APPEARANCE_PRESETS: readonly { name: string; appearance: PlayerAppearance }[] = [
  { name: 'Casual Verde', appearance: { shirtColor: 0x3d423c, pantsColor: 0x293b58, shoesColor: 0x1b1917 } },
  { name: 'Urbano Escuro', appearance: { shirtColor: 0x25292f, pantsColor: 0x1d2738, shoesColor: 0x151414 } },
  { name: 'Claro', appearance: { shirtColor: 0xb7a889, pantsColor: 0x52647c, shoesColor: 0x5a4030 } },
  { name: 'Angola', appearance: { shirtColor: 0xa93226, pantsColor: 0x1c1f27, shoesColor: 0x2c2118 } },
  { name: 'Mostarda', appearance: { shirtColor: 0xb9832f, pantsColor: 0x2f3a4a, shoesColor: 0x3a2a20 } },
];
