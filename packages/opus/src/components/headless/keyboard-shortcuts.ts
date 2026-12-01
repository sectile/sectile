import { computed, toValue, watchEffect, type MaybeRefOrGetter } from "vue";

export interface ShortcutOptions {
  handler(event: KeyboardEvent): void;
  enabled?: MaybeRefOrGetter<boolean>;
  /** By default, focused inputs and editable content keep their usual keys. */
  allowInEditable?: boolean;
  /** A matched shortcut prevents the browser default unless this is false. */
  preventDefault?: boolean;
  /** By default, holding the key does not repeat the action. */
  repeat?: boolean;
}

export type Shortcuts = Readonly<Record<string, ShortcutOptions | ShortcutOptions["handler"] | false | null | undefined>>;

export interface ShortcutsOptions {
  /** Listen on the document by default. A target ref limits shortcuts to its element and descendants. */
  target?: MaybeRefOrGetter<HTMLElement | Document | Window | null | undefined>;
}

const handledKeydowns = new WeakSet<Event>();
const modifierNames = new Set(["alt", "ctrl", "meta", "mod", "shift"]);

function parseShortcut(shortcut: string) {
  const parts = shortcut.toLowerCase().split("+").map(part => part.trim());
  const key = parts.pop();
  const modifiers = new Set(parts.map(part => part === "control" ? "ctrl" : part));
  const mod = modifiers.has("mod");
  if (!key || /\s/.test(key) || modifiers.size !== parts.length || parts.some(part => !modifierNames.has(part) && part !== "control")
    || mod && (modifiers.has("ctrl") || modifiers.has("meta"))) {
    throw new TypeError(`Invalid keyboard shortcut: ${shortcut}`);
  }

  return {
    key: key === "space" ? " " : key === "plus" ? "+" : key,
    alt: modifiers.has("alt"),
    ctrl: modifiers.has("ctrl"),
    meta: modifiers.has("meta"),
    shift: modifiers.has("shift"),
    mod,
  };
}

function isEditable(event: KeyboardEvent) {
  return event.composedPath().some(target => {
    if (!("matches" in target)) return false;
    const element = target as HTMLElement;
    return element.isContentEditable || element.matches('input, textarea, select, [role="textbox"], [role="searchbox"]');
  });
}

/**
 * Register case-insensitive key combinations such as `Mod+K` (Ctrl or Meta).
 * An inner element handles a matching shortcut before the document listener.
 * The active Vue scope releases the listener. The return value stops it early.
 */
export function useShortcuts(shortcuts: MaybeRefOrGetter<Shortcuts>, { target }: ShortcutsOptions = {}): () => void {
  if (typeof document === "undefined") return () => {};

  const bindings = computed(() => Object.entries(toValue(shortcuts)).flatMap(([shortcut, options]) => {
    if (!options) return [];
    const binding: ShortcutOptions = typeof options === "function" ? { handler: options } : options;
    return [{ ...parseShortcut(shortcut), binding }];
  }));

  const onKeydown: EventListener = input => {
    if (!("getModifierState" in input) || input.defaultPrevented || handledKeydowns.has(input)) return;
    const event = input as KeyboardEvent;
    if (event.isComposing || event.key === "Process" || event.getModifierState("AltGraph")) return;

    const key = event.key.toLowerCase();
    for (const shortcut of bindings.value) {
      if (shortcut.key !== key || shortcut.alt !== event.altKey || shortcut.shift !== event.shiftKey) continue;
      const modifiersMatch = shortcut.mod
        ? event.ctrlKey !== event.metaKey
        : shortcut.ctrl === event.ctrlKey && shortcut.meta === event.metaKey;
      if (!modifiersMatch) continue;

      const { binding } = shortcut;
      if (toValue(binding.enabled) === false || !binding.allowInEditable && isEditable(event)) continue;

      handledKeydowns.add(event);
      if (binding.preventDefault !== false) event.preventDefault();
      if (!event.repeat || binding.repeat) binding.handler(event);
      return;
    }
  };

  return watchEffect(onCleanup => {
    const element = target === undefined ? document : toValue(target);
    if (!element) return;
    element.addEventListener("keydown", onKeydown);
    onCleanup(() => element.removeEventListener("keydown", onKeydown));
  }, { flush: "post" });
}
