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
const downloads = []
URL.createObjectURL = () => 'blob:test'
URL.revokeObjectURL = () => {}
const originalCreate = document.createElement.bind(document)
document.createElement = name => {
  const element = originalCreate(name)
  if (name === 'a') element.click = () => downloads.push(element.download)
  return element
}
const { createApp, h, nextTick } = await import('vue')
const { TabularExportMenu, TabularCopyButton, DataTable, createTableData } = await import('@sectile/opus')

function mount(t, render) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp({ render })
  app.mount(container)
  t.after(() => { app.unmount(); container.remove() })
  return container
}

const settle = () => new Promise(resolve => setTimeout(resolve, 30))
async function invokeFirstItem(container) {
  container.querySelector('button').click()
  await settle()
  const item = document.querySelector('[role="menuitem"]')
  assert.notEqual(item, null, 'the menu opens its items')
  item.click()
  await settle()
}

test('an export reports its file, row count and scope and announces the same outcome', async t => {
  const done = []
  const container = mount(t, () => h(TabularExportMenu, {
    exporter: async () => ({ ok: true, value: { text: 'a,b', rowCount: 3 } }),
    fileName: 'books',
    onDone: details => done.push(details),
  }))
  assert.equal(container.querySelector('[role="status"]').textContent, '')
  await invokeFirstItem(container)
  assert.deepEqual(done, [{ scope: 'view', rowCount: 3, fileName: 'books.csv' }])
  assert.deepEqual(downloads, ['books.csv'])
  assert.equal(container.querySelector('[role="status"]').textContent, 'Exported 3 rows to books.csv.')
})

test('a failed export keeps the failure text in the live region and reports the error', async t => {
  const errors = []
  const container = mount(t, () => h(TabularExportMenu, {
    exporter: async () => ({ ok: false, error: { code: 'interchange-source-failed' } }),
    onError: details => errors.push(details),
  }))
  await invokeFirstItem(container)
  assert.equal(errors.length, 1)
  assert.equal(errors[0].scope, 'view')
  assert.equal(container.querySelector('[role="status"]').textContent, 'Could not export the rows.')
  assert.equal(container.querySelector('[role="status"] > [data-kind="failed"]') !== null, true)
})

test('hidden status keeps the live region but takes it out of sight', async t => {
  const container = mount(t, () => h(TabularExportMenu, { exporter: async () => ({ ok: true, value: { text: '', rowCount: 0 } }), status: 'hidden' }))
  const status = container.querySelector('[role="status"]')
  assert.equal(status.classList.contains('opus-tabular-visually-hidden'), true)
})

test('a local table forwards the export outcome as one transfer outcome', async t => {
  const data = createTableData({ columns: [{ id: 'name', label: 'Name' }], rows: [{ id: 'a', cells: { name: 'Ada' } }] })
  const outcomes = []
  const container = mount(t, () => h(DataTable, { data, label: 'People', exportMenu: TabularExportMenu, exportFileName: 'people', transferStatus: 'hidden', onTransfer: outcome => outcomes.push(outcome) }))
  await nextTick()
  await settle()
  await invokeFirstItem(container.querySelector('.opus-tabular-export'))
  assert.equal(outcomes.length, 1)
  assert.deepEqual({ ...outcomes[0] }, { kind: 'export', ok: true, scope: 'view', rowCount: 1, fileName: 'people.csv' })
})

test('the copy button reports its outcome and hides its text on request', async t => {
  const copied = []
  const errors = []
  const container = mount(t, () => h(TabularCopyButton, {
    controller: { getProjection: () => ({ cellRange: null, cursor: { current: null } }) },
    status: 'hidden',
    onCopied: details => copied.push(details),
    onError: details => errors.push(details),
  }))
  container.querySelector('button').click()
  await settle()
  assert.equal(copied.length, 0)
  assert.equal(errors.length, 1, 'a projection with no range reports an error')
  assert.equal(container.querySelector('[role="status"]').classList.contains('opus-tabular-visually-hidden'), true)
  assert.equal(container.querySelector('[role="status"]').textContent, 'Could not copy.')
})
