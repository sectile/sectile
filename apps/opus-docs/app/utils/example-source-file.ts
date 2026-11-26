import type { CodeLanguage } from "./highlight-example-code";

export type ExampleSource = string | (() => Promise<string | undefined>);

export interface ExamplePresentation {
  id: string;
  title: string;
  description?: string;
  source?: ExampleSource;
  wide?: boolean;
}

export interface ExampleSourceFile {
  /** Relative file path shown in the example's file tree. */
  readonly path: string;
  readonly code: string;
  readonly language: CodeLanguage;
}
