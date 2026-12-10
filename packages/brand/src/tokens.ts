// Identidade "Credencial": o crachá de backstage. Uma base neutra e um único laranja de palco.
export const colors = {
  camarim: '#F7F6F3',
  cracha: '#FFFFFF',
  areia: '#EAE8E3',
  linha: '#E4E2DC',
  grafite: '#141416',
  grafiteSuave: '#3A393F',
  nevoa: '#6B6A70',
  holofote: '#FF5A1F',
  holofoteEscuro: '#C93F0C',
  holofoteClaro: '#FFF0E9',
  cortina: '#1F3D36',
  cortinaClara: '#E3EDE9',
  alerta: '#B42318',
  alertaClaro: '#FDECEA',
} as const;

export type ColorToken = keyof typeof colors;

export const fontFamilies = {
  display: 'Bricolage Grotesque',
  text: 'Geist',
  mono: 'Geist Mono',
} as const;

export const radii = {
  small: 8,
  medium: 12,
  large: 18,
  pill: 999,
} as const;

export const spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 12,
  four: 16,
  five: 24,
  six: 32,
  seven: 48,
} as const;

export const motion = {
  quickMilliseconds: 160,
  baseMilliseconds: 240,
  // A credencial desce no cordão e balança uma vez.
  lanyardSwing: { damping: 9, stiffness: 140, mass: 0.8 },
} as const;
