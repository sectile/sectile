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
// happy-dom has no `rows` on a table section, which the status row reads to span the header's columns.
if (!('rows' in window.HTMLTableSectionElement.prototype)) {
  Object.defineProperty(window.HTMLTableSectionElement.prototype, 'rows', {
    get() { return Object.assign(Array.from(this.children).filter(child => child.localName === 'tr'), { item(index) { return this[index] ?? null } }) },
  })
}
// Chromium reports the removal of the focused element as a `focusout` without a related target while the element
// is still connected; happy-dom reports nothing, so a removal says it the way the browser does.
const removeChild = window.Node.prototype.removeChild
window.Node.prototype.removeChild = function (child) {
  const focused = document.activeElement
  if (focused !== null && focused !== document.body && child.contains(focused)) {
    focused.dispatchEvent(new window.FocusEvent('focusout', { bubbles: true, relatedTarget: null }))
  }
  return removeChild.call(this, child)
}
const { createApp, h } = await import('vue')
const { createDataTableComponents, createDataGridComponents, createDataTreeGridComponents, createTabularSource, useDataTable, useDataGrid, useDataTreeGrid } = await import('@sectile/opus')

const settle = (ms = 40) => new Promise(resolve => setTimeout(resolve, ms))

// The service is down for the first request and answers every later one.
const failingOnce = () => {
  let calls = 0
  return createTabularSource({
    columns: [{ id: 'name' }],
    source: {
      read() {
        calls += 1
        if (calls === 1) throw new Error('The service is down.')
        return { rows: [{ kind: 'leaf', id: 'ada', cells: { name: 'Ada' } }] }
      },
    },
  })
}

const access = { kind: 'page', page: 1, itemsPerPage: 4, visibleRowCount: null, pagination: null }

const profiles = {
  table: () => {
    const controller = useDataTable({ source: failingOnce(), defaultAccessState: access })
    const Parts = createDataTableComponents(controller)
    return Parts
  },
  grid: () => {
    const controller = useDataGrid({ source: failingOnce(), defaultAccessState: access })
    return createDataGridComponents(controller)
  },
  'tree grid': () => {
    const controller = useDataTreeGrid({ source: failingOnce(), defaultAccessState: access })
    return createDataTreeGridComponents(controller)
  },
}

for (const [kind, parts] of Object.entries(profiles)) {
  test(`pressing retry on the failure notice of a ${kind} keeps focus in the ${kind}`, async t => {
    const container = document.createElement('div')
    document.body.append(container)
    const app = createApp({
      setup() {
        const Parts = parts()
        return () => h(Parts.Provider, null, () => h(Parts.Root, { 'aria-label': 'People' }, () => [
          h(Parts.Header, null, () => h(Parts.HeaderRow, null, () => h(Parts.ColumnHeader, { column: 'name' }, () => 'Name'))),
          h(Parts.Body, null, { default: ({ row }) => h(Parts.Cell, { column: 'name' }, () => row.cells.name) }),
        ]))
      },
    })
    app.mount(container)
    t.after(() => { app.unmount(); container.remove() })
    await settle()
    const retry = container.querySelector('[data-opus-tabular-status="error"] button')
    assert.ok(retry, 'the failed first request shows a retry button')
    retry.focus()
    assert.equal(document.activeElement, retry)
    retry.click()
    await settle()
    assert.equal(container.querySelector('[data-opus-tabular-status="error"]'), null, 'the notice leaves once the retry has answered')
    assert.notEqual(document.activeElement, document.body, 'focus does not fall to the page')
    assert.ok(container.contains(document.activeElement), 'focus stays inside the component')
  })
}
