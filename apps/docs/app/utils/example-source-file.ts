import type { InternalCodeHighlight } from './internal-code-highlight'

export type ExampleSource = string | (() => Promise<string | undefined>)

export interface ExamplePresentation {
  id: string
  title: string
  description?: string
  source?: ExampleSource
  wide?: boolean
  /** The example takes a `step` that playback advances without end and reports its state through `v-model:label`. */
  timeline?: boolean
}

export interface ExampleSourceFile extends Readonly<InternalCodeHighlight> {
  /** Relative file path shown in the example's file tree. */
  readonly path: string
}
