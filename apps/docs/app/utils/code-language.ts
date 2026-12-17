// Code blocks read a file's language without loading the highlighter, which loads only when code needs highlighting.
export type CodeLanguage = 'css' | 'json' | 'shellscript' | 'typescript' | 'vue'

const extensionLanguages: Readonly<Record<string, CodeLanguage>> = {
  css: 'css',
  json: 'json',
  sh: 'shellscript',
  ts: 'typescript',
  vue: 'vue',
}

/** The grammar a file name's extension selects, or undefined for an extension without one. */
export function codeLanguageOf(filename: string): CodeLanguage | undefined {
  const dot = filename.lastIndexOf('.')
  return dot < 0 ? undefined : extensionLanguages[filename.slice(dot + 1)]
}
