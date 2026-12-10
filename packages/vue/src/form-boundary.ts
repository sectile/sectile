/** Independent content retains the Form root and establishes fresh field ownership. */
import { provideFormBoundary as provideBoundary } from './form/form.context.js'
// Keep this optional-domain-free entry's declarations independent of Form state contracts.
export const provideFormBoundary: () => void = provideBoundary
export {
  useFormFieldDefaults, provideFormControlReset, inheritFormComponentMetadata,
  type FormFieldDefaults, type FormComponentMetadata, type FormLabelMode,
} from './form/control.js'
