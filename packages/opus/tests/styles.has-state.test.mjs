import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import test from 'node:test'

// A selector that asks `:has()` about an attribute or state that changes while a page is used makes the browser check a
// large part of the document after each change. A row of a table or grid of thousands of cells then takes about a quarter
// of a second to move a cursor or a selection. The owner of the state marks the element the selector needs instead.
const root = new URL('../src/', import.meta.url)

async function* sources(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const url = new URL(entry.name + (entry.isDirectory() ? '/' : ''), directory)
    if (entry.isDirectory()) yield* sources(url)
    else if (/\.(css|vue)$/.test(entry.name)) yield url
  }
}

// The selector text of every rule: what stands before a `{`, from the end of the previous `}`, `;` or `{`.
const selectors = text => Array.from(text.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/(?:^|[;{}])([^;{}]+)\{/g), match => match[1].trim()).filter(selector => selector.includes(':has('))

const stateful = /:has\([^)]*(?:aria-selected|data-current|data-selected|:checked)/

test('no selector asks :has() about selection, cursor or checked state', async () => {
  const found = []
  for await (const url of sources(root)) {
    const text = await readFile(url, 'utf8')
    for (const selector of selectors(text)) {
      // A control that reads the state of its own child, such as a checkbox box, stays inside one element; a row, a step or a sibling does not.
      if (stateful.test(selector) && !/\.opus-(?:checkbox__box|dashboard-nav-item__row)/.test(selector)) found.push(`${url.pathname.split('/src/')[1]}: ${selector.slice(0, 120)}`)
    }
  }
  assert.deepEqual(found, [])
})

// WebKit checks the whole document whenever focus or the pointer moves while a sheet holds such a selector, on pages
// without a matching element too: 150 to 230 ms on an iPhone, which hides the opening and closing of a sheet.
test('no selector asks :has() about the focus or hover of a following sibling', async () => {
  const found = []
  for await (const url of sources(root)) {
    const text = await readFile(url, 'utf8')
    for (const selector of selectors(text)) if (/:has\(\s*[+~][^)]*:(?:focus|hover|active)/.test(selector)) found.push(`${url.pathname.split('/src/')[1]}: ${selector.slice(0, 120)}`)
  }
  assert.deepEqual(found, [])
})

test('no rule combines :has() with the feedback suppression list, which reads the selected state of any element', async () => {
  const found = []
  for await (const url of sources(root)) {
    const text = await readFile(url, 'utf8')
    for (const selector of selectors(text)) {
      if (selector.includes(':--opus-feedback-suppressed')) found.push(`${url.pathname.split('/src/')[1]}: ${selector.slice(0, 120)}`)
    }
  }
  assert.deepEqual(found, [])
})

test('direction comes from the dir attribute, not from a list of languages', async () => {
  const css = await readFile(new URL('../dist/styles.css', import.meta.url), 'utf8')
  // A build for browsers without `:dir()` turns it into a list of languages, which a page with only `dir="rtl"` never
  // matches. The one language Opus itself asks for is Korean, for its line breaks.
  assert.doesNotMatch(css, /:dir\(/)
  assert.deepEqual([...new Set(css.match(/:lang\([^)]*\)/g))], [':lang(ko)'])
  assert.match(css, /\[dir=rtl\]\{--opus-direction:-1/)
})
