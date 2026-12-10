import { computed, provide, type InjectionKey, type Ref } from "vue";
import type { ReorderInteractionChange, ReorderInteractionSnapshot } from "@sectile/vue/reorder";
import type { StateTransitionContext } from "../../component-transitions";

export type { ReorderInteractionSnapshot as ReorderInteraction } from "@sectile/vue/reorder";

export type ReorderInteractionTransitionContext<ID extends string = string> =
  StateTransitionContext<ReorderInteractionSnapshot<ID> | null, ReorderInteractionChange<ID>["type"]> & {
    readonly current: ReorderInteractionSnapshot<ID>;
    readonly detail?: { readonly accepted: boolean };
  };

export function observeReorderInteraction<ID extends string>(notify: (context: ReorderInteractionTransitionContext<ID>) => void) {
  let previous: ReorderInteractionSnapshot<ID> | null = null;
  return ({ type: reason, interaction: current, accepted }: ReorderInteractionChange<ID>) => {
    const context = { previous, current, reason, ...(accepted !== undefined && { detail: { accepted } }) };
    previous = current;
    notify(context);
  };
}

type SelectionContext = {
  selectable(id: string): boolean;
  selected(id: string): boolean;
  toggle(id: string): void;
  register(id: string, disabled: () => boolean): () => void;
};

export const reorderSelectionKey: InjectionKey<SelectionContext> = Symbol("reorder selection");

export function useReorderSelection<ID extends string>(options: {
  multiple: () => boolean;
  locked: () => boolean;
  contains: (id: ID) => boolean;
  selected: Ref<readonly ID[]>;
}) {
  const selected = computed(() => new Set<string>(options.selected.value));
  const registered = new Map<string, () => boolean>();

  function selectable(id: string) {
    return options.multiple() && !options.locked() && registered.get(id)?.() !== true;
  }

  provide(reorderSelectionKey, {
    selectable,
    selected: id => options.multiple() && selected.value.has(id),
    toggle: id => {
      if (!selectable(id) || !registered.has(id)) return;
      const value = id as ID;
      options.selected.value = selected.value.has(id)
        ? options.selected.value.filter(entry => entry !== value)
        : [...options.selected.value, value];
    },
    register: (id, disabled) => {
      registered.set(id, disabled);
      return () => { if (registered.get(id) === disabled) registered.delete(id); };
    },
  });

  return (primaryID: ID) => {
    if (!selected.value.has(primaryID) || !selectable(primaryID)) return;
    return [...new Set(options.selected.value)].filter(id => options.contains(id) && selectable(id));
  };
}
