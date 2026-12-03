import { computed, type Component } from "vue";
import type { StateTransitionContext } from "../../component-events";

export type HighlightEvents = {
  "change:highlightedValue": [context: StateTransitionContext<string | null, "highlight">];
};

export function createHighlightTransition() {
  let previous: string | null = null;
  function remember(value: string | null) {
    previous = value;
  }

  function change(current: string | null) {
    if (current === previous) return;
    const context = { previous, current, reason: "highlight" } as const;
    remember(current);
    return context;
  }

  function trackSlot<State extends { readonly highlightedValue: string | null }, Result>(render: (state: State) => Result) {
    return (state: State) => {
      // The root can initialize or reconcile the highlight without emitting.
      remember(state.highlightedValue);
      return render(state);
    };
  }

  return { route: ["onChange:highlightedValue", change] as const, change, remember, trackSlot };
}

export interface SelectionOption {
  /** Unique, non-empty value within the control. */
  value: string;
  label: string;
  icon?: Component;
  description?: string;
  disabled?: boolean;
}

export function useSelectionOptions(getOptions: () => readonly SelectionOption[]) {
  const values = computed(() => getOptions().map(({ value }) => value));
  const disabledValues = computed(() => getOptions().filter(({ disabled }) => disabled).map(({ value }) => value));
  return { values, disabledValues };
}
