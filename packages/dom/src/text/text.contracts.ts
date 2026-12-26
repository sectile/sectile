import type { TextEvent, TextReplacement, TextSelectionInput } from '@sectile/core/text'

/** A text event as an input reports it. What an input method composes is told in the terms of the text itself. */
export type TextInput =
  | { readonly type: 'select'; readonly selection: TextSelectionInput }
  | ({
      readonly type: 'beforeinput'
      readonly inputType: string
      readonly data?: string | null
    } & Omit<TextReplacement, 'text'>)
  | ({ readonly type: 'input'; readonly inputType: string } & TextReplacement)
  | Extract<TextEvent, { readonly type: `composition-${string}` }>

export type TextElement = HTMLInputElement | HTMLTextAreaElement
