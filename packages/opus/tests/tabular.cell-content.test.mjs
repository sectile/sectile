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

function declaring(property, value) {
  const found = []
  root.walkDecls(property, decl => {
    if (decl.parent.type === 'rule' && decl.value === value) found.push(chain(decl.parent))
  })
  return found
}

const scopes = ['grid', 'tree-grid', 'data-table', 'data-grid', 'data-tree-grid']

test('an open editor hides every value it covers in a cell of each tabular scope and keeps its own parts visible', () => {
  const hidden = declaring('visibility', 'hidden').filter(selector => selector.includes('[data-part="editor"]:not([hidden])'))
  assert.equal(hidden.length, 1, `one rule hides the covered value, found ${hidden.join(' | ')}`)
  const [selector] = hidden
  for (const scope of scopes) assert.ok(selector.includes(`[data-scope="${scope}"]`), `the rule covers ${scope}`)
  // Any child, not one known component, so a value an application renders is hidden too.
  assert.match(selector, /> :where\(:not\(/)
  for (const part of ['[data-part="editor"]', '.opus-tabular-editor__error', '.opus-tabular-editor__picker', '.opus-tabular-edit-trigger__error']) {
    assert.ok(selector.includes(part), `${part} stays visible`)
  }
})

test('a Grid cell shrinks and cuts its text like the cells of the data scopes', () => {
  const cut = declaring('text-overflow', 'var(--opus-tabular-text-overflow)')
  assert.equal(cut.length, 1)
  for (const scope of ['grid', 'data-table', 'data-grid', 'data-tree-grid']) assert.ok(cut[0].includes(`[data-scope="${scope}"]`), `${scope} cells cut their text`)

  // The ellipsis applies to a block of text, not to the anonymous items of a flex cell.
  const block = declaring('display', 'block').filter(selector => selector.includes('[data-part="cell"]:where('))
  assert.equal(block.length, 1)
  assert.ok(block[0].includes('[data-scope="grid"]'), 'a Grid cell of text is a block')
  assert.doesNotMatch(block[0], /"data-table"/, 'a native table cell keeps its table layout')
})
