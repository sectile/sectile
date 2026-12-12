import assert from 'node:assert/strict'
import test from 'node:test'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { DataGrid, DataTable, TabularColumnMenu, TabularFilterPopover, createTableData } from '@sectile/opus'

const data = createTableData({
  columns: [
    { id: 'name', label: 'Name' },
    { id: 'plays', label: 'Plays', type: 'number' },
    { id: 'rating', label: 'Rating', type: 'number', align: 'start' },
    { id: 'mark', label: 'Mark', align: 'center' },
  ],
  rows: [{ id: 'a', cells: { name: 'Ada', plays: 12, rating: 4, mark: 'x' } }],
})

async function render(component) {
  const html = await renderToString(createSSRApp({ render: () => h(component, { data, label: 'Songs', filterPopover: TabularFilterPopover, columnMenu: TabularColumnMenu }) }))
  const document = new DOMParser().parseFromString(html, 'text/html')
  return document
}

const { Window } = await import('happy-dom')
const window = new Window()
globalThis.DOMParser = window.DOMParser

for (const [name, component] of [['table', DataTable], ['grid', DataGrid]]) {
  test(`a ${name} header and its cells share one alignment`, async () => {
    const document = await render(component)
    const headers = [...document.querySelectorAll('[data-part="column-header"]')]
    const cells = [...document.querySelectorAll('[data-part="cell"]')]
    assert.equal(headers.length, 4)
    assert.equal(cells.length, 4)
    const align = element => element.getAttribute('data-opus-tabular-align')
    assert.deepEqual(headers.map(align), [null, 'end', 'start', 'center'])
    assert.deepEqual(cells.map(align), headers.map(align))
    // Numbers are end-aligned in both and read in tabular figures; an explicit alignment wins over the type.
    assert.deepEqual(cells.map(cell => cell.hasAttribute('data-opus-tabular-numeric')), [false, true, true, false])
    // The buttons are laid out by the header's alignment, so they sit inside the heading beside the title.
    for (const header of headers) {
      const heading = header.querySelector(':scope > .opus-tabular-heading')
      assert.notEqual(heading, null)
      assert.notEqual(heading.querySelector(':scope > .opus-tabular-heading__label'), null)
      assert.notEqual(heading.querySelector(':scope > .opus-tabular-heading__actions'), null)
    }
  })
}
