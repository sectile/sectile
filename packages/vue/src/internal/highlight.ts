/** The highlight of a control, which is the item where the person is. Every control that has one names and gives it alike. */
import { watch, type PropType } from 'vue'
import { useControlledStateInvariant } from './controlled-state.js'

export interface HighlightProps {
  /**
   * The item where the person is, for `v-model:highlighted-value`, or null for none. One that is not there yet shows as
   * none until it comes, and one that leaves is replaced with a proposal.
   */
  readonly highlightedValue?: string | null
  /** The item where the person starts, or null for none. By default that is the chosen item, or the first one. */
  readonly defaultHighlightedValue?: string | null
}

export const highlightProps = {
  highlightedValue: { type: String as PropType<string | null>, default: undefined },
  defaultHighlightedValue: { type: String as PropType<string | null>, default: undefined },
}

export const highlightEmits = {
  'update:highlightedValue': (_value: string | null): boolean => true,
}

export interface OwnedHighlight {
  /** Whether the application holds the highlight. A control that holds it itself starts from `initial`. */
  readonly controlled: boolean
  readonly initial: string | null | undefined
  /** What the application names now. It may not be there. */
  held(): string | null
  /** Asks the owner to take another item, or tells it of the one that the control took. */
  tell(id: string | null): void
  /** Asks the owner to take the item where a visit starts, unless the highlight is there. */
  rest(id: string | null): void
}

export function useOwnedHighlight(
  component: string,
  props: { readonly highlightedValue?: string | null | undefined; readonly defaultHighlightedValue?: string | null | undefined },
  tell: (id: string | null) => void,
): OwnedHighlight {
  const controlled = useControlledStateInvariant(component, 'highlightedValue', () => props.highlightedValue)
  const held = (): string | null => props.highlightedValue ?? null
  return {
    controlled, held, tell,
    initial: props.defaultHighlightedValue,
    rest: (id) => { if (controlled && held() !== id) tell(id) },
  }
}

/** Which items there are now, and which there were before they changed. */
export interface HighlightItems {
  has(id: string): boolean
  had(id: string): boolean
}

/**
 * What a control shows of the highlight that its owner holds once the items changed. An item that is there keeps it,
 * also one that nobody can use for now. One that left passes it on to `replacement`, of which the owner has to hear.
 * One that has not come yet shows as none and stays with the owner.
 */
export function followHighlight(
  id: string | null, items: HighlightItems, replacement: string | null,
): { readonly current: string | null; readonly left: boolean } {
  const left = id !== null && !items.has(id) && items.had(id)
  return { current: left ? replacement : id !== null && items.has(id) ? id : null, left }
}

/**
 * A closed popup shows its value, so the highlight goes back there for the next visit. Core does that when a person
 * closes it; `rest` also does it when the application closes it, gives another value or takes the highlighted item away.
 */
export function useRestingHighlight<Items>(options: {
  readonly highlight: OwnedHighlight
  readonly open: () => boolean
  readonly value: () => string | null
  readonly items: () => Items
  readonly has: (items: Items, id: string) => boolean
}, rest: () => void): void {
  const { highlight, open, value, has } = options
  watch([open, value, options.items] as const, ([shown, chosen, items], [wasShown, previousChosen, previousItems]) => {
    if (shown) return
    const id = highlight.held()
    if (wasShown || chosen !== previousChosen || (id !== null && has(previousItems, id) && !has(items, id))) rest()
  })
}
