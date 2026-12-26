import { inject, type AriaAttributes, type InjectionKey, type Ref } from 'vue'
import type { ControlSize } from '../shared/control.style'
import type { SelectionOption } from '../selection/selection-options'

export interface SelectOption extends SelectionOption {}

export interface SelectContext {
  uid: string
  triggerID: Readonly<Ref<string | undefined>>
  options: Readonly<Ref<readonly SelectOption[]>>
  textValue: Readonly<Ref<(value: string) => string>>
  aria: Readonly<Ref<{
    label?: string
    labelledby?: string
    describedby?: string
    invalid?: AriaAttributes['aria-invalid']
    errorMessage?: string
  }>>
  /** Absent unless the application chose one, so that the options keep their own height. */
  size: Readonly<Ref<ControlSize | undefined>>
  placeholder: Readonly<Ref<string>>
  readonly: Readonly<Ref<boolean>>
}

export const selectKey: InjectionKey<SelectContext> = Symbol('UISelect')

export function useSelectContext() {
  const context = inject(selectKey)
  if (!context) throw new Error('UISelect parts must be used inside UISelect.')
  return context
}
