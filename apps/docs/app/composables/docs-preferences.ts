import { computed, nextTick, ref } from 'vue'

export function useInternalPreferences(path: string) {
  // A cookie gives the server and the browser the same saved value for the first render.
  const cookie = useCookie<{ sidebarCollapsed?: unknown } | null>('docs-preferences', {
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
  // Static pages are generated without the cookie, so they always arrive expanded. Before the first paint, a visitor
  // who saved a collapsed sidebar gets the collapsed column width and a hidden sidebar body (see the app styles), and
  // this marker is removed once the saved state is applied.
  useHead({
    script: [{
      innerHTML: `try{var m=document.cookie.match(/(?:^|; )docs-preferences=([^;]*)/);if(m&&JSON.parse(decodeURIComponent(m[1])).sidebarCollapsed===true)document.documentElement.setAttribute('data-docs-sidebar-pending','')}catch(e){}`,
      tagPosition: 'head',
    }],
  })
  onNuxtReady(() => {
    useSavedSidebar.value = true
    void nextTick(() => document.documentElement.removeAttribute('data-docs-sidebar-pending'))
  })
  const sidebarCollapsed = computed({
    get: () => useSavedSidebar.value ? savedSidebarCollapsed.value : initialSidebarCollapsed.value,
    set(value) {
      savedSidebarCollapsed.value = value
      useSavedSidebar.value = true
    },
  })
  return { sidebarCollapsed }
}
