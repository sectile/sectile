import { computed, inject, onMounted, provide, shallowRef, type InjectionKey, type Ref } from "vue";

export interface PreferenceStorage {
  read(key: string): string | null;
  write(key: string, value: string): void;
  remove(key: string): void;
}

export type PreferenceStorageOption = PreferenceStorage | "local" | "session" | false;

export interface PreferenceDefinition<Value> {
  key: string;
  defaultValue: () => Value;
  validate: (value: unknown) => value is Value;
  version?: number;
  storage?: PreferenceStorageOption;
}

export interface Preference<Value> {
  /** Replace the value to persist a change. */
  readonly value: Ref<Value>;
  reset(): void;
}

export interface PreferenceScopeOptions {
  namespace: string;
  storage?: PreferenceStorageOption;
}

export interface PreferenceScope {
  usePreference<Value>(definition: PreferenceDefinition<Value>): Preference<Value>;
}

interface PreferenceEntry<Value> {
  definition: PreferenceDefinition<Value>;
  preference: Preference<Value>;
  restore?: () => void;
}

interface PreferenceContext extends PreferenceScope {
  namespace: string;
  storage: PreferenceStorageOption;
}

const preferenceContext: InjectionKey<PreferenceContext> = Symbol("preferences");

function browserStorage(kind: "local" | "session"): PreferenceStorage {
  const storage = () => kind === "local" ? window.localStorage : window.sessionStorage;
  return {
    read: key => storage().getItem(key),
    write: (key, value) => storage().setItem(key, value),
    remove: key => storage().removeItem(key),
  };
}

function createPreference<Value>(
  key: string,
  definition: PreferenceDefinition<Value>,
  option: PreferenceStorageOption,
): PreferenceEntry<Value> {
  const deferred = typeof option === "string";
  const storage = deferred ? browserStorage(option) : option;
  const version = definition.version ?? 1;
  const current = shallowRef(definition.defaultValue());
  let restored = false;

  function restore() {
    if (restored || !storage) return;
    restored = true;
    try {
      const raw = storage.read(key);
      if (raw === null) return;
      const saved: unknown = JSON.parse(raw);
      if (saved && typeof saved === "object" && "version" in saved && saved.version === version
        && "value" in saved && definition.validate(saved.value)) {
        current.value = saved.value;
      }
    } catch {
      // The default stays usable when storage is unavailable or malformed.
    }
  }

  const value = computed<Value>({
    get: () => current.value,
    set(next) {
      if (Object.is(next, current.value)) return;
      restored = true;
      try {
        if (storage) storage.write(key, JSON.stringify({ version, value: next }));
      } catch {
        // Storage and the current UI value have independent lifetimes.
      }
      current.value = next;
    },
  });

  function reset() {
    restored = true;
    try {
      if (storage) storage.remove(key);
    } catch {
      // Reset applies to the current UI even when storage is unavailable.
    }
    current.value = definition.defaultValue();
  }

  if (!deferred) restore();
  return { definition, preference: { value, reset }, restore: deferred ? restore : undefined };
}

/** Provide app-wide preferences, or a nested namespace with its own storage policy. */
export function providePreferences(options: PreferenceScopeOptions): PreferenceScope {
  const parent = inject(preferenceContext, undefined);
  const segment = encodeURIComponent(options.namespace);
  const namespace = parent ? `${parent.namespace}:${segment}` : segment;
  const storage = options.storage ?? parent?.storage ?? false;
  const entries = new Map<string, PreferenceEntry<unknown>>();
  const scope: PreferenceContext = {
    namespace,
    storage,
    usePreference<Value>(definition: PreferenceDefinition<Value>) {
      const key = `${namespace}:${encodeURIComponent(definition.key)}`;
      const existing = entries.get(key);
      if (existing && existing.definition !== definition) {
        throw new Error(`Preference ${key} has multiple definitions in the same scope.`);
      }
      const entry = existing as PreferenceEntry<Value> | undefined
        ?? createPreference(key, definition, definition.storage ?? storage);
      if (!existing) entries.set(key, entry as PreferenceEntry<unknown>);
      if (entry.restore) onMounted(entry.restore);
      return entry.preference;
    },
  };
  provide(preferenceContext, scope);
  return scope;
}

/** Use the nearest preference scope from a descendant's setup. */
export function usePreference<Value>(definition: PreferenceDefinition<Value>): Preference<Value> {
  const scope = inject(preferenceContext, undefined);
  if (!scope) throw new Error("usePreference requires an ancestor to call providePreferences.");
  return scope.usePreference(definition);
}
