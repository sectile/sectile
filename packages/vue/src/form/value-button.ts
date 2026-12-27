import { watch, type ShallowRef } from 'vue'
import { useNextTickTask } from '../internal/scheduled-task.js'
import { useFormControl, type FormControlCapabilities, type FormControlParticipation, type FormControlRegistration } from './control.js'

/** A button whose text is the chosen value. */
export const valueButtonCapabilities = Object.freeze({
  id: true,
  describedBy: true,
  invalid: true,
  labelledBy: true,
  ownText: true,
}) satisfies FormControlCapabilities

export interface ValueButtonOwner {
  readonly formControl: FormControlRegistration
  readonly resetRevision: Readonly<ShallowRef<number>>
}

/**
 * Makes the button that opens a choice the control of its field. The button gets the focus, so the name, the message
 * and the state of the field belong to it and not to the element around it. `named` says that it has a name of its own.
 */
export function useValueButtonControl(owner: ValueButtonOwner, value: () => unknown, named: boolean): FormControlParticipation {
  const participation = useFormControl(named ? { ...owner.formControl, explicit: ['aria-labelledby'] } : owner.formControl)
  let baselinePending = false
  const valueTask = useNextTickTask(() => {
    participation.refreshValue?.(baselinePending ? 'baseline' : 'value')
    baselinePending = false
  })
  watch([value, owner.resetRevision], (current, previous) => {
    baselinePending ||= current[1] !== previous[1]
    valueTask.schedule()
  }, { flush: 'post' })
  return participation
}
