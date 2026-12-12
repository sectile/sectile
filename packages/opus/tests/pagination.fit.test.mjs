import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { parse } from 'postcss'

const source = await readFile(new URL('../src/components/navigation/UIPagination.vue', import.meta.url), 'utf8')
const style = parse(source.match(/<style[^>]*>([\s\S]*)<\/style>/u)[1])

const rem = 16
// A small control is 2.25rem square; a page number of four digits is 14px wider.
const button = 2.25 * rem
const lastPage = button + 14

const steps = []
style.walkAtRules('container', atRule => {
  const limit = Number(/inline-size < ([\d.]+)rem/u.exec(atRule.params)?.[1]) * rem
  const step = { limit, gap: undefined, hidden: [] }
  atRule.walkRules(rule => {
    rule.walkDecls(decl => {
      if (decl.prop === 'gap') step.gap = decl.value
      if (decl.prop === 'display' && decl.value === 'none') step.hidden.push(rule.selector)
    })
  })
  steps.push(step)
})

// The widest strip a pagination shows: both edges, previous and next, five pages, an ellipsis and a long last page.
function stripWidth(width) {
  const active = steps.filter(step => width < step.limit)
  const hides = part => active.some(step => step.hidden.some(selector => selector.includes(part)))
  const items = [button, button]
  if (!hides('__edge')) items.push(button, button)
  if (!hides('__ellipsis')) items.push(button)
  items.push(...(hides('.opus-pagination__page:not([aria-current="page"])') ? [lastPage] : [button, button, button, button, button, lastPage]))
  const gap = active.some(step => step.gap === '0') ? 0 : 2
  return items.reduce((sum, item) => sum + item, 0) + gap * (items.length - 1)
}

test('the strip hides parts in steps so it fits every container width down to the previous, current and next buttons', () => {
  assert.ok(steps.length >= 3)
  for (let width = 8 * rem; width <= 30 * rem; width += 1) {
    assert.ok(stripWidth(width) <= width, `the strip needs ${stripWidth(width)}px at ${width}px`)
  }
})
