import { globSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { checkStyleSource } from '@sectile/opus/style-check'

// Documentation pages and examples may arrange components, but the library owns their default appearance.
const stylesheet = readFileSync(fileURLToPath(import.meta.resolve('@sectile/opus/styles.css')), 'utf8')
const componentAppearanceClasses = new Set([...stylesheet.matchAll(/\.(opus-[\w-]+)/g)].map(([, name]) => name!))

const root = fileURLToPath(new URL('..', import.meta.url))
const files = globSync(['app/**/*.{css,vue}', 'examples/**/*.{css,vue}'], { cwd: root })
const sources = files.map(file => ({ file, source: readFileSync(join(root, file), 'utf8') }))
const diagnostics = sources.flatMap(({ file, source }) => checkStyleSource(source, file, {
  library: true,
  componentAppearanceClasses,
}))

// A property that no one states makes its declaration invalid, so a renamed token would change the page without a word.
const stated = new Set([stylesheet, ...sources.map(({ source }) => source)]
  .flatMap(source => [...source.matchAll(/(--(?:opus|internal)-[\w-]+)['"]?\]?\s*:/g)].map(([, name]) => name!)))
for (const { file, source } of sources) {
  for (const { 1: name, index } of source.matchAll(/var\((--(?:opus|internal)-[\w-]+)\s*\)/g)) {
    if (stated.has(name!)) continue
    const before = source.slice(0, index).split('\n')
    diagnostics.push({
      file, line: before.length, column: before.at(-1)!.length + 1, rule: 'unknown-property',
      message: `${name} is stated nowhere. Use a token of the theme, or give the property a fallback.`,
    })
  }
}

for (const { file, line, column, rule, message } of diagnostics) {
  console.error(`${file}:${line}:${column} [${rule}] ${message}`)
}
if (diagnostics.length) process.exitCode = 1
else console.log(`Checked ${files.length} documentation CSS and Vue sources`)
