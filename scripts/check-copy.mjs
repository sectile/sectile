#!/usr/bin/env node
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

// Opus user-facing copy separates titles, states, and values with structure, not a middle dot.
export const copyScopes = ['packages/opus', 'apps/docs']
// The documentation tree is prose: only Markdown outside fenced blocks and inline code is checked, because a literal
// in code (a unit separator, a format literal, a sample string) is behavior, not copy.
export const proseScopes = ['docs']
const markdownFile = /\.mdx?$/iu
const fenceLine = /^ {0,3}(`{3,}|~{3,})/u
const inlineCode = /(`+)(?!`).*?(?<!`)\1(?!`)/gu
const textFile = /\.(?:[cm]?[jt]sx?|vue|mdx?|mdc|html?|css|svg|jsonc?|ya?ml|toml|txt)$/iu
const middleDot = String.fromCodePoint(0x00b7)
const encodedMiddleDot = /&(?:middot|centerdot);|&#(?:0*183(?!\d)|x0*b7(?![\da-f]));?|\\(?:u(?:00b7|\{0*b7\})|xb7)/iu
const cssMiddleDot = /\\0{0,4}b7(?![\da-f])/iu

/** Return the 1-based lines of one text file that contain a literal or encoded middle dot. */
export function middleDotLines(path, content) {
  if (!textFile.test(path)) return []
  const lines = []
  for (const [index, line] of content.split('\n').entries()) {
    if (line.includes(middleDot) || encodedMiddleDot.test(line) || (path.endsWith('.css') && cssMiddleDot.test(line))) lines.push(index + 1)
  }
  return lines
}

/** Return the 1-based lines of one Markdown file whose prose, outside fenced blocks and inline code, contains a middle dot. */
export function proseMiddleDotLines(path, content) {
  if (!markdownFile.test(path)) return []
  let fence
  const prose = content.split('\n').map((line) => {
    const marker = fenceLine.exec(line)?.[1]
    if (fence === undefined) {
      if (marker === undefined) return line.replace(inlineCode, '')
      fence = marker
      return ''
    }
    if (marker !== undefined && marker[0] === fence[0] && marker.length >= fence.length && line.trim() === marker) fence = undefined
    return ''
  })
  return middleDotLines(path, prose.join('\n'))
}

function trackedPaths(root, scopes) {
  return execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', ...scopes], {
    cwd: root,
    encoding: 'utf8',
  }).split('\0').filter(Boolean)
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const root = resolve(import.meta.dirname, '..')
  const failures = []
  for (const [scopes, lines] of [[copyScopes, middleDotLines], [proseScopes, proseMiddleDotLines]]) {
    for (const path of new Set(trackedPaths(root, scopes))) {
      let content
      try {
        content = readFileSync(resolve(root, path), 'utf8')
      } catch (error) {
        if (error.code === 'ENOENT') continue
        throw error
      }
      for (const line of lines(path, content)) failures.push(`${path}:${line}`)
    }
  }
  if (failures.length > 0) {
    process.stderr.write(`${failures.join('\n')}\nMiddle dots (U+00B7) blur the hierarchy of titles, states, and values. Split distinct information into titles, badges, or lists; within a sentence, use conjunctions or commas.\n`)
    process.exitCode = 1
  }
}
