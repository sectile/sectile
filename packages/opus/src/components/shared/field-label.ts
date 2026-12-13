import { inject, provide, type InjectionKey } from 'vue'

const fieldLabelKey: InjectionKey<() => string | undefined> = Symbol('OpusFormFieldLabel')

/**
 * Share the text of a field's `label` prop with the controls inside it. Vue's FormLabel holds slot content, not a
 * string, so a control that names a part after its field (the reveal button of a password field) reads it here.
 */
export function provideFormFieldLabel(read: () => string | undefined): void {
  provide(fieldLabelKey, read)
}

/** The label text of the enclosing field, or undefined outside one or when its label is slot content. */
export function useFormFieldLabel(): () => string | undefined {
  return inject(fieldLabelKey, () => undefined)
}
