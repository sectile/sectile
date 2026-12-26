/** What checkboxes, switches, toggle buttons and disclosures share: one value, and one controller for the life of the component. */
import { shallowRef, watch, type ShallowRef } from 'vue'
import type { Result } from '@sectile/core'
import type { InteractionState, InteractionStateInput } from '@sectile/core/interaction'
import type { RevisionResult, RevisionSnapshot } from '@sectile/core/revision'
import { expect } from './collection.js'
import { useControlledStateInvariant } from './controlled-state.js'

interface ValueController<State, Event, Value> {
  getSnapshot(): RevisionSnapshot<State>
  follow(listener: () => void): () => void
  handleEvent(event: Event): RevisionResult<State, unknown>
  syncControlledValue(value: Value): Result<unknown>
  syncInteraction(interaction: InteractionStateInput): Result<unknown>
}

export interface ValueControlOptions<State, Event, Value> {
  /** The component and the prop that holds the value, for the warning about an owner that comes or goes. */
  readonly name: readonly [component: string, prop: string]
  /** The value that the owner holds, or undefined for a control that keeps it itself. */
  readonly read: () => Value | undefined
  readonly initial: Value
  readonly flags: () => { readonly disabled: boolean; readonly readonly: boolean }
  /** Makes a controller around the value of its owner, or one that keeps the value it starts with. */
  readonly create: (value: Value, controlled: boolean, interaction: InteractionState) => Result<ValueController<State, Event, Value>>
}

export interface ValueControl<State, Event> {
  readonly state: Readonly<ShallowRef<State>>
  readonly send: (event: Event) => void
  /** Returns to the first value, of which the application does not hear. A value that its owner holds stays with the owner. */
  readonly reset: () => void
}

export function useValueControl<State, Event, Value>(
  { name: [component, prop], read, initial, flags, create }: ValueControlOptions<State, Event, Value>,
): ValueControl<State, Event> {
  const controlled = useControlledStateInvariant(component, prop, read)
  const interaction = (): InteractionState => {
    const { disabled, readonly: readOnly } = flags()
    return { disabled, readOnly }
  }
  const start = (): ValueController<State, Event, Value> => {
    const next = expect(create(controlled ? read() as Value : initial, controlled, interaction()))
    // A new state shows before the application hears of it.
    next.follow(() => { state.value = next.getSnapshot().state })
    return next
  }
  let controller = start()
  const state = shallowRef(controller.getSnapshot().state) as ShallowRef<State>

  watch(read, (value) => { if (controlled && value !== undefined) expect(controller.syncControlledValue(value)) })
  watch([() => flags().disabled, () => flags().readonly], () => { expect(controller.syncInteraction(interaction())) })
  return {
    state,
    send: (event) => { controller.handleEvent(event) },
    reset: () => {
      controller = start()
      state.value = controller.getSnapshot().state
    },
  }
}
