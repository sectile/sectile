import { computed, onScopeDispose, shallowRef } from "vue";

export interface ExampleRestore {
  model: "archived" | "removedIDs";
  delay?: number;
}

type ItemID = string | number;

export function useExampleRestore(options?: ExampleRestore) {
  const removed = shallowRef<readonly ItemID[]>([]);
  const pending = new Map<ItemID, ReturnType<typeof setTimeout>>();

  function update(next: readonly ItemID[]) {
    removed.value = next;
    for (const [id, timer] of pending) {
      if (next.includes(id)) continue;
      clearTimeout(timer);
      pending.delete(id);
    }
    for (const id of next) {
      if (pending.has(id)) continue;
      pending.set(id, setTimeout(() => {
        pending.delete(id);
        removed.value = removed.value.filter(item => item !== id);
      }, options?.delay ?? 5000));
    }
  }

  onScopeDispose(() => {
    for (const timer of pending.values()) clearTimeout(timer);
    pending.clear();
  });

  return computed<Record<string, unknown>>(() => {
    if (!options) return {};
    if (options.model === "archived") return {
      archived: removed.value.length > 0,
      "onUpdate:archived": (archived: boolean) => update(archived ? [0] : []),
    };
    return { removedIDs: removed.value, "onUpdate:removedIDs": update };
  });
}
