import { createTheme, defineTheme, explainTheme, type ThemeColorChange, type ThemeDefinition, type ThemeOverrides, type ThemeStatusRole } from '@sectile/opus'

defineTheme({
  colorScheme: 'system',
  tokens: {
    color: {
      accent: '#6748a2',
      danger: { base: '#b53a3a', soft: 'var(--brand-soft)', on: '#fff' },
      text: { muted: 'oklch(0.5 0 0)' },
      surface: { base: '#fff', hover: 'color-mix(in srgb, #000 6%, #fff)' },
      chart: { series1: '#2b6cb0' },
      mediaOverlay: { base: 'rgb(0 0 0 / 80%)', on: '#fff' },
    },
    radius: { sm: '0.25rem', '2xs': '1px', panel: '1rem' },
    space: { md: '0.625rem' },
    fontSize: { caption: '0.8rem', title: '1.125rem' },
    control: { height: { sm: '2rem' } },
  },
})

defineTheme({
  tokens: { color: { accent: { base: '#ffd400', on: '#171a1c', ink: { base: '#6b5900', hover: '#574800' }, line: '#6b5900', soft: { hover: '#fff1a6' } } } },
  darkTokens: { color: { accent: { base: '#ffd400', ink: '#ffd400' } } },
})
// @ts-expect-error the dark values take the same tokens
defineTheme({ darkTokens: { colour: {} } })

const empty: ThemeOverrides = {}
defineTheme({ tokens: empty })

// @ts-expect-error an unknown group
defineTheme({ tokens: { colour: {} } })
// @ts-expect-error an unknown step of a color role
defineTheme({ tokens: { color: { accent: { hover2: '#fff' } } } })
// @ts-expect-error a group takes no value of its own
defineTheme({ tokens: { color: '#fff' } })
// @ts-expect-error a length token rejects a color
defineTheme({ tokens: { radius: { sm: '#fff' } } })
// @ts-expect-error a color token rejects a color name
defineTheme({ tokens: { color: { accent: 'red' } } })
defineTheme({ tokens: { motion: { fast: '0s', standard: '180ms', easeOut: 'linear', easeSpring: 'cubic-bezier(0.2, 0.8, 0.2, 1)' } } })
// @ts-expect-error a time token rejects a length
defineTheme({ tokens: { motion: { fast: '1px' } } })
// @ts-expect-error a token without a theme path
defineTheme({ tokens: { layer: { floating: '1' } } })
// @ts-expect-error an unknown color scheme
defineTheme({ colorScheme: 'auto' })

const brand: ThemeDefinition = createTheme('#f5c518')
createTheme('#f5c518', brand)
createTheme('#f5c518', { colorScheme: 'dark', tokens: { radius: { sm: '0.25rem' } }, darkTokens: { color: { surface: '#1d1a12' } } })
// @ts-expect-error the other values are those of a theme
createTheme('#f5c518', { tokens: { colour: {} } })
const changes: readonly ThemeColorChange[] = explainTheme('#f5c518', brand).changes.dark
const similar: readonly ThemeStatusRole[] = explainTheme('#f5c518').similar
void [changes, similar]
