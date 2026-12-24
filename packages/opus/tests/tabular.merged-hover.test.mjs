import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test, { after } from 'node:test'
import { Window } from 'happy-dom'

const window = new Window({ url: 'https://sectile.test/table' })
Object.assign(globalThis, { window, document: window.document, Element: window.Element, HTMLElement: window.HTMLElement, MutationObserver: window.MutationObserver })
after(() => window.happyDOM.close())
const { bindTabularMergedHighlight } = await import('../dist/components/tabular/tabular.connection.js')

const css = await readFile(new URL('../src/styles/tabular.css', import.meta.url), 'utf8')

const start = css.indexOf('The group of a merged cell takes one state')
const section = css.slice(css.indexOf('*/', start), css.indexOf('[data-column-span] {', start))

test('a merged group paints the rows the table marks, and selected wins over hover and focus', () => {
  assert.ok(start > 0 && section.length > 0, 'the group rules are in the merged cell section')
  const rules = Array.from(section.matchAll(/:where\(&\[([\w-]+)\]\) \{\s*&, & > :is\(\[rowspan\], \[data-row-span\]\)\[data-part="cell"\] \{ background: var\((--[\w-]+)\); \}/g), match => [match[1], match[2]])
  assert.deepEqual(rules, [
    ['data-opus-span-highlight', '--opus-color-surface-hover'],
    ['data-span-active', '--opus-color-accent-soft'],
  ])
  assert.doesNotMatch(section, /:has\(|:hover|:focus/)
})

// Rows b, c and d share a merged cell; a, e and f stand alone, and so does the row of the table inside a cell of e.
function table(t, attribute) {
  const cell = (id, extra = '') => `<div data-part="cell" ${extra}><button id="${id}"></button></div>`
  const page = document.createElement('div')
  document.body.append(page)
  page.innerHTML = `<button id="outside"></button><div id="root">${['a', 'b', 'c', 'd', 'e', 'f'].map(id =>
    `<div data-part="row" id="row-${id}">${id === 'b' ? cell('merged', `${attribute}="3"`) : ''}${cell(id)}${id === 'e' ? '<div data-part="row" id="inner"><i id="nested"></i></div>' : ''}</div>`).join('')}</div>`
  const at = id => page.querySelector(`#${id}`)
  const dispose = bindTabularMergedHighlight(at('root'))
  t.after(() => { dispose(); page.remove() })
  const pointer = (type, id, to = null, pointerType = 'mouse') => {
    const event = new window.Event(type, { bubbles: true })
    Object.assign(event, { pointerType, relatedTarget: to === null ? null : at(to) })
    at(id).dispatchEvent(event)
  }
  return { at, dispose, pointer, marked: () => Array.from(page.querySelectorAll('[data-opus-span-highlight]'), row => row.id.slice(4)) }
}

for (const attribute of ['rowspan', 'data-row-span']) {
  test(`any row of a group marks the whole group and no other row (${attribute})`, t => {
    const { pointer, marked } = table(t, attribute)
    for (const id of ['b', 'merged', 'c', 'd']) {
      pointer('pointerover', id)
      assert.deepEqual(marked(), ['b', 'c', 'd'], `the pointer on ${id}`)
      pointer('pointerout', id, 'a')
      assert.deepEqual(marked(), [], `the pointer leaves ${id} for a row outside the group`)
    }
    for (const id of ['a', 'e', 'f', 'nested']) {
      pointer('pointerover', id)
      assert.deepEqual(marked(), [], `${id} is in no group`)
    }
  })
}

test('focus marks a group on its own and a touch never does', t => {
  const { at, pointer, marked } = table(t, 'rowspan')
  pointer('pointerover', 'c', null, 'touch')
  assert.deepEqual(marked(), [])
  at('d').focus()
  assert.deepEqual(marked(), ['b', 'c', 'd'])
  pointer('pointerover', 'c')
  pointer('pointerout', 'c')
  assert.deepEqual(marked(), ['b', 'c', 'd'], 'the pointer leaves while the focus stays')
  at('outside').focus()
  assert.deepEqual(marked(), [])
})

test('a group clears when its row leaves the table without an event, and when the table goes', async t => {
  const { at, dispose, pointer, marked } = table(t, 'rowspan')
  pointer('pointerover', 'c')
  assert.deepEqual(marked(), ['b', 'c', 'd'])
  at('row-c').remove()
  await new Promise(resolve => setTimeout(resolve, 0))
  assert.deepEqual(marked(), [])
  pointer('pointerover', 'b')
  assert.notDeepEqual(marked(), [])
  dispose()
  assert.deepEqual(marked(), [])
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
