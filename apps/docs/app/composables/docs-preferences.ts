import { sidebarCollapsedRestoreAttribute } from '@sectile/opus'
import { computed, nextTick, ref } from 'vue'
import { defaultInternalAppearance, docsAppearanceOptions, type InternalAppearance } from '~/data/docs-appearance'

type SavedPreferences = { sidebarCollapsed?: unknown, appearance?: unknown }

const appearanceKeys = Object.keys(docsAppearanceOptions) as (keyof InternalAppearance)[]

// Keeps only the saved choices that are still offered, so a stale or edited cookie falls back to the defaults.
function readAppearance(value: unknown): InternalAppearance {
  const saved = typeof value === 'object' && value !== null ? value as Record<string, unknown> : {}
  const next: Record<string, string> = { ...defaultInternalAppearance }
  for (const key of appearanceKeys) {
    const option = docsAppearanceOptions[key].find(candidate => candidate.value === saved[key])
    if (option) next[key] = option.value
  }
  return next as InternalAppearance
}

export function useInternalPreferences(path: string) {
  // A cookie gives the server and the browser the same saved value for the first render.
  const cookie = useCookie<SavedPreferences | null>('docs-preferences', {
    default: () => null,
    maxAge: 60 * 60 * 24 * 365,
    path,
    sameSite: 'lax',
    watch: 'shallow',
  })
  const savedSidebarCollapsed = computed({
    get: () => cookie.value?.sidebarCollapsed === true,
    set(value: boolean) { cookie.value = { ...cookie.value, sidebarCollapsed: value } },
  })
  const savedAppearance = computed({
    get: () => readAppearance(cookie.value?.appearance),
    set(value: InternalAppearance) { cookie.value = { ...cookie.value, appearance: value } },
  })
  // Prerendered pages hydrate with the sidebar state used to generate their portal markup.
  const initialSidebarCollapsed = useState('docs-sidebar-collapsed', () => savedSidebarCollapsed.value)
  const useSavedSidebar = ref(false)
  const useSavedAppearance = ref(false)
  // Static pages are generated without the cookie, so they always arrive expanded and with the default appearance.
  // Before the first paint, a visitor who saved a collapsed sidebar gets the restore marker the dashboard renders
  // collapsed, and one who saved another appearance gets the saved color scheme and a hidden page (see the app
  // styles). The markers are removed once the saved state is applied.
  useHead({
    script: [{
      innerHTML: `try{var m=document.cookie.match(/(?:^|; )docs-preferences=([^;]*)/);if(m){var c=JSON.parse(decodeURIComponent(m[1])),r=document.documentElement,a=c.appearance,d=${JSON.stringify(defaultInternalAppearance)};if(c.sidebarCollapsed===true)r.setAttribute('${sidebarCollapsedRestoreAttribute}','');if(a){if(a.theme==='dark')r.setAttribute('data-internal-theme','dark');for(var k in d)if(a[k]&&a[k]!==d[k]){r.setAttribute('data-docs-appearance-pending','');break}}}}catch(e){}`,
      tagPosition: 'head',
    }],
  })
  onNuxtReady(() => {
    useSavedSidebar.value = true
    useSavedAppearance.value = true
    // The saved state is rendered and painted once with transitions off, so no collapse transition starts on reveal.
    void nextTick(() => requestAnimationFrame(() => requestAnimationFrame(() => {
      document.documentElement.removeAttribute(sidebarCollapsedRestoreAttribute)
      document.documentElement.removeAttribute('data-docs-appearance-pending')
    })))
  })
  const sidebarCollapsed = computed({
    get: () => useSavedSidebar.value ? savedSidebarCollapsed.value : initialSidebarCollapsed.value,
    set(value) {
      savedSidebarCollapsed.value = value
      useSavedSidebar.value = true
    },
  })
  const appearance = computed({
    get: () => useSavedAppearance.value ? savedAppearance.value : defaultInternalAppearance,
    set(value) {
      savedAppearance.value = value
      useSavedAppearance.value = true
    },
  })
  // The document's color scheme follows the saved choice from the first client render, since the page stays hidden
  // until the rest is applied and a light canvas behind it would flash.
  const documentTheme = computed(() => savedAppearance.value.theme)
  return { sidebarCollapsed, appearance, documentTheme }
}
