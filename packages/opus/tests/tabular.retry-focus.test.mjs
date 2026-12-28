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
    assert.equal(live(), 1)
    const { length: made } = observers
    for (let index = 0; index < 5; index += 1) { tick.value += 1; await settle() }
    assert.equal(container.querySelector('[data-opus-tabular-status="error"]'), notice, 'the notice element stays')
    assert.equal(observers.length, made, 'rendering again does not observe the header again')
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

// A source that answers each read when the test says so: `answer(index, rows)` or `refuse(index)`.
function scriptedSource() {
  const reads = []
  const source = createTabularSource({
    columns: [{ id: 'name' }],
    source: { read() { return new Promise((resolve, reject) => { reads.push({ resolve, reject }) }) } },
  })
  return {
    source,
    answer: (index, rows) => reads[index].resolve({ rows }),
    refuse: index => reads[index].reject(new Error('The service is down.')),
  }
}

/** Mounts a windowed body whose header and observers the test can watch; `headerKey` replaces the header element. */
async function mountWatched(t, { use, create, source, header = true, nested = false, stable = false }) {
  const observers = []
  const NativeObserver = globalThis.ResizeObserver
  const heights = new WeakMap()
  const measure = window.Element.prototype.getBoundingClientRect
  // A header is 40 tall unless the test says otherwise.
  window.Element.prototype.getBoundingClientRect = function () { return { x: 0, y: 0, top: 0, left: 0, right: 0, bottom: 0, width: 100, height: heights.get(this) ?? 40 } }
  globalThis.ResizeObserver = class {
    constructor(callback) { this.live = true; this.target = null; this.callback = callback; observers.push(this) }
    observe(target) { this.target = target }
    unobserve() {}
    disconnect() { this.live = false }
  }
  const container = document.createElement('div')
  document.body.append(container)
  const headerKey = ref(0)
  let controller
  const app = createApp({
    setup() {
      controller = use({ source, defaultAccessState: access })
      const Parts = create(controller)
      // Slots made once and marked stable leave the body alone when only the header is replaced.
      const bodySlots = { default: ({ row }) => h(Parts.Cell, { column: 'name' }, () => row.cells.name), $stable: true }
      const Inner = nested ? create(use({ source: createTabularSource({ columns: [{ id: 'name' }], source: { read() { return new Promise(() => {}) } } }), defaultAccessState: access })) : null
      return () => h(Parts.Provider, null, () => h(Parts.Root, { 'aria-label': 'People' }, () => [
        // A table nested in a row of this one has a header of its own.
        Inner === null ? null : h(Inner.Provider, null, () => h(Inner.Root, { 'aria-label': 'Nested' }, () => h(Inner.Header, null, () => h(Inner.HeaderRow, null, () => h(Inner.ColumnHeader, { column: 'name' }, () => 'Nested name'))))),
        header ? h(Parts.Header, { key: headerKey.value }, () => h(Parts.HeaderRow, null, () => h(Parts.ColumnHeader, { column: 'name' }, () => 'Name'))) : null,
        h(Parts.Body, { virtual: windowBinding }, stable ? bodySlots : { default: ({ row }) => h(Parts.Cell, { column: 'name' }, () => row.cells.name) }),
      ]))
    },
  })
  app.mount(container)
  let mounted = true
  t.after(() => { if (mounted) app.unmount(); container.remove(); globalThis.ResizeObserver = NativeObserver; window.Element.prototype.getBoundingClientRect = measure })
  return {
    container, observers, headerKey, heights,
    // What the browser does when a header leaves the page or changes size: it tells the observer that watches it.
    notify() { for (const observer of observers.filter(observer => observer.live)) observer.callback([]) },
    controller: () => controller,
    live: () => observers.filter(observer => observer.live).length,
    notice: () => container.querySelector('[data-opus-tabular-status]'),
    unmount() { app.unmount(); mounted = false },
  }
}

