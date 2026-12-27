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

test('rows and cells of every table take their state without a fade, before the rules that move a reordered part', () => {
  const still = css.indexOf(':where([data-part="row"], [data-part="cell"]) {\n    transition: none;')
  assert.ok(still > 0)
  assert.ok(still < css.indexOf('&:where([data-reorder-shift])'), 'the shift keeps its transition')
  const scopes = css.slice(css.lastIndexOf('*/', still), still)
  for (const scope of ['data-table', 'data-grid', 'data-tree-grid', 'grid', 'tree-grid']) assert.ok(scopes.includes(`[data-scope="${scope}"]`), scope)
})

test('the whole table stays unselectable and grabbing while a drag is in progress', () => {
  const body = rule(css, '&:where([data-reorder-active])')
  assert.match(body, /user-select: none;/)
  assert.match(body, /cursor: grabbing;/)
})

test('the dragged column is lifted over the others and the columns the gap passes slide aside by its width', () => {
  const lifted = rule(css, '&:where([data-reorder-lifted])')
  assert.match(lifted, /transform: translateX\(var\(--sectile-reorder-dx, 0px\)\);/)
  assert.match(lifted, /z-index: 5;/)
  assert.match(lifted, /transition: none;/)
  assert.match(rule(css, '&:where([data-reorder-shift])'), /transition: transform var\(--opus-motion-standard\)/)
  assert.match(rule(css, '&:where([data-reorder-shift="left"])'), /translateX\(calc\(-1 \* var\(--sectile-reorder-size, 0px\)\)\)/)
  assert.match(rule(css, '&:where([data-reorder-shift="right"])'), /translateX\(var\(--sectile-reorder-size, 0px\)\)/)
  assert.match(rule(css, '&:where([data-pinned][data-reorder-lifted])'), /position: sticky;/)
})

test('an open gap shows by the columns moving aside and the gap line remains, in the danger colour, for a refused move', () => {
  assert.match(reorder, /data-opus-reorder-source="pointer"/)
  assert.match(rule(css, '&:where([data-part="column-header"][data-reorder-drop][data-reorder-drop-allowed="false"])::before'), /content: "";/)
  assert.match(rule(css, '&:where([data-part="column-header"][data-reorder-drop-allowed="false"])::before'), /var\(--opus-color-danger-line\)/)
})

test('reordered items animate to a new position only in the drag preview, never when a reflow moves them', () => {
  const moveRules = [...reorder.matchAll(/([^{}]*\.opus-reorder-move)\s*\{([^}]*)\}/g)]
    .filter(([, , body]) => /transition:\s*transform/.test(body))
  assert.equal(moveRules.length, 1)
  assert.match(moveRules[0][1], /\.opus-reorder-group--projection\s*>\s*\.opus-reorder-move/)
})
