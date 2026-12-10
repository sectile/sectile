import type { PlaygroundCodeHighlight } from "./playground-code-highlight";

export type ExampleSource = string | (() => Promise<string | undefined>);

export interface ExamplePresentation {
  id: string;
  title: string;
  description?: string;
  source?: ExampleSource;
  wide?: boolean;
  timeline?: readonly string[];
}

export interface ExampleSourceFile extends Readonly<PlaygroundCodeHighlight> {
  /** Relative file path shown in the example's file tree. */
  readonly path: string;
}
