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

function layers() {
  const found = []
  root.walkDecls('z-index', decl => {
    if (decl.parent.type === 'rule') found.push({ value: Number(decl.value), selector: chain(decl.parent) })
  })
  return found
}

const pick = (test) => {
  const found = layers().filter(layer => test(layer.selector))
  assert.equal(found.length, 1, `one z-index rule matches, found ${found.map(layer => layer.selector).join(' | ')}`)
  return found[0]
}

const merged = () => pick(selector => selector.includes('[data-row-span]'))
const pinned = () => pick(selector => selector.includes('[data-pinned]') && !selector.includes('[data-row-span]') && !selector.includes('header'))
const detail = () => pick(selector => selector.includes('[data-part="detail-row"]'))
const notice = () => pick(selector => selector.includes('[data-opus-tabular-virtual]'))
const header = () => pick(selector => selector.includes('[data-part="header"]'))

test('a pinned cell paints over a merged cell, a detail row over both, the failure notice over a detail row, and the header over everything', () => {
  assert.ok(merged().value < pinned().value, 'pinned cells are above merged cells')
  assert.ok(pinned().value < detail().value, 'a detail row stays above a pinned merged cell it separates')
  assert.ok(detail().value < notice().value, 'a detail row that scrolls under the sticky failure notice does not cover its retry button')
  assert.ok(notice().value < header().value, 'the sticky header stays above the failure notice')
})

test('the header layer does not depend on a pinned column', () => {
  assert.doesNotMatch(header().selector, /:has\(/)
})

test('a merged cell takes its layer only when it is not pinned, so a pinned merged cell keeps the pin layer', () => {
  assert.match(merged().selector, /:not\(\[data-pinned\]\)/)
})
