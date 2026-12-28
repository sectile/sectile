import { createHighlighterCore, splitLines } from 'shiki/core'
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript'
import githubLight from 'shiki/themes/github-light.mjs'
import githubDark from 'shiki/themes/github-dark.mjs'
import type { ShikiTransformer } from 'shiki/types'
import type { CodeLanguage } from './code-language.ts'
import { trimTrailingCodeLines } from './code-line-normalization.ts'

const grammars = {
  css: () => import('shiki/langs/css.mjs'),
  json: () => import('shiki/langs/json.mjs'),
  shellscript: () => import('shiki/langs/shellscript.mjs'),
  typescript: () => import('shiki/langs/typescript.mjs'),
  vue: () => import('shiki/langs/vue.mjs'),
} satisfies Record<CodeLanguage, () => Promise<unknown>>
let highlighter: ReturnType<typeof createHighlighterCore> | undefined
const languageLoads = new Map<CodeLanguage, Promise<void>>()

function foldEnds(lines: readonly string[], language: CodeLanguage) {
  const ends = new Map<number, number>()
  const open: { number: number; indent: number }[] = []
  let previous: (typeof open)[number] | undefined
  let section: { number: number; tag: string } | undefined

  for (const [index, text] of lines.entries()) {
    if (!text.trim()) continue
    const number = index + 1
    const indent = text.match(/^[\t ]*/)?.[0].length ?? 0
    if (previous) {
      while (open.length && open[open.length - 1]!.indent >= indent) {
        ends.set(open.pop()!.number, previous.number)
      }
      if (previous.indent < indent) open.push(previous)
    }

    // Vue SFC sections may contain unindented source, notably <script setup>.
    if (language === 'vue') {
      if (section) {
        if (text.trimEnd() === `</${section.tag}>`) {
          if (previous && previous.number > section.number) ends.set(section.number, previous.number)
          section = undefined
        }
      } else {
        const tag = text.match(/^<(script|template|style)\b[^>]*>\s*$/)?.[1]
        if (tag && !text.trimEnd().endsWith('/>')) section = { number, tag }
      }
    }
    previous = { number, indent }
  }

  if (previous) {
    for (const line of open) ends.set(line.number, previous.number)
  }
  return ends
}

function internalLines(lines: readonly string[], language: CodeLanguage): ShikiTransformer {
  const ends = foldEnds(lines, language)
  return {
    pre(node) {
      node.properties.style = `--internal-code-line-width: ${String(lines.length).length}ch`
    },
    line(node, number) {
      const end = ends.get(number)
      node.children.unshift({
        type: 'element',
        tagName: 'span',
        properties: { class: 'internal-code-gutter' },
        children: [
          {
            type: 'element',
            tagName: 'span',
            properties: { class: 'internal-code-line-number', 'data-line-number': number, 'aria-hidden': 'true' },
            children: [],
          },
          ...(end === undefined ? [] : [{
            type: 'element' as const,
            tagName: 'button',
            properties: {
              type: 'button',
              class: 'internal-code-fold',
              'data-fold-start': number,
              'data-fold-end': end,
              'aria-label': `${number}–${end}행 접기`,
              'aria-expanded': 'true',
            },
            children: [],
          }]),
        ],
      })
      if (end !== undefined) {
        const count = end - number
        node.children.push({
          type: 'element',
          tagName: 'button',
          properties: {
            type: 'button',
            class: 'internal-code-fold-marker',
            hidden: true,
            tabIndex: -1,
            'data-label': `${count}줄 접힘`,
            'aria-label': `${number + 1}–${end}행 펼치기 (${count}줄)`,
          },
          children: [],
        })
      }
    },
  }
}

export async function highlightExampleCode(code: string, language: CodeLanguage = 'vue', gutter = false) {
  const engine = await (highlighter ??= createHighlighterCore({
    engine: createJavaScriptRegexEngine(),
    langs: [],
    themes: [githubLight, githubDark],
  }))
  let load = languageLoads.get(language)
  if (!load) {
    load = grammars[language]().then(module => engine.loadLanguage(module.default)).catch(error => {
      languageLoads.delete(language)
      throw error
    })
    languageLoads.set(language, load)
  }
  await load

  const source = trimTrailingCodeLines(code)
  const lines = gutter && language !== 'shellscript' ? splitLines(source).map(([text]) => text) : []
  return engine.codeToHtml(source, {
    lang: language,
    themes: { light: 'github-light', dark: 'github-dark' },
    defaultColor: false,
    // The orange of names in the light theme and the gray of comments in the dark one are below a contrast of 4.5:1 here.
    colorReplacements: { 'github-light': { '#e36209': '#bc4c00' }, 'github-dark': { '#6a737d': '#9198a1' } },
    transformers: lines.length > 1 ? [internalLines(lines, language)] : [],
  })
}
