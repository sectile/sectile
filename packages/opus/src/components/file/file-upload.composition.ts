import { compositeControlCapabilities, provideFormControlOwner, useFormControl } from '@sectile/vue/form'

/**
 * Let an enclosing form field name, describe and focus an upload group. Transfer state is not form
 * data, so the group submits nothing and its internal file picker never becomes the field's control.
 */
export function useFileUploadField(root: () => HTMLElement | null) {
  const { controlProps } = useFormControl({
    element: root,
    focusTarget: () => root()?.querySelector<HTMLElement>('button:not(:disabled)') ?? root(),
    labelMode: 'labelledby',
    capabilities: compositeControlCapabilities,
    // The group role supports neither property; the upload states its own disabled and read-only text.
    explicit: ['aria-required', 'aria-readonly'],
  })
  provideFormControlOwner()
  return controlProps
}
