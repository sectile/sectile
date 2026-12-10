import { providePreferences, type PreferenceDefinition, type PreferenceStorage } from "@connextable/ui";
import { computed, ref } from "vue";

const sidebarPreference = {
  key: "sidebar-collapsed",
  defaultValue: () => false,
  validate: (value): value is boolean => typeof value === "boolean",
} satisfies PreferenceDefinition<boolean>;

export function useDocsPreferences(path: string) {
  const cookie = useCookie<Record<string, unknown> | null>("connextable-ui-docs-preferences", {
    default: () => null,
    maxAge: 60 * 60 * 24 * 365,
    path,
    sameSite: "lax",
    watch: "shallow",
  });
  const entries = () => {
    const saved = cookie.value;
    return saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {};
  };
  const storage: PreferenceStorage = {
    read(key) {
      const value = entries()[key];
      return typeof value === "string" ? value : null;
    },
    write(key, value) {
      cookie.value = { ...entries(), [key]: value };
    },
    remove(key) {
      const next = { ...entries() };
      delete next[key];
      cookie.value = Object.keys(next).length ? next : null;
    },
  };
  const preferences = providePreferences({ namespace: "connextable-ui-docs", storage });
  const { value: savedSidebarCollapsed } = preferences.usePreference(sidebarPreference);
  // Prerendered pages hydrate with the sidebar state used to generate their portal markup.
  const initialSidebarCollapsed = useState("docs-sidebar-collapsed", () => savedSidebarCollapsed.value);
  const useSavedSidebar = ref(false);
  onNuxtReady(() => { useSavedSidebar.value = true; });
  const sidebarCollapsed = computed({
    get: () => useSavedSidebar.value ? savedSidebarCollapsed.value : initialSidebarCollapsed.value,
    set(value) {
      savedSidebarCollapsed.value = value;
      useSavedSidebar.value = true;
    },
  });
  return { sidebarCollapsed };
}
