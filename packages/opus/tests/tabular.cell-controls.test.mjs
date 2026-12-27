import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

const css = await readFile(new URL('../src/styles/tabular.css', import.meta.url), 'utf8')

test('an Opus control in a body cell takes the room the cell leaves, never less than the smallest control', () => {
  const rule = css.match(/\[data-part="cell"\] \[data-opus-control-size\] \{([^}]*)\}/)?.[1] ?? ''
  // The row's own height, padding and line decide it, so a compact table shrinks its controls with its rows.
  assert.match(rule, /--opus-control-size-height: max\(var\(--opus-control-height-xs\), calc\(var\(--opus-tabular-cell-height\) - 2 \* var\(--opus-tabular-cell-padding-block\) - 1px\)\);/)
  assert.match(rule, /--opus-control-size-padding-block: 0px;/)
})
