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
  focus: section.slice(0, hoverStart),
  hover: section.slice(hoverStart, selectedStart),
  selected: section.slice(selectedStart),
}
const rules = source => Array.from(source.matchAll(/:where\(&:has\(> :is\(\[rowspan="(\d+)"\], \[data-row-span="\1"\]\)\):is\(([^{]*)\)\) \{\s*([^}]*)\}/g), match => ({
  span: Number(match[1]), reach: match[2], paint: match[3],
}))

test('a merged group takes one state when any row it covers is focused, hovered, selected or holds the cursor', () => {
  assert.ok(start > 0 && end > start, 'the group rules are in the merged cell section')
  const expected = { focus: ':focus-within', hover: ':hover', selected: '[aria-selected="true"]' }
  for (const [name, source] of Object.entries(families)) {
    const found = rules(source)
    assert.deepEqual(found.map(rule => rule.span), [2, 3, 4, 5, 6], `${name} has a rule per span`)
    for (const { span, reach, paint } of found) {
      // The owner row and each of the N - 1 rows after it count, and each of them is painted with the merged cell.
      assert.equal(reach.split(expected[name]).length - 1, span, `${name} reaches ${span} rows for a span of ${span}`)
      assert.equal(paint.split(' {')[0].replace('[rowspan], [data-row-span]', 'owner').split(', ').length, span + 1, `${name} paints ${span} rows and the merged cell for a span of ${span}`)
    }
  }
})

test('only the selected family looks at selection controls and the keyboard cursor, and it comes last so it wins', () => {
  assert.doesNotMatch(families.focus + families.hover, /selection-control|data-current|aria-selected/)
  assert.match(families.selected, /:has\(\[data-part\$="selection-control"\]:checked\)/)
  assert.match(families.selected, /:has\(> \[data-current\]\)/)
  assert.ok(section.indexOf(families.selected) > section.indexOf(families.hover))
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
