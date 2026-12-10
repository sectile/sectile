import { useFormControl as useSectileFormControl, type FormControlRegistration } from '@sectile/vue/form'
import type { FormFieldDefaults } from '@sectile/vue/form-boundary'
import { computed } from 'vue'
import { useInputState } from '../shared/control.attributes'

export type {
  FormControlRegistration,
  FormSubmissionRegistration,
} from '@sectile/vue/form'

export type { FormFieldDefaults as FormControlFlags } from '@sectile/vue/form-boundary'

export function useFormControl(registration: FormControlRegistration, flags: { readonly [Key in keyof FormFieldDefaults]?: FormFieldDefaults[Key] | undefined } = {}) {
  const { disabled, readonly, required } = useInputState(flags)
  return {
    ...useSectileFormControl(registration),
    flags: computed(() => ({ disabled: disabled.value, readonly: readonly.value, required: required.value })),
  }
}
