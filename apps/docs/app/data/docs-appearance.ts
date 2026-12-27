import { defineTheme, type ThemeOverrides } from '@sectile/opus'

export const docsHeaderButton = { size: 'sm', variant: 'ghost' } as const

export const docsAppearanceOptions = {
  dashboard: [{ value: 'inset', label: '인셋' }, { value: 'flush', label: '전체 너비' }],
  theme: [{ value: 'light', label: '밝게' }, { value: 'dark', label: '어둡게' }],
  accent: [{ value: 'default', label: '기본' }, { value: 'blue', label: '파랑' }, { value: 'teal', label: '청록' }],
  corners: [{ value: 'default', label: '기본' }, { value: 'square', label: '각지게' }, { value: 'rounded', label: '둥글게' }],
  density: [{ value: 'compact', label: '촘촘하게' }, { value: 'comfortable', label: '기본' }, { value: 'spacious', label: '넉넉하게' }],
} as const

export type InternalAppearance = {
  [Key in keyof typeof docsAppearanceOptions]: (typeof docsAppearanceOptions)[Key][number]['value'];
}

export const defaultInternalAppearance: Readonly<InternalAppearance> = {
  dashboard: 'inset',
  theme: 'light',
  accent: 'default',
  corners: 'default',
  density: 'comfortable',
}
// The default accent comes from Opus in both schemes; the others bring their own base color and the steps follow it.
const accents = {
  blue: { light: '#295bae', dark: '#9dbfff' },
  teal: { light: '#245b73', dark: '#98c9df' },
} as const

const corners = {
  default: {},
  square: { radius: { xs: '0.0625rem', sm: '0.125rem', md: '0.25rem', lg: '0.375rem', panel: '0.5rem' } },
  rounded: { radius: { xs: '0.375rem', sm: '0.75rem', md: '1rem', lg: '1.25rem', panel: '1.5rem' } },
} as const satisfies Record<InternalAppearance['corners'], ThemeOverrides>

export function docsTheme({ theme, accent, corners: radius, density }: InternalAppearance) {
  return defineTheme({
    colorScheme: theme,
    density,
    tokens: {
      ...(accent === 'default' ? {} : { color: { accent: accents[accent].light } }),
      ...corners[radius],
    },
    ...(accent === 'default' ? {} : { darkTokens: { color: { accent: accents[accent].dark } } }),
  })
}
