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

function declsOf(selectorPart, property) {
  const found = []
  root.walkRules(rule => {
    if (!chain(rule).includes(selectorPart)) return
    rule.each(node => { if (node.type === 'decl' && node.prop === property) found.push({ value: node.value, selector: chain(rule) }) })
  })
  return found
}

test('the failure notice of a windowed body sticks below the header so a window far from the start still shows it', () => {
  const sticky = declsOf('[data-opus-tabular-virtual]', 'position').filter(rule => rule.value === 'sticky')
  assert.ok(sticky.length > 0, 'a notice marked as windowed is sticky')
  const offsets = declsOf('[data-opus-tabular-virtual]', 'inset-block-start').map(rule => rule.value)
  assert.ok(offsets.includes('0') || offsets.includes('0px'), 'it sticks to the top of a scrollport that has no sticky header')
  assert.ok(offsets.some(value => value.includes('--opus-tabular-header-height')), 'it sticks below the sticky header of a tabular scroll region')
})

test('the content of a status row stays inside the scrollport of a table wider than it', () => {
  const sticky = declsOf('.opus-tabular-status__content', 'position').filter(rule => rule.value === 'sticky')
  assert.ok(sticky.length > 0, 'the content is sticky')
  assert.ok(declsOf('.opus-tabular-status__content', 'inset-inline').length > 0, 'it keeps both inline edges of the scrollport')
})

test('the focus ring and the merged cell rules still anchor an unpinned cell', () => {
  const relative = positions().filter(rule => rule.value === 'relative').map(rule => rule.selector)
  assert.ok(relative.some(selector => selector.includes(':focus-visible') && selector.includes('[data-part="cell"]')))
  assert.ok(relative.some(selector => selector.includes('[data-row-span]')))
  assert.ok(relative.some(selector => selector.includes('[data-part="editor"]')))
})
