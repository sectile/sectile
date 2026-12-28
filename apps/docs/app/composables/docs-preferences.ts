import { sidebarCollapsedRestoreAttribute } from '@sectile/opus'
import { computed, nextTick, ref } from 'vue'
import { defaultInternalAppearance, docsAppearanceOptions, type InternalAppearance } from '~/data/docs-appearance'

export const preferencesCookie = 'docs-preferences'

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
  const cookie = useCookie<SavedPreferences | null>(preferencesCookie, {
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
  // The page already shows the saved choices when the app starts: `internal-appearance-restore.server.ts` puts them on it
  // before the first paint. The app takes them after hydration, which has to meet the markup as it was generated.
  onNuxtReady(() => {
    useSavedSidebar.value = true
    useSavedAppearance.value = true
    // The saved state is rendered and painted once with transitions off, so no collapse transition starts here.
    void nextTick(() => requestAnimationFrame(() => requestAnimationFrame(() => {
      document.documentElement.removeAttribute(sidebarCollapsedRestoreAttribute)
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
  // The document already has the saved color scheme, so its first client render must not take the default one back.
  const documentTheme = computed(() => savedAppearance.value.theme)
  return { sidebarCollapsed, appearance, documentTheme }
}
