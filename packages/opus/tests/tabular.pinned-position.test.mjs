import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { parse } from 'postcss'

const root = parse(await readFile(new URL('../src/styles/tabular.css', import.meta.url), 'utf8'))

// A nested rule's selector reads as its ancestors' selectors with its own after them.
function chain(rule) {
  const parts = []
  for (let node = rule; node?.type === 'rule'; node = node.parent) parts.unshift(node.selector)
  return parts.join(' ')
}

function positions() {
  const found = []
  root.walkDecls('position', decl => {
    if (decl.parent.type === 'rule') found.push({ value: decl.value, selector: chain(decl.parent) })
  })
  return found
}

test('a pin makes the column sticky and no later rule at the same specificity takes it back', () => {
  const pin = positions().find(rule => rule.value === 'sticky' && rule.selector.includes('[data-pinned]') && !rule.selector.includes('header'))
  assert.ok(pin, 'the pin rule sets sticky')
  assert.match(pin.selector, /^:where\(\[data-part="root"\]\) :where\(\[data-pinned\]\)$/)
})

test('every rule that makes a cell relative leaves a pinned cell sticky', () => {
  const relative = positions().filter(rule => rule.value === 'relative' && /\[data-part="(?:cell|column-header|headerCell)"\]/.test(rule.selector))
  // Focus ring, editor anchor, merged cell and header handle anchor.
  assert.ok(relative.length >= 4, `found ${relative.length} relative rules on cells`)
  for (const { selector } of relative) {
    assert.match(selector, /:not\(\[data-pinned\]\)/, `${selector} would take sticky from a pinned cell`)
  }
})

test('the focus ring and the merged cell rules still anchor an unpinned cell', () => {
  const relative = positions().filter(rule => rule.value === 'relative').map(rule => rule.selector)
  assert.ok(relative.some(selector => selector.includes(':focus-visible') && selector.includes('[data-part="cell"]')))
  assert.ok(relative.some(selector => selector.includes('[data-row-span]')))
  assert.ok(relative.some(selector => selector.includes('[data-part="editor"]')))
})
