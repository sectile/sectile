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
const { createApp, h, ref } = await import('vue')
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

// A body that renders only the window of a long extent is bound to the window's binding; the notice then sits
// at the start of an extent that can be millions of pixels tall, so it is marked to follow the scrollport.
const windowBinding = { window: { rows: [], tail: 0 }, columns: null, keyOf: () => '', registerRow: () => () => {}, leadOf: () => 0, spanOf: () => null }

// A notice that stands follows the header with one observer, however often the body renders, and lets it go with the notice.
for (const [kind, use, create] of [['table', useDataTable, createDataTableComponents], ['grid', useDataGrid, createDataGridComponents]]) {
  test(`a windowed body of a ${kind} keeps one observer on the header of the notice that stands, and none after it goes`, async t => {
    const observers = []
    const NativeObserver = globalThis.ResizeObserver
    globalThis.ResizeObserver = class {
      constructor() { this.live = true; observers.push(this) }
      observe() {}
      unobserve() {}
      disconnect() { this.live = false }
    }
    const container = document.createElement('div')
    document.body.append(container)
    const tick = ref(0)
    const app = createApp({
      setup() {
        const Parts = create(use({ source: createTabularSource({ columns: [{ id: 'name' }], source: { read() { throw new Error('The service is down.') } } }), defaultAccessState: access }))
        return () => h(Parts.Provider, null, () => h(Parts.Root, { 'aria-label': 'People' }, () => [
          h(Parts.Header, null, () => h(Parts.HeaderRow, null, () => h(Parts.ColumnHeader, { column: 'name' }, () => 'Name'))),
          h(Parts.Body, { virtual: windowBinding, 'data-tick': tick.value }, { default: ({ row }) => h(Parts.Cell, { column: 'name' }, () => row.cells.name) }),
        ]))
      },
    })
    app.mount(container)
    let mounted = true
    t.after(() => { if (mounted) app.unmount(); container.remove(); globalThis.ResizeObserver = NativeObserver })
    await settle()
    const notice = container.querySelector('[data-opus-tabular-status="error"]')
    assert.ok(notice, 'the failed request shows its notice')
    const live = () => observers.filter(observer => observer.live).length
    assert.equal(observers.length, 1)
    for (let index = 0; index < 5; index += 1) { tick.value += 1; await settle() }
    assert.equal(container.querySelector('[data-opus-tabular-status="error"]'), notice, 'the notice element stays')
    assert.equal(observers.length, 1, 'rendering again does not observe the header again')
    for (let index = 0; index < 3; index += 1) {
      container.querySelector('[data-opus-tabular-status="error"] button').click()
      await settle()
    }
    assert.equal(live(), 1, 'one observer follows the notice that stands')
    app.unmount()
    mounted = false
    assert.equal(live(), 0, 'every observer is let go with the body')
  })
}

for (const [kind, parts] of Object.entries(profiles)) {
  for (const [name, attrs, marked] of [['a windowed body', { virtual: windowBinding }, true], ['a body that renders every row', null, false]]) {
    test(`the failure notice of ${name} of a ${kind} ${marked ? 'is marked to follow the scrollport' : 'stays an ordinary row'}`, async t => {
      const container = document.createElement('div')
      document.body.append(container)
      const app = createApp({
        setup() {
          const Parts = parts()
          return () => h(Parts.Provider, null, () => h(Parts.Root, { 'aria-label': 'People' }, () => [
            h(Parts.Header, null, () => h(Parts.HeaderRow, null, () => h(Parts.ColumnHeader, { column: 'name' }, () => 'Name'))),
            h(Parts.Body, attrs, { default: ({ row }) => h(Parts.Cell, { column: 'name' }, () => row.cells.name) }),
          ]))
        },
      })
      app.mount(container)
      t.after(() => { app.unmount(); container.remove() })
      await settle()
      const notice = container.querySelector('[data-opus-tabular-status="error"]')
      assert.ok(notice, 'the failed first request shows its notice')
      assert.equal(notice.hasAttribute('data-opus-tabular-virtual'), marked)
    })
  }

  test(`the failure notice of a windowed body of a ${kind} sticks below the whole header, however tall it is`, async t => {
    const measure = window.Element.prototype.getBoundingClientRect
    // The two header rows of a grouped header are taller than the one row the default offset stands for.
    window.Element.prototype.getBoundingClientRect = function () {
      return this.getAttribute('data-part') === 'header' ? { x: 0, y: 0, top: 0, left: 0, right: 0, bottom: 73, width: 100, height: 73 } : measure.call(this)
    }
    const container = document.createElement('div')
    document.body.append(container)
    const app = createApp({
      setup() {
        const Parts = parts()
        return () => h(Parts.Provider, null, () => h(Parts.Root, { 'aria-label': 'People' }, () => [
          h(Parts.Header, null, () => h(Parts.HeaderRow, null, () => h(Parts.ColumnHeader, { column: 'name' }, () => 'Name'))),
          h(Parts.Body, { virtual: windowBinding }, { default: ({ row }) => h(Parts.Cell, { column: 'name' }, () => row.cells.name) }),
        ]))
      },
    })
    app.mount(container)
    t.after(() => { app.unmount(); container.remove(); window.Element.prototype.getBoundingClientRect = measure })
    await settle()
    const notice = container.querySelector('[data-opus-tabular-status="error"]')
    assert.ok(notice, 'the failed first request shows its notice')
    assert.equal(notice.style.getPropertyValue('--opus-tabular-notice-top'), '73px')
  })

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
