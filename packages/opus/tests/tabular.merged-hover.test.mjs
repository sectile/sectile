import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

const css = await readFile(new URL('../src/styles/tabular.css', import.meta.url), 'utf8')

// The group rules sit together at the end of the merged cell section: focus, hover (in the hover media query), then selected.
const start = css.indexOf('The group of a merged cell takes one state')
const end = css.indexOf('[data-column-span] {', start)
const section = css.slice(start, end)
const hoverStart = section.indexOf('@media (hover: hover)')
const selectedStart = section.lastIndexOf(':where(:is([data-scope="data-table"]')
const families = {
  focus: section.slice(section.indexOf('*/'), hoverStart),
  hover: section.slice(hoverStart, selectedStart),
  selected: section.slice(selectedStart),
}
const rules = source => Array.from(source.matchAll(/:where\(&:has\(> :is\(\[rowspan="(\d+)"\], \[data-row-span="\1"\]\)\):is\(([^{]*)\)\) \{\s*([^}]*)\}/g), match => ({
  span: Number(match[1]), reach: match[2], paint: match[3],
}))

test('a merged group takes one state when any row it covers is focused or hovered', () => {
  assert.ok(start > 0 && end > start, 'the group rules are in the merged cell section')
  const expected = { focus: ':focus-within', hover: ':hover' }
  for (const name of ['focus', 'hover']) {
    const found = rules(families[name])
    assert.deepEqual(found.map(rule => rule.span), [2, 3, 4, 5, 6], `${name} has a rule per span`)
    for (const { span, reach, paint } of found) {
      // The owner row and each of the N - 1 rows after it count, and each of them is painted with the merged cell.
      assert.equal(reach.split(expected[name]).length - 1, span, `${name} reaches ${span} rows for a span of ${span}`)
      assert.equal(paint.split(' {')[0].replace('[rowspan], [data-row-span]', 'owner').split(', ').length, span + 1, `${name} paints ${span} rows and the merged cell for a span of ${span}`)
    }
  }
})

test('a row the connection marks paints its merged group for any span, without a :has() of selection or cursor state', () => {
  assert.match(families.selected, /&\[data-span-active\]/)
  assert.match(families.selected, /& > :is\(\[rowspan\], \[data-row-span\]\)\[data-part="cell"\] \{ background: var\(--opus-color-accent-soft\)/)
  assert.doesNotMatch(css, /:has\([^)]*(?:data-current|aria-selected|data-selected|:checked)/)
  assert.doesNotMatch(families.focus + families.hover, /selection-control|data-current|aria-selected|data-span-active/)
  assert.ok(section.indexOf(families.selected) > section.indexOf(families.hover), 'selected comes last so it wins')
  assert.match(families.hover, /^@media \(hover: hover\)/)
  assert.doesNotMatch(families.focus + families.selected, /@media/)
})

test('a merged cell keeps the plain surface at rest and the pointer on it no longer excludes its row', () => {
  assert.match(css, /\[data-scope="data-table"\]\):where\(\[data-part="cell"\]\)\[rowspan\]:not\(\[rowspan="1"\]\) \{\s*background: var\(--opus-color-surface\);/)
  assert.match(css, /\[data-part="cell"\]\)\[data-row-span\] \{[^}]*background: var\(--opus-color-surface\);/)
  assert.doesNotMatch(css, /:has\(> :is\(\[data-row-span\], \[rowspan\]:not\(\[rowspan="1"\]\)\):hover\)/)
})

test('a cell that spans columns keeps one row and shows that row state', () => {
  const rule = css.match(/\[data-part="cell"\]\)\[data-column-span\] \{[^}]*\}/)?.[0] ?? ''
  assert.doesNotMatch(rule, /background/)
})
