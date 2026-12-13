import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { parse } from 'postcss'

const source = await readFile(new URL('../src/components/navigation/UIPagination.vue', import.meta.url), 'utf8')
const style = parse(source.match(/<style[^>]*>([\s\S]*)<\/style>/u)[1])

const rem = 16
// Button height by size (the control height tokens) and the font of a page number; a four-digit page measured
// 52.97px, 55.75px and 58.53px in Chromium at 14, 15 and 16px, so a digit is up to 0.74em wide (the widest of
// the digits 5000 to 9999) and a page button pads 0.375rem on each side.
const sizes = {
  sm: { button: 2.25 * rem, font: 0.875 * rem },
  md: { button: 3 * rem, font: 0.9375 * rem },
  lg: { button: 3.5 * rem, font: 1 * rem },
}
const digitWidth = font => 0.74 * font
const pageWidth = (size, digits) => Math.max(sizes[size].button, digits * digitWidth(sizes[size].font) + 0.75 * rem)
const gapOf = 0.125 * rem
const MOST_DIGITS = 4

const steps = []
style.walkAtRules('container', atRule => {
  const limit = Number(/inline-size < ([\d.]+)rem/u.exec(atRule.params)?.[1]) * rem
  atRule.walkRules(rule => {
    const size = /data-opus-pagination-size="(\w+)"/u.exec(rule.selector)?.[1]
    assert.ok(size in sizes, `${rule.selector} names a size`)
    let step = steps.find(candidate => candidate.size === size && candidate.limit === limit)
    if (step === undefined) steps.push(step = { size, limit, gap: undefined, hidden: [] })
    rule.walkDecls(decl => {
      if (decl.prop === 'gap') step.gap = decl.value
      if (decl.prop === 'display' && decl.value === 'none') step.hidden.push(rule.selector)
    })
  })
})

/**
 * The strips a pagination of `digits` digits in its last page can show, as widths. With one sibling on each
 * side it is either the first five pages, an ellipsis and the last page, or the first page, an ellipsis, three
 * pages, an ellipsis and the last page; the pages that are not the first five carry the full digits.
 */
function stripWidths(size, width, digits) {
  const { button } = sizes[size]
  const active = steps.filter(step => step.size === size && width < step.limit)
  const hides = part => active.some(step => step.hidden.some(selector => selector.includes(part)))
  const onlyCurrent = hides('.opus-pagination__page:not([aria-current="page"])')
  const gap = active.some(step => step.gap === '0') ? 0 : gapOf
  const controls = hides('__edge') ? 2 : 4
  const ellipsis = hides('__ellipsis') ? 0 : 1
  const layouts = onlyCurrent
    ? [[pageWidth(size, digits)]]
    : [
        [...Array(5).fill(pageWidth(size, 1)), pageWidth(size, digits), ...Array(ellipsis).fill(button)],
        [pageWidth(size, 1), ...Array(3).fill(pageWidth(size, digits)), pageWidth(size, digits), ...Array(2 * ellipsis).fill(button)],
      ]
  return layouts.map(pages => {
    const items = [...Array(controls).fill(button), ...pages]
    return items.reduce((sum, item) => sum + item, 0) + gap * (items.length - 1)
  })
}

test('every size has the three steps that hide the edges, the ellipsis and then every page but the current one', () => {
  for (const size of Object.keys(sizes)) {
    const own = steps.filter(step => step.size === size).sort((a, b) => b.limit - a.limit)
    assert.equal(own.length, 3, `${size} has three steps`)
    assert.deepEqual(own.map(step => step.hidden.length > 0), [true, true, true])
    assert.equal(own[0].gap, '0')
    assert.match(own[0].hidden.join(), /__edge/u)
    assert.match(own[1].hidden.join(), /__ellipsis/u)
    assert.match(own[2].hidden.join(), /:not\(\[aria-current="page"\]\)/u)
  }
})

test('the strip fits every container width down to the previous, current and next buttons, for every size and number of digits', () => {
  for (const size of Object.keys(sizes)) {
    for (let digits = 1; digits <= MOST_DIGITS; digits += 1) {
      const floor = Math.max(...stripWidths(size, 0, digits))
      for (let width = Math.ceil(floor); width <= 45 * rem; width += 1) {
        const needed = Math.max(...stripWidths(size, width, digits))
        assert.ok(needed <= width, `${size} with ${digits} digits needs ${needed}px at ${width}px`)
      }
    }
  }
})

test('a step comes no sooner than the strip it replaces stops fitting, within half a rem of rounding', () => {
  for (const size of Object.keys(sizes)) {
    const own = steps.filter(step => step.size === size).sort((a, b) => b.limit - a.limit)
    for (const step of own) {
      // The strip that was shown just above this limit is the widest the previous step keeps.
      const above = Math.max(...stripWidths(size, step.limit, MOST_DIGITS))
      const slack = step.limit - above
      assert.ok(slack >= 0 && slack <= 0.5 * rem, `${size} step at ${step.limit / rem}rem leaves ${slack}px`)
    }
  }
})
