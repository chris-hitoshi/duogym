// Tokens from "Telas do app de treino (direção leve)": navy outlines, raised buttons, light and night themes.
// "navy" is the ink (text, chart lines) in both themes; at night it turns near-white. Outlines and shadows use edge/shadow.
export const Colors = {
  sky: '#EEF4F1', // screen background
  paper: '#FFFFFF', // cards, inputs
  navy: '#173A34',
  navy2: '#4F6B65', // secondary text
  brand: '#1F7A5C', // primary action, done, gains
  onBrand: '#FFFFFF',
  brandSoft: '#D9EEE5', // today's card, planned days, quiet bars
  flame: '#E8612C', // Brasa lit
  gold: '#F2C14E', // current set, rest over, records, Brasa resting
  onGold: '#173A34',
  edge: '#173A34', // outlines
  shadow: '#173A34', // chunk shadow and raised-button depth
  rest: '#F2C14E', // Brasa asleep
  hero: '#2563EB', // today's workout card
  onHero: '#FFFFFF',
  record: '#7C3AED', // record badges
  onRecord: '#FFFFFF',
  danger: '#B42318', // destructive fill
  dangerInk: '#B42318', // destructive text on the page
  dangerSoft: '#FDE7E8',
  scrim: 'rgba(23,58,52,0.45)',
};

export type Palette = typeof Colors;
export type Tone = keyof Palette;

export const Dark: Palette = {
  sky: '#000000',
  paper: '#121212',
  navy: '#F2F2F2',
  navy2: '#A3A3A3',
  brand: '#4FD1A5',
  onBrand: '#000000',
  brandSoft: '#222222',
  flame: '#FF8A5C',
  gold: '#D9A93A',
  onGold: '#000000',
  edge: '#2C2C2C',
  shadow: '#2C2C2C',
  rest: '#A07F34',
  hero: '#7AA7FF',
  onHero: '#000000',
  record: '#B794F6',
  onRecord: '#000000',
  danger: '#B42318',
  dangerInk: '#FF7A6E', // the fill red is too dark to read as text on black
  dangerSoft: '#3A1512',
  scrim: 'rgba(0,0,0,0.7)',
};

// Custom fonts carry their weight in the family name, so styles never set fontWeight.
export const Fonts = {
  display: 'Fredoka_700Bold',
  displaySemi: 'Fredoka_600SemiBold',
  sans: 'BricolageGrotesque_400Regular',
  sansSemi: 'BricolageGrotesque_600SemiBold',
  sansBold: 'BricolageGrotesque_700Bold',
} as const;

export const Space = { 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 8: 32, 10: 40, 12: 48 } as const;
export const Radius = { sm: 8, md: 12, input: 18, card: 22, widget: 26, full: 9999 } as const;
export const LINE = 2; // outline width everywhere
