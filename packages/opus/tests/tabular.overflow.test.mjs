import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test, { after } from 'node:test'
import { Window } from 'happy-dom'
import { parse } from 'postcss'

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
const { DataTable, DataGrid, Grid, GridCell, GridRow, TabularFilterPopover, createTableData } = await import('@sectile/opus')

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

test('tables that mount together read the motion token after all of them are in the page', async t => {
  const original = globalThis.getComputedStyle
  const reads = []
  globalThis.getComputedStyle = element => ({ getPropertyValue: name => {
    if (name === '--opus-motion-standard') reads.push([element, document.querySelectorAll('[data-still]').length])
    return name === '--opus-motion-standard' ? '0s' : ''
  } })
  t.after(() => { globalThis.getComputedStyle = original })
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp({ render: () => [1, 2, 3].map(key => h(DataTable, { key, data, label: `People ${key}` })) })
  app.mount(container)
  t.after(() => { app.unmount(); container.remove() })
  assert.equal(reads.length, 0, 'mounting a table reads nothing')
  await nextTick()
  await Promise.resolve()
  const roots = [...container.querySelectorAll('[data-part="root"][data-scope="data-table"]')]
  assert.deepEqual(reads.map(([element]) => element), roots, 'each table is read once')
  assert.deepEqual(reads.map(([, marked]) => marked), [0, 0, 0], 'no table is marked before the last one is read')
  assert.ok(roots.every(root => root.hasAttribute('data-still')))
})

// A `Grid` cell cuts its text with the same ellipsis, so its root reveals the cell the same way and stops on unmount.
test('a Grid root listens once for the reveal and removes its listeners when it unmounts', async t => {
  const container = document.createElement('div')
  document.body.append(container)
  t.after(() => container.remove())
  const app = createApp({
    render: () => h(Grid, { rows: [['mon', 'tue']], label: 'Classes' }, () => h(GridRow, null, () => [
      h(GridCell, { value: 'mon' }, () => 'Morning flow'),
      h(GridCell, { value: 'tue' }, () => 'Posture correction pilates'),
    ])),
  })
  app.mount(container)
  await nextTick()
  const cell = container.querySelector('[data-scope="grid"][data-part="cell"]')
  assert.equal(cell.getAttribute('title'), null)
  const hover = () => {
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
    cell.dispatchEvent(new window.PointerEvent('pointerout', { bubbles: true, pointerType: 'mouse' }))
    return timers
  }
  assert.deepEqual(hover(), [300])
  // The detached root still contains the cell, so an event would reach a listener left behind.
  const root = container.querySelector('[data-scope="grid"][data-part="root"]')
  app.unmount()
  assert.equal(root.contains(cell), true)
  assert.deepEqual(hover(), [])
})

// A table cell that takes `max-inline-size: 0` receives only the width the other columns leave, so a column that
// wraps beside ellipsis columns would leave them nothing. The shipped stylesheet gives an ellipsis cell a floor.
const sheet = parse(await readFile(new URL('../dist/styles.css', import.meta.url), 'utf8'))
sheet.walkAtRules('layer', layer => {
  if (layer.nodes) layer.replaceWith(layer.nodes)
  else layer.remove()
})

function declared(property, value) {
  const found = []
  sheet.walkRules(rule => {
    if (rule.nodes.some(node => node.type === 'decl' && node.prop === property && (value === undefined || node.value === value))) found.push(rule)
  })
  return found
}

const floorValue = 'var(--opus-tabular-ellipsis-min,6rem)'

test('an ellipsis column of an unsized table keeps a minimum inline size and a wrapped one does not', async t => {
  const container = mount(t, DataTable, {})
  await nextTick()
  const root = container.querySelector('[data-part="root"]')
  const [header] = root.querySelectorAll('thead th')
  const [name, note] = root.querySelectorAll('tbody td')
  const floors = declared('min-inline-size', 'var(--opus-tabular-cell-min)')
  assert.equal(floors.length, 1, 'one rule applies the minimum')
  for (const cell of [header, name]) assert.equal(cell.matches(floors[0].selector), true, `${cell.tagName} takes the minimum`)
  // A table with sized columns lays out by those sizes, so a floor would only widen a column that was sized smaller.
  // A second table, because happy-dom keeps the first answer of `matches` for an element and a selector.
  const sized = mount(t, DataTable, {})
  await nextTick()
  sized.querySelector('[data-part="root"]').setAttribute('data-column-sizing', '')
  for (const cell of sized.querySelectorAll('thead th, tbody td')) assert.equal(cell.matches(floors[0].selector), false, `${cell.tagName} of a sized table`)
  assert.equal(note.getAttribute('data-opus-tabular-overflow'), 'wrap')
  const wrap = declared('--opus-tabular-cell-min', '0').filter(rule => /overflow="?wrap/.test(rule.selector))
  assert.equal(wrap.length, 1, 'wrapping drops the minimum')
  const ellipsis = declared('--opus-tabular-cell-min', floorValue)
  assert.ok(ellipsis.some(rule => /data-part="?root/.test(rule.selector)), 'the root states the minimum')
  assert.ok(ellipsis.some(rule => /overflow="?ellipsis/.test(rule.selector)), 'an ellipsis cell inside a wrapped root takes it back')
})


test('a header built from parts keeps room for the buttons it holds beside its title, one more for each', async t => {
  const container = document.createElement('div')
  document.body.append(container)
  t.after(() => container.remove())
  const header = (buttons, scope = 'data-table') => {
    const cell = document.createElement('th')
    cell.setAttribute('data-scope', scope)
    cell.setAttribute('data-part', 'column-header')
    for (let index = 0; index < buttons; index += 1) {
      const button = document.createElement('button')
      button.className = 'opus-tabular-column-action'
      cell.append(button)
    }
    container.append(cell)
    return cell
  }
  const rooms = declared('min-inline-size').filter(rule => rule.nodes.some(node => node.prop === 'min-inline-size' && node.value.includes('--opus-tabular-action-size')))
  const factorsOf = cell => rooms.filter(rule => cell.matches(rule.selector)).map(rule => /calc\(\s*(?:var\(--opus-tabular-actions,\s*)?(\d+)/.exec(rule.nodes.find(node => node.prop === 'min-inline-size').value)?.[1])
  assert.deepEqual(factorsOf(header(0)), [], 'a header without buttons keeps only the floor of its column')
  assert.ok(factorsOf(header(1)).includes('1'), 'one button')
  assert.ok(factorsOf(header(2)).includes('2'), 'two buttons')
  for (const scope of ['data-grid', 'data-tree-grid']) assert.deepEqual(factorsOf(header(2, scope)), [], `a ${scope} header is as wide as the cells below it, whatever it holds`)
  // happy-dom answers `~` inside `:has` loosely, so that one button does not take the room of two is measured in a browser.
})
