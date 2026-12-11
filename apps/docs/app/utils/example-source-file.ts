import type { InternalCodeHighlight } from './internal-code-highlight'

export type ExampleSource = string | (() => Promise<string | undefined>)

export interface ExamplePresentation {
  id: string
  title: string
  description?: string
  source?: ExampleSource
  wide?: boolean
  timeline?: readonly string[]
}

export interface ExampleSourceFile extends Readonly<InternalCodeHighlight> {
  /** Relative file path shown in the example's file tree. */
  readonly path: string
}
