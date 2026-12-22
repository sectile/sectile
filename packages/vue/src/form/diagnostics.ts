export type FormCompositionDiagnosticCode =
  | 'invalid-field-path'
  | 'multiple-controls'
  | 'unmounted-control'
  | 'missing-native-target'
  | 'multiple-native-controls'
  | 'invalid-submission-path'

/** Developer-facing details for a mounted FormField that could not compose its control. */
export interface FormCompositionDiagnostic {
  readonly code: FormCompositionDiagnosticCode
  readonly fieldID: string
  readonly message: string
}
