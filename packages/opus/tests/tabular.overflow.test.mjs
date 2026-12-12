import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { Window } from 'happy-dom'

globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__ ??= { emit() {} }
const window = new Window({ url: 'https://sectile.test/table' })
after(async () => {
  await window.happyDOM.abort()
  await window.happyDOM.close()
})
Object.assign(globalThis, {
  window, document: window.document, Node: window.Node, Element: window.Element, HTMLElement: window.HTMLElement,
  HTMLInputElement: window.HTMLInputElement, SVGElement: window.SVGElement, Event: window.Event, KeyboardEvent: window.KeyboardEvent,
  MutationObserver: window.MutationObserver, HTMLTableCellElement: window.HTMLTableCellElement,
  HTMLTableElement: window.HTMLTableElement, HTMLTableRowElement: window.HTMLTableRowElement,
  HTMLTableSectionElement: window.HTMLTableSectionElement, ResizeObserver: window.ResizeObserver,
})
const { createApp, h, nextTick } = await import('vue')
const { DataTable, DataGrid, TabularFilterPopover, createTableData } = await import('@sectile/opus')

const data = createTableData({
  columns: [{ id: 'name', label: 'Name' }, { id: 'note', label: 'Note', overflow: 'wrap' }],
  rows: [{ id: 'ada', cells: { name: 'Ada', note: 'a long note' } }],
})

function mount(t, component, props) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp({ render: () => h(component, { data, label: 'People', ...props }) })
  app.mount(container)
  t.after(() => { app.unmount(); container.remove() })
  return container
}

test('cells and headers truncate by default and wrap only when asked', async t => {
  const container = mount(t, DataTable, {})
  await nextTick()
  assert.equal(container.querySelector('[data-part="root"]').getAttribute('data-opus-tabular-overflow'), null)
  const [name, note] = container.querySelectorAll('tbody td')
  assert.equal(name.getAttribute('data-opus-tabular-overflow'), null)
  assert.equal(note.getAttribute('data-opus-tabular-overflow'), 'wrap')
  const wrapped = mount(t, DataTable, { overflow: 'wrap' })
  await nextTick()
  assert.equal(wrapped.querySelector('[data-part="root"]').getAttribute('data-opus-tabular-overflow'), 'wrap')
})

test('the table scrolls inside a labelled region that keeps the toolbar and pagination out of the scroll', async t => {
  const container = mount(t, DataTable, { filterPopover: TabularFilterPopover })
  await nextTick()
  const region = container.querySelector('[data-opus-tabular-scroll]')
  assert.equal(region.getAttribute('role'), 'region')
  assert.equal(region.getAttribute('tabindex'), '0')
  assert.ok(region.getAttribute('aria-label')?.includes('People'))
  assert.equal(region.querySelector('[data-part="root"]') !== null, true)
  assert.equal(region.querySelector('.opus-tabular-toolbar'), null)
})

for (const [name, component] of [['table', DataTable], ['grid', DataGrid]]) {
  test(`the ${name} root listens once for the reveal and a cell holds no listener or title of its own`, async t => {
    const container = mount(t, component, {})
    await nextTick()
    const cell = container.querySelector('[data-part="cell"]')
    assert.equal(cell.getAttribute('title'), null)
    const timers = []
    const original = window.setTimeout
    globalThis.setTimeout = window.setTimeout = (callback, delay, ...rest) => {
      timers.push(delay)
      return original.call(window, callback, delay, ...rest)
    }
    try {
      cell.dispatchEvent(new window.PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' }))
    } finally {
      globalThis.setTimeout = window.setTimeout = original
    }
    assert.deepEqual(timers, [300])
    cell.dispatchEvent(new window.PointerEvent('pointerout', { bubbles: true, pointerType: 'mouse' }))
  })
}
