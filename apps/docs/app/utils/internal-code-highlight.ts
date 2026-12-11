import type { CodeLanguage } from './syntax-highlighting.ts'

export interface InternalCodeHighlight {
  code: string
  language: CodeLanguage
  gutter: boolean
  html: string
}

const cacheLimit = 96
const highlights = new Map<string, Promise<InternalCodeHighlight>>()

function retain(key: string, result: Promise<InternalCodeHighlight>) {
  highlights.delete(key)
  highlights.set(key, result)
  if (highlights.size > cacheLimit) highlights.delete(highlights.keys().next().value!)
}

export function rememberInternalCodeHighlight(highlight: InternalCodeHighlight) {
  const key = `${highlight.language}\0${highlight.gutter}\0${highlight.code}`
  if (!highlights.has(key)) retain(key, Promise.resolve(highlight))
}

export function prepareInternalCodeHighlight(code: string, language: CodeLanguage, gutter = false) {
  const key = `${language}\0${gutter}\0${code}`
  const cached = highlights.get(key)
  const result = cached ?? import('./syntax-highlighting.ts').then(async ({ highlightExampleCode }) => ({
    code,
    language,
    gutter,
    html: await highlightExampleCode(code, language, gutter),
  })).catch((error: unknown) => {
    if (highlights.get(key) === result) highlights.delete(key)
    throw error
  })
  retain(key, result)
  return result
}
