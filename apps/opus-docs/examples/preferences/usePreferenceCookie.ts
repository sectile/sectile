import type { PreferenceStorage } from "@connextable/ui"

export function usePreferenceCookie(name: string): PreferenceStorage {
  const cookie = useCookie<Record<string, unknown> | null>(name, {
    default: () => null,
    maxAge: 60 * 60 * 24 * 30,
    sameSite: "lax",
    watch: "shallow",
  })

  function entries() {
    const value = cookie.value
    return value && typeof value === "object" && !Array.isArray(value) ? value : {}
  }

  return {
    read(key) {
      const value = entries()[key]
      return typeof value === "string" ? value : null
    },
    write(key, value) {
      cookie.value = { ...entries(), [key]: value }
    },
    remove(key) {
      const next = { ...entries() }
      delete next[key]
      cookie.value = Object.keys(next).length ? next : null
    },
  }
}
