import { computed, onBeforeUnmount, onMounted, shallowRef, type Ref, type WritableComputedRef } from 'vue'
import { colorSchemeAttribute, colorSchemeStorageKey } from '../color-scheme-restore'
import type { ColorScheme } from './theme.runtime'

const schemes: readonly string[] = ['light', 'dark', 'system']
const isScheme = (value: unknown): value is ColorScheme => typeof value === 'string' && schemes.includes(value)

const epoch = shallowRef(0)
let observers = 0
let query: MediaQueryList | undefined

const onChange = () => { epoch.value++ }

// The browser shares one preference. A server renders each request with a fresh one, so requests never share state.
const browserPreference = shallowRef<ColorScheme>('system')

/**
 * The color scheme the document uses: `light`, `dark`, or `system` to follow the operating system. The
 * choice is saved and restored before the first paint by the Nuxt module or Vite plugin. Until the page
 * is mounted the value is `system`, so server and browser render the same markup.
 */
export function useColorScheme(): WritableComputedRef<ColorScheme> {
  const preference = typeof document === 'undefined' ? shallowRef<ColorScheme>('system') : browserPreference
  onMounted(() => {
    const saved = document.documentElement.getAttribute(colorSchemeAttribute)
    if (isScheme(saved)) preference.value = saved
  })
  return computed({
    get: () => preference.value,
    set(value) {
      if (!isScheme(value)) throw new TypeError(`Unknown color scheme: ${String(value)}`)
      preference.value = value
      if (typeof document === 'undefined') return
      document.documentElement.setAttribute(colorSchemeAttribute, value)
      try { localStorage.setItem(colorSchemeStorageKey, value) } catch { /* Storage can be blocked; the choice still applies to this page. */ }
      epoch.value++
    },
  })
}

/**
 * A counter that advances when the system preference or a scheme set through useColorScheme changes. One shared
 * media query listener lives while at least one observer is mounted.
 */
export function observeColorScheme(): Readonly<Ref<number>> {
  onMounted(() => {
    if (observers++ > 0 || typeof matchMedia !== 'function') return
    query = matchMedia('(prefers-color-scheme: dark)')
    query.addEventListener('change', onChange)
  })
  onBeforeUnmount(() => {
    if (--observers > 0) return
    query?.removeEventListener('change', onChange)
    query = undefined
  })
  return epoch
}
