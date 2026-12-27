export interface PlayerAppearance {
  readonly shirtColor: number;
  readonly pantsColor: number;
  readonly shoesColor: number;
}

export const DEFAULT_APPEARANCE: PlayerAppearance = {
  shirtColor: 0x2f7a4f,
  pantsColor: 0x3f5577,
  shoesColor: 0x2a2a2a,
};

export const APPEARANCE_PRESETS: readonly { name: string; appearance: PlayerAppearance }[] = [
  { name: 'Casual Verde', appearance: { shirtColor: 0x2f7a4f, pantsColor: 0x3f5577, shoesColor: 0x2a2a2a } },
  { name: 'Urbano Escuro', appearance: { shirtColor: 0x2b2f36, pantsColor: 0x1f2a3a, shoesColor: 0x1a1a1a } },
  { name: 'Claro', appearance: { shirtColor: 0xd7c8a8, pantsColor: 0x6b7b8f, shoesColor: 0x6a4a3a } },
  { name: 'Angola', appearance: { shirtColor: 0xc0392b, pantsColor: 0x1a1a1a, shoesColor: 0x3a2a1a } },
];
