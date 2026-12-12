import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

const css = await readFile(new URL('../src/styles/tabular.css', import.meta.url), 'utf8')
const reorder = await readFile(new URL('../src/styles/reorder.css', import.meta.url), 'utf8')
const rule = (source, selector) => source.match(new RegExp(`${selector.replace(/[[\]().*+?^${}|"]/g, '\\$&')}\\s*\\{([^}]*)\\}`))?.[1] ?? ''

test('a movable header grabs, never selects its text and leaves vertical panning to the page', () => {
  const body = rule(css, '&:where([data-part="column-header"][aria-keyshortcuts])')
  assert.match(body, /cursor: grab;/)
  assert.match(body, /user-select: none;/)
  assert.match(body, /touch-action: pan-y pinch-zoom;/)
})

test('the whole table stays unselectable and grabbing while a drag is in progress', () => {
  const body = rule(css, '&:where([data-reorder-active])')
  assert.match(body, /user-select: none;/)
  assert.match(body, /cursor: grabbing;/)
})

test('the dragged header is the dashed, faded source of Opus Reorder and the gap line turns danger when blocked', () => {
  // The numbers come from the Reorder source rule, so the two stay one look.
  assert.match(rule(reorder, ':where([data-opus-reorder-source="pointer"])'), /opacity: 0\.34;/)
  const source = rule(css, '&:where([data-part="column-header"][data-reorder-source="pointer"])')
  assert.match(source, /outline: 1px dashed/)
  assert.match(source, /opacity: 0\.34;/)
  assert.match(rule(css, '&:where([data-part="column-header"][data-reorder-drop-allowed="false"])::before'), /var\(--opus-color-danger\)/)
})
