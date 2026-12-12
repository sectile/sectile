import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

const css = await readFile(new URL('../src/styles/tabular.css', import.meta.url), 'utf8')

test('a cell that spans rows never takes the hover of one of its rows, in a table or a grid', () => {
  // Native rowspan and grid row spans both keep the plain surface.
  assert.match(css, /\[data-scope="data-table"\]\):where\(\[data-part="cell"\]\)\[rowspan\]:not\(\[rowspan="1"\]\) \{\s*background: var\(--opus-color-surface\);/)
  assert.match(css, /\[data-part="cell"\]\)\[data-row-span\] \{[^}]*background: var\(--opus-color-surface\);/)
})

test('the pointer on a merged cell highlights none of the rows it belongs to, striped or not', () => {
  const guard = ':has(> :is([data-row-span], [rowspan]:not([rowspan="1"])):hover)'
  assert.equal(css.split(guard).length - 1, 2)
})

test('a cell that spans columns keeps one row and shows that row state', () => {
  const rule = css.match(/\[data-part="cell"\]\)\[data-column-span\] \{[^}]*\}/)?.[0] ?? ''
  assert.doesNotMatch(rule, /background/)
})
