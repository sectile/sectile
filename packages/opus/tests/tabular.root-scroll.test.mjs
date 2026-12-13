import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { parse } from 'postcss'

const css = process.env.SECTILE_TABULAR_CSS ?? new URL('../src/styles/tabular.css', import.meta.url)
const root = parse(await readFile(css, 'utf8'))

// Every top-level rule inside the layer, in source order.
function rules() {
  const found = []
  root.walkRules(rule => found.push(rule))
  return found
}

function declares(rule, property, value) {
  return rule.nodes.some(node => node.type === 'decl' && node.prop === property && (value === undefined || node.value === value))
}

test('a grid root scrolls its own inline axis so a clipped cell can be scrolled into view', () => {
  const all = rules()
  const scrolling = all.findIndex(rule => declares(rule, 'overflow-x', 'auto') && rule.selector.includes('"data-grid"') && rule.selector.includes('"data-tree-grid"'))
  assert.ok(scrolling >= 0, 'a rule lets the DataGrid and DataTreeGrid root scroll inline')
  assert.doesNotMatch(all[scrolling].selector, /"data-table"/, 'a native table has no scrollable root')
})

test('the grid root scroll rule stays below a scroll region in specificity and above it in source order', () => {
  const all = rules()
  const scrolling = all.findIndex(rule => declares(rule, 'overflow-x', 'auto') && rule.selector.includes('"data-tree-grid"'))
  const region = all.findIndex(rule => rule.selector.includes('[data-opus-tabular-scroll]') && rule.selector.includes('> :where([data-part="root"])') && declares(rule, 'overflow', 'visible'))
  assert.ok(scrolling >= 0 && region >= 0)
  assert.ok(scrolling < region, 'the scroll region rule wins the tie by coming later')
  // Outside `:where()` the selector would outrank the region rule and give a region two scrollers.
  assert.equal(all[scrolling].selector.replaceAll(/:where\([^)]*\)/g, ''), '')
})
