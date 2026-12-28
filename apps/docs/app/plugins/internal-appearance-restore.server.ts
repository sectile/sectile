import { sidebarCollapsedRestoreAttribute, ThemeProvider } from '@sectile/opus'
import { h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { preferencesCookie } from '~/composables/docs-preferences'
import { defaultInternalAppearance, docsAppearanceOptions, docsTheme, type InternalAppearance } from '~/data/docs-appearance'

type Styles = { readonly [Key in 'accent' | 'corners']: Readonly<Record<string, string>> }
interface Restore {
  readonly cookie: string
  readonly sidebarAttribute: string
  readonly choices: Readonly<Record<string, readonly string[]>>
  readonly defaults: InternalAppearance
  readonly styles: Styles
}

/** The variables that Opus writes on a theme scope for each choice. */
async function choiceStyles(key: keyof Styles) {
  return Object.fromEntries(await Promise.all(docsAppearanceOptions[key].map(async ({ value }) => {
    const html = await renderToString(h(ThemeProvider, { theme: docsTheme({ ...defaultInternalAppearance, [key]: value }) }))
    return [value, /\sstyle="([^"]*)"/.exec(html)?.[1] ?? ''] as const
  })))
}

/**
 * Runs in the head of a page as its own source, so it uses nothing from this module. The observer answers while the browser
 * parses the page, which is before it paints the elements that were added.
 */
function restoreAppearance({ cookie, sidebarAttribute, choices, defaults, styles }: Restore) {
  // The server build replaces the free name `document` with undefined.
  const { document } = globalThis
  try {
    const value = new RegExp(`(?:^|; )${cookie}=([^;]*)`).exec(document.cookie)?.[1]
    if (!value) return
    const root = document.documentElement
    const saved = JSON.parse(decodeURIComponent(value))
    if (saved?.sidebarCollapsed === true) root.setAttribute(sidebarAttribute, '')
    const look: Record<string, string> = { ...defaults }
    let changed = false
    for (const key in choices) {
      const choice = saved?.appearance?.[key]
      if (choice === look[key] || !choices[key]!.includes(choice)) continue
      look[key] = choice
      changed = true
    }
    if (!changed) return
    root.setAttribute('data-internal-theme', look['theme']!)
    const observer = new MutationObserver(() => {
      const theme = document.querySelector('.internal-theme')
      const dashboard = document.querySelector('.internal-dashboard')
      theme?.setAttribute('data-opus-color-scheme', look['theme']!)
      theme?.setAttribute('data-opus-density', look['density']!)
      theme?.setAttribute('style', styles.accent[look['accent']!]! + styles.corners[look['corners']!]!)
      dashboard?.setAttribute('data-variant', look['dashboard']!)
      if (dashboard) observer.disconnect()
    })
    observer.observe(root, { childList: true, subtree: true })
    document.addEventListener('DOMContentLoaded', () => observer.disconnect())
  } catch { /* A cookie that cannot be read leaves the defaults. */ }
}

let script: Promise<string> | undefined

async function restoreScript() {
  const [accent, corners] = await Promise.all([choiceStyles('accent'), choiceStyles('corners')])
  const restore: Restore = {
    cookie: preferencesCookie,
    sidebarAttribute: sidebarCollapsedRestoreAttribute,
    choices: Object.fromEntries(Object.entries(docsAppearanceOptions).map(([key, options]) => [key, options.map(option => option.value)])),
    defaults: defaultInternalAppearance,
    styles: { accent, corners },
  }
  return `(${restoreAppearance.toString()})(${JSON.stringify(restore)})`
}

/**
 * Static pages are generated without the cookie of a visitor, so they arrive expanded and in the default appearance. This
 * puts the saved choices on them before the first paint. The app takes the same choices once it is ready.
 */
export default defineNuxtPlugin(async (nuxtApp) => {
  const innerHTML = await (script ??= restoreScript())
  nuxtApp.runWithContext(() => useHead({ script: [{ innerHTML, tagPosition: 'head' }] }))
})