for (const [kind, use, create] of [['table', useDataTable, createDataTableComponents], ['grid', useDataGrid, createDataGridComponents]]) {
  test(`one observer follows the status row of a windowed ${kind} through an indexed row, a plain notice and back, and none is left when it goes`, async t => {
    const script = scriptedSource()
    const watched = await mountWatched(t, { use, create, source: script.source })
    await settle()
    assert.equal(watched.notice().getAttribute('data-opus-tabular-status'), 'loading')
    script.answer(0, [])
    await settle()
    assert.equal(watched.notice().getAttribute('data-opus-tabular-status'), 'empty-no-data')
    assert.notEqual(watched.notice().getAttribute('aria-rowindex'), null, 'the empty row stands for the row after the header')
    assert.equal(watched.live(), 1)
    watched.controller().requestView()
    await settle()
    script.refuse(1)
    await settle()
    assert.equal(watched.notice().getAttribute('data-opus-tabular-status'), 'error', 'the failure keeps the accepted view and shows a notice above it')
    assert.equal(watched.live(), 1, 'the row that went took its observer with it')
    assert.equal(watched.notice().getAttribute('aria-rowindex'), null, 'the notice above kept rows has no row index')
    watched.controller().requestView()
    await settle()
    assert.equal(watched.notice().getAttribute('data-opus-tabular-status'), 'loading')
    assert.equal(watched.live(), 1)
    script.answer(2, [{ kind: 'leaf', id: 'ada', cells: { name: 'Ada' } }])
    await settle()
    assert.equal(watched.notice(), null, 'the rows arrived')
    assert.equal(watched.live(), 0, `every observer is let go with the row (${watched.observers.length} created)`)
    assert.equal(watched.observers.length, 5, 'one observer was made for each notice: loading, empty, loading, error, loading')
    watched.unmount()
    assert.equal(watched.live(), 0)
  })

  test(`the notice of a windowed ${kind} follows the header that stands, whether or not the header element is replaced`, async t => {
    const script = scriptedSource()
    const watched = await mountWatched(t, { use, create, source: script.source })
    await settle()
    script.refuse(0)
    await settle()
    assert.equal(watched.notice().getAttribute('data-opus-tabular-status'), 'error')
    assert.equal(watched.live(), 1)
    watched.headerKey.value += 1
    await settle()
    const following = watched.observers.filter(observer => observer.live)
    assert.equal(following.length, 1, 'one observer')
    assert.equal(following[0].target.isConnected, true, 'it observes the header that stands, not the one that was replaced')
  })

  test(`the notice of a windowed ${kind} follows a replaced header although only the header renders again, and keeps no offset once it goes`, async t => {
    const script = scriptedSource()
    const watched = await mountWatched(t, { use, create, source: script.source, stable: true })
    await settle()
    script.refuse(0)
    await settle()
    const notice = watched.notice()
    assert.equal(notice.getAttribute('data-opus-tabular-status'), 'error')
    assert.equal(notice.style.getPropertyValue('--opus-tabular-notice-top'), '40px')
    const old = watched.container.querySelector('[data-part="header"]')
    watched.headerKey.value += 1
    await settle()
    const replaced = watched.container.querySelector('[data-part="header"]')
    assert.ok(replaced !== old, 'the header element was replaced')
    watched.heights.set(replaced, 90)
    // The browser reports the old header leaving the page to the observer that watched it.
    watched.notify()
    await settle()
    const following = watched.observers.filter(observer => observer.live)
    assert.equal(following.length, 1, 'one observer')
    assert.ok(following[0].target === replaced, 'it watches the header that stands')
    assert.equal(notice.style.getPropertyValue('--opus-tabular-notice-top'), '90px')
    watched.controller().requestView()
    await settle()
    script.answer(1, [{ kind: 'leaf', id: 'ada', cells: { name: 'Ada' } }])
    await settle()
    assert.equal(watched.live(), 0)
    assert.equal(notice.style.getPropertyValue('--opus-tabular-notice-top'), '', 'a notice that is let go falls back to the one-row offset of the stylesheet')
  })

  test(`a windowed ${kind} that goes while its status row waits for the header starts no observer`, async t => {
    const script = scriptedSource()
    const watched = await mountWatched(t, { use, create, source: script.source })
    const before = watched.observers.length
    watched.unmount()
    await settle()
    assert.equal(watched.live(), 0)
    assert.ok(watched.observers.length <= before + 1)
    assert.equal(watched.observers.length, watched.observers.filter(observer => !observer.live).length, 'every observer made was let go')
  })

  test(`the status row of a windowed ${kind} follows its header after one render, once the table is in the page`, async t => {
    const script = scriptedSource()
    const watched = await mountWatched(t, { use, create, source: script.source })
    await Promise.resolve()
    await Promise.resolve()
    assert.equal(watched.notice().getAttribute('data-opus-tabular-status'), 'loading')
    assert.equal(watched.live(), 1)
  })

  test(`the status row of a windowed ${kind} follows the header of its own table, not one of a table nested in it`, async t => {
    const script = scriptedSource()
    const watched = await mountWatched(t, { use, create, source: script.source, header: false, nested: true })
    await settle()
    script.refuse(0)
    await settle()
    assert.equal(watched.notice().getAttribute('data-opus-tabular-status'), 'error')
    assert.equal(watched.live(), 0, 'the table has no header to follow')
    assert.equal(watched.notice().style.getPropertyValue('--opus-tabular-notice-top'), '')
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
