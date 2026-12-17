import type { InternalCodeHighlight } from './internal-code-highlight'

/** The code of an example: one highlighted file, or the files it is shown with, loaded when the code is opened. */
export type ExampleSource = string | (() => Promise<string | readonly ExampleSourceFile[] | undefined>)

export interface ExamplePresentation {
  id: string
  title: string
  description?: string
  source?: ExampleSource
  wide?: boolean
  /** The widest the preview content may grow, for content that would otherwise stretch across the frame. */
  previewInlineSize?: string
  /** The example takes a `step` that playback advances without end and reports its state through `v-model:label`. */
  timeline?: boolean
}

export interface ExampleSourceFile extends Readonly<InternalCodeHighlight> {
  /** Relative file path shown in the example's file tree. */
  readonly path: string
}
