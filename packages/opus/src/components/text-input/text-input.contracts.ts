import type { TextField } from '@sectile/vue/text'
import type { TemplateRef } from 'vue'

/**
 * The element types `Input` accepts. Each is a plain text control that Opus styles and the application
 * fills with text. Numbers belong to `NumberField` and dates and times to the temporal fields, which parse,
 * format and pick with Sectile instead of the browser's spinner and calendar.
 */
export type InputType = 'text' | 'search' | 'email' | 'url' | 'tel' | 'password'

export interface InputExpose {
  control: TemplateRef<InstanceType<typeof TextField>>
  readonly element: HTMLInputElement | HTMLTextAreaElement | undefined
  focus(options?: FocusOptions): void
}

const INPUT_TYPES: ReadonlySet<string> = new Set<InputType>(['text', 'search', 'email', 'url', 'tel', 'password'])

/** The type `Input` renders for a requested one: the request when it is a text type, otherwise `text`. */
export function resolveInputType(type: string | undefined): InputType | undefined {
  return type === undefined || INPUT_TYPES.has(type) ? type as InputType | undefined : 'text'
}
