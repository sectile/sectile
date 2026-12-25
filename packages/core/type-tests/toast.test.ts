import {
  createToastController, createToastState, getToastInputs, synchronizeToastState,
  type ToastController, type ToastInput, type ToastState,
} from '@sectile/core/toast'

const state = createToastState<'saved' | 'failed'>({ items: [{ id: 'saved', title: 'Saved' }] })
const inputs: readonly ToastInput<'saved' | 'failed'>[] = getToastInputs(state.items)
// @ts-expect-error Public input projection is immutable and does not expose countdown progress.
inputs[0]!.remainingMs
// @ts-expect-error The projected identity domain cannot widen to unrelated numeric IDs.
const numericInputs: readonly ToastInput<number>[] = inputs
void numericInputs
// A list that the control told can be given back as it is.
const listed: readonly ToastInput<'saved' | 'failed'>[] = state.items
const synchronized = synchronizeToastState(state, [...listed, { id: 'failed', title: 'Failed', durationMs: null }])
if (synchronized.ok) {
  const result: ToastState<'saved' | 'failed'> = synchronized.value.state
  void result
}
// @ts-expect-error A list of the application does not widen the previous state's identity domain.
synchronizeToastState(state, [{ id: 'foreign', title: 'Foreign' }])
const numeric = createToastState<1 | 2>({ items: [{ id: 1, title: 'One' }] })
synchronizeToastState(numeric, [{ id: 2, title: 'Two' }])
// @ts-expect-error Numeric domains remain numeric and bounded.
synchronizeToastState(numeric, [{ id: '2', title: 'String' }])

declare const host: Parameters<typeof createToastController<'saved' | 'failed', string, never>>[1]
const created = createToastController<'saved' | 'failed', string, never>({
  items: [{ id: 'saved', title: 'Saved' }],
  onItemsChange: (items) => { const [first] = items; first?.remainingMs satisfies number | null | undefined },
  onDismiss: (id, reason) => { [id, reason] satisfies ['saved' | 'failed', 'manual' | 'timeout' | 'overflow'] },
}, host)
if (created.ok) {
  const controller: ToastController<'saved' | 'failed', string, never> = created.value
  controller.handleEvent({ type: 'pause-for', reason: 'hover' })
  controller.syncControlledValues({ items: listed })
  controller.configure({ maxVisible: 2 }, { items: [] })
  // @ts-expect-error Only the three reasons make toasts wait for a while.
  controller.handleEvent({ type: 'pause-for', reason: 'tired' })
  // @ts-expect-error An event names a toast of this list.
  controller.handleEvent({ type: 'dismiss', id: 'other' })
}
// @ts-expect-error Portable component operations belong to their focused subpath.
import { synchronizeToastState as rootSynchronize } from '@sectile/core'
void rootSynchronize
