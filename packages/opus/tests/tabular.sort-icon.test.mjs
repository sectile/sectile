import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { parse } from 'postcss'

const root = parse(await readFile(new URL('../src/styles/tabular.css', import.meta.url), 'utf8'))

// A nested rule's selector reads as its ancestors' selectors with its own after them, `&` resolved.
function chain(rule) {
  let selector = rule.selector
  for (let node = rule.parent; node?.type === 'rule'; node = node.parent) {
    selector = selector.includes('&') ? selector.replaceAll('&', node.selector) : `${node.selector} ${selector}`
  }
  return selector
}

function iconRules() {
  const found = []
  root.walkRules(rule => {
    for (const selector of rule.selectors) {
      if (selector.includes('sort-trigger') && /lucide-arrow-up|lucide-arrow-down/.test(selector)) {
        const display = rule.nodes.find(node => node.prop === 'display')?.value
        if (display) found.push({ selector: chain({ selector, parent: rule.parent }), display })
      }
    }
  })
  return found
}

test('a sort trigger shows its own rule direction, so a secondary rule is not left on the neutral icon', () => {
  const shown = iconRules().filter(rule => rule.display === 'block')
  assert.equal(shown.length, 2, 'one shown rule per direction')
  assert.ok(shown.some(rule => rule.selector.includes('[data-sort-direction="ascending"]') && rule.selector.includes('.lucide-arrow-up')))
  assert.ok(shown.some(rule => rule.selector.includes('[data-sort-direction="descending"]') && rule.selector.includes('.lucide-arrow-down')))
})

test('the direction icons do not depend on the header aria-sort, which only the primary rule carries', () => {
  for (const { selector } of iconRules()) assert.doesNotMatch(selector, /aria-sort/)
})

test('the neutral icon hides once the trigger has a direction', () => {
  const hidden = iconRules().filter(rule => rule.display === 'none' && rule.selector.includes('.lucide-arrow-up-down'))
  assert.equal(hidden.length, 1)
  assert.match(hidden[0].selector, /\[data-sort-direction="ascending"\]/)
  assert.match(hidden[0].selector, /\[data-sort-direction="descending"\]/)
})
