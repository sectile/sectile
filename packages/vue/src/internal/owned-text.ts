/** What an owner holds of a text that a person types, with what the modifiers of its `v-model` make of it. */
import { computed } from 'vue'
import { useControlledStateInvariant } from './controlled-state.js'
import type { OwnedValue } from './composite-control.js'

/** Vue itself does it to a text that a component tells of. */
export interface TextModelModifiers {
  readonly trim?: boolean
  readonly number?: boolean
}

export interface OwnedText {
  /** The text that stands for the value of the owner while `typed` is in the field. Undefined without an owner. */
  show(typed: string | undefined): string | undefined
  /** Has the next text show as the modifiers leave it, since a person is done with this one. */
  finish(): void
}

/**
 * A text that a person typed stays in a field in use while the value is what the modifiers make of it: they also take
 * away what is only on its way, such as a space before the next word or a decimal point before its digits.
 */
export function ownedText(
  read: () => string | number | undefined,
  modifiers: () => TextModelModifiers | undefined,
  element: () => HTMLElement | null | undefined,
): OwnedText {
  let finished = false
  return {
    show: (typed) => {
      const value = read(), { trim, number } = modifiers() ?? {}, kept = !finished
      finished = false
      if (value === undefined) return undefined
      const text = String(value)
      if (typed === undefined || typed === text || !kept || element()?.matches(':focus') !== true) return text
      return (trim === true && typed.trim() === text) || (number === true && String(Number.parseFloat(typed)) === text) ? typed : text
    },
    finish: () => { finished = true },
  }
}

interface OwnedTextValueOptions<State> {
  /** The component and the prop that holds the text, for the warning about an owner that comes or goes. */
  readonly name: readonly [component: string, prop: string]
  readonly read: () => string | undefined
  readonly modifiers: () => Pick<TextModelModifiers, 'trim'> | undefined
  readonly element: () => HTMLElement | undefined
  readonly initial: string
  readonly kept: (state: State) => string
  readonly tell: (text: string) => void
  /** Has the control take what its owner holds, also when that did not change. */
  readonly awaitAnswer: () => void
}

/** The text of a control that keeps neither the caret nor the composition in it. */
export function ownedTextValue<State, Configuration>(
  { name: [component, prop], read, modifiers, element, initial, kept, tell, awaitAnswer }: OwnedTextValueOptions<State>,
): OwnedValue<State, Configuration, string> & Pick<OwnedText, 'finish'> {
  const owned = ownedText(read, modifiers, element), trims = (): boolean => modifiers()?.trim === true
  let heard: string | undefined
  return {
    controlled: useControlledStateInvariant(component, prop, read), source: computed(read),
    take: ({ state }) => {
      const typed = state === null ? undefined : heard ?? kept(state)
      heard = undefined
      return owned.show(typed) ?? (state === null ? initial : undefined)
    },
    hear: (text) => {
      heard = text
      tell(text)
      // The owner may hold the same as before while the text is another.
      if (trims()) awaitAnswer()
    },
    finish: () => {
      if (!trims()) return
      owned.finish()
      awaitAnswer()
    },
  }
}
