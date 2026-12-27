// Shows one theme that has values for both palettes, in scopes that choose their palette in every way that a page can.
import { Anchor, Button, Popover, ThemeProvider, createTheme } from '@sectile/opus'
import '@sectile/opus/styles.css'
import { createApp, h, shallowRef } from 'vue'

const { theme } = createTheme('#f5c518')
const chosen = shallowRef({})

const scope = (id, content) => h('div', { id, style: { padding: '12px', background: 'var(--opus-color-surface)' } }, [
  h(Button, { class: 'fill' }, () => 'Save'), h(Anchor, { class: 'ink', to: '#help' }, () => 'Help'), h('i', { class: 'line' }, '-'),
  h(Popover, { triggerLabel: `Open ${id}`, title: id }, { body: () => h('div', { id: `${id}-panel` }, [h(Button, { class: 'fill' }, () => 'Apply'), h(Anchor, { class: 'ink', to: '#more' }, () => 'More')]) }),
  content,
])

createApp({
  setup: () => () => h(ThemeProvider, { theme: { ...theme, ...chosen.value.outer ? { colorScheme: chosen.value.outer } : {} } }, () => scope('outer', h(
    ThemeProvider, { theme: chosen.value.inner ? { colorScheme: chosen.value.inner } : {} }, () => scope('inner'),
  ))),
}).mount('#app')

/** The colors as the browser writes them, straight from the theme and not through a variable. */
function written({ accent, surface }) {
  const probe = document.body.appendChild(document.createElement('span'))
  const of = (color) => { probe.style.color = color; return getComputedStyle(probe).color }
  const ink = accent.ink?.base ?? accent.ink ?? accent.base
  const colors = { fill: of(accent.base), label: of(accent.on), ink: of(ink), surface: of(surface.base ?? surface) }
  probe.remove()
  return colors
}

window.opusTheme = {
  expected: { light: written(theme.tokens.color), dark: written(theme.darkTokens.color) },
  choose(root, outer, inner) {
    if (root) document.documentElement.dataset.opusColorScheme = root
    else delete document.documentElement.dataset.opusColorScheme
    chosen.value = { outer, inner }
  },
  read(id) {
    const at = document.getElementById(id), color = (element, name) => element && getComputedStyle(element)[name]
    if (!at) return null
    const fill = at.querySelector(':scope > .fill')
    // The surface of a panel can be translucent, so it is read from the variable.
    const probe = at.appendChild(document.createElement('span'))
    probe.style.color = 'var(--opus-color-surface)'
    const surface = color(probe, 'color')
    probe.remove()
    return { fill: color(fill, 'backgroundColor'), label: color(fill, 'color'), ink: color(at.querySelector(':scope > .ink'), 'color'), surface }
  },
}
