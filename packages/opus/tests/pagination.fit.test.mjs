import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { parse } from 'postcss'

const read = path => readFile(new URL(path, import.meta.url), 'utf8')
const source = await read('../src/components/navigation/UIPagination.vue')
const style = parse(source.match(/<style[^>]*>([\s\S]*)<\/style>/u)[1])

const rem = 16
const px = value => Number.parseFloat(value) * rem
// The density gives the height of a button and its text, and tokens.css names the text of a size. A four-digit page
// measured 52.97px, 55.75px and 58.53px in Chromium at 14, 15 and 16px, so a digit is up to 0.74em wide (the widest of
// the digits 5000 to 9999) and a page button pads 0.375rem on each side.
const texts = { xs: 'caption', sm: 'body', md: 'body', lg: 'body', xl: 'title' }
const sizes = {}
parse(await readFile(fileURLToPath(import.meta.resolve('@sectile/opus/styles.css')), 'utf8')).walkRules(/^\[data-opus-density="?\w+"?\]$/u, ({ selector, nodes }) => {
  const values = Object.fromEntries(nodes.map(({ prop, value }) => [prop, value]))
  for (const [size, text] of Object.entries(texts)) {
    sizes[`${size} in ${selector}`] = { button: px(values[`--opus-control-height-${size}`]), font: px(values[`--opus-font-size-${text}`]) }
  }
})
const pageWidth = ({ button, font }, digits) => Math.max(button, digits * 0.74 * font + 0.75 * rem)
const gapOf = 0.125 * rem
const MOST_DIGITS = 4

/** The value of a length of the style sheet in a box whose text and line are those of a button of the size. */
function lengthOf(expression, { button, font }, siblings = 1) {
  const script = expression
    .replaceAll('var(--opus-pagination-siblings, 1)', String(siblings))
    .replaceAll('calc(', '(').replaceAll('max(', 'Math.max(')
    .replace(/([\d.]+)(lh|rem|em)\b/gu, (_, number, unit) => String(number * { lh: button, rem, em: font }[unit]))
  assert.match(script, /^(?:Math\.max|[\d.\s()+*,])+$/u, `${expression} is a length this test can work out`)
  return new Function(`return ${script}`)()
}

const steps = []
style.walkAtRules('container', atRule => {
  const step = { limit: /inline-size < (.+)\)$/u.exec(atRule.params)[1], gap: undefined, hidden: [] }
  atRule.walkRules(rule => rule.walkDecls(decl => {
    if (decl.prop === '--opus-pagination-gap') step.gap = decl.value
    if (decl.prop === 'display' && decl.value === 'none') step.hidden.push(rule.selector)
  }))
  steps.push(step)
})
let fullWidth
style.walkDecls('--opus-preferred-width', decl => { if (decl.value.includes('lh')) fullWidth = decl.value })

/**
 * The strips a pagination of `digits` digits in its last page can show, as widths. It is either the first pages, an
 * ellipsis and the last page, or the first page, an ellipsis, the current page between its siblings, an ellipsis and
 * the last page; the pages that are not the first ones carry the full digits.
 */
function stripWidths(size, width, digits, siblings = 1) {
  const active = steps.filter(step => width < lengthOf(step.limit, size))
  const hides = part => active.some(step => step.hidden.some(selector => selector.includes(part)))
  const gap = active.some(step => step.gap === '0px') ? 0 : gapOf
  const controls = hides('__edge') ? 2 : 4
  const ellipsis = hides('__ellipsis') ? 0 : 1
  const few = pageWidth(size, 1), many = pageWidth(size, digits), around = 2 * siblings + 1
  const layouts = hides('.opus-pagination__page:not([aria-current="page"])')
    ? [[many]]
    : [
        [...Array(around + 2).fill(few), many, ...Array(ellipsis).fill(size.button)],
        [few, ...Array(around + 1).fill(many), ...Array(2 * ellipsis).fill(size.button)],
      ]
  return layouts.map(pages => {
    const items = [...Array(controls).fill(size.button), ...pages]
    return items.reduce((sum, item) => sum + item, 0) + gap * (items.length - 1)
  })
}

test('the text of the box that the steps are measured on is the text and the height of a button', async () => {
  const tokens = await read('../src/styles/tokens.css')
  assert.equal(Object.keys(sizes).length, 15)
  const usual = /:where\(:root, [^{]*\) \{[^}]*--opus-control-size-font: ([^;]+);/u.exec(tokens)?.[1]
  for (const [size, text] of Object.entries(texts)) {
    const own = new RegExp(`:where\\(\\[data-opus-control-size="${size}"\\]\\) \\{[^}]*--opus-control-size-font: ([^;]+);`, 'u').exec(tokens)?.[1]
    assert.equal(own ?? usual, `var(--opus-font-size-${text})`, `the text of ${size}`)
  }
  const box = new Map()
  style.walkRules('.opus-pagination--default', rule => { for (const node of rule.nodes) if (node.type === 'decl') box.set(node.prop, node.value) })
  assert.equal(box.get('font-size'), 'var(--opus-control-size-font)')
  assert.equal(box.get('line-height'), 'var(--opus-control-size-height)')
})

test('three steps hide the edges, the ellipsis and then every page but the current one', () => {
  assert.equal(steps.length, 3)
  assert.equal(steps[0].gap, '0px')
  assert.match(steps[0].hidden.join(), /__edge/u)
  assert.match(steps[1].hidden.join(), /__ellipsis/u)
  assert.match(steps[2].hidden.join(), /:not\(\[aria-current="page"\]\)/u)
  for (const size of Object.values(sizes)) {
    const limits = steps.map(step => lengthOf(step.limit, size))
    assert.deepEqual(limits, limits.toSorted((a, b) => b - a))
  }
})

test('the box is as wide as the whole strip, so the edge buttons show wherever there is room', () => {
  for (const [name, size] of Object.entries(sizes)) {
    for (const siblings of [0, 1, 2, 3]) {
      const width = lengthOf(fullWidth, size, siblings)
      const needed = Math.max(...stripWidths(size, Infinity, MOST_DIGITS, siblings))
      assert.ok(width >= needed && width - needed <= 0.5 * rem, `${name} with ${siblings} siblings is ${width}px wide for ${needed}px`)
    }
    assert.ok(lengthOf(fullWidth, size) >= lengthOf(steps[0].limit, size), `${name} shows its edge buttons at its own width`)
  }
})

test('the strip fits every container width down to the previous, current and next buttons, for every size and number of digits', () => {
  for (const [name, size] of Object.entries(sizes)) {
    for (let digits = 1; digits <= MOST_DIGITS; digits += 1) {
      const floor = Math.max(...stripWidths(size, 0, digits))
      for (let width = Math.ceil(floor); width <= 48 * rem; width += 1) {
        const needed = Math.max(...stripWidths(size, width, digits))
        assert.ok(needed <= width + 0.01, `${name} with ${digits} digits needs ${needed}px at ${width}px`)
      }
    }
  }
})

test('a step comes no sooner than the strip it replaces stops fitting', () => {
  for (const [name, size] of Object.entries(sizes)) {
    for (const step of steps) {
      // The strip that was shown just above this limit is the widest the previous step keeps.
      const limit = lengthOf(step.limit, size)
      const slack = limit - Math.max(...stripWidths(size, limit, MOST_DIGITS))
      assert.ok(slack >= -0.01 && slack <= 0.5 * rem, `${name} step at ${limit / rem}rem leaves ${slack}px`)
    }
  }
})
