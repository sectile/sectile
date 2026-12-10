import { computed, ref } from 'vue'

export function useDocsPreferences(path: string) {
  // A cookie gives the server and the browser the same saved value for the first render.
  const cookie = useCookie<{ sidebarCollapsed?: unknown } | null>('opus-docs-preferences', {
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
  // Prerendered pages hydrate with the sidebar state used to generate their portal markup.
  const initialSidebarCollapsed = useState('docs-sidebar-collapsed', () => savedSidebarCollapsed.value)
  const useSavedSidebar = ref(false)
  onNuxtReady(() => { useSavedSidebar.value = true })
  const sidebarCollapsed = computed({
    get: () => useSavedSidebar.value ? savedSidebarCollapsed.value : initialSidebarCollapsed.value,
    set(value) {
      savedSidebarCollapsed.value = value
      useSavedSidebar.value = true
    },
  })
  return { sidebarCollapsed }
}
