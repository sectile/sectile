import type { TextField } from '@sectile/vue/text'
import type { TemplateRef } from 'vue'

/** What the text field exposes through its template ref. */
export interface TextFieldExpose {
  control: TemplateRef<InstanceType<typeof TextField>>
  readonly element: HTMLInputElement | HTMLTextAreaElement | undefined
  focus(options?: FocusOptions): void
}

/** What the password field exposes through its template ref. */
export interface InputFieldExpose {
  readonly element: HTMLInputElement | undefined
  focus(options?: FocusOptions): void
}

/** What the email, URL, tel and search fields expose through their template ref. */
export interface ClearableInputFieldExpose extends InputFieldExpose {
  /** Empty the field; false while it is disabled, read-only or unavailable. */
  clear(): boolean
}
