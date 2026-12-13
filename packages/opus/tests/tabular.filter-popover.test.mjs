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
const { createApp, h } = await import('vue')
const { DataTable, DataGrid, TabularFilterPopover, createTableData } = await import('@sectile/opus')

const settle = (ms = 30) => new Promise(resolve => setTimeout(resolve, ms))

function mount(t, render) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp({ render })
  app.mount(container)
  t.after(() => { app.unmount(); container.remove() })
  return container
}

const data = createTableData({
  columns: [{ id: 'name', label: 'Name' }, { id: 'team', label: 'Team' }],
  rows: [
    { id: 'r1', cells: { name: 'Ann', team: 'red' } },
    { id: 'r2', cells: { name: 'Bob', team: 'red' } },
    { id: 'r3', cells: { name: 'Anna', team: 'blue' } },
  ],
})
const names = container => Array.from(container.querySelectorAll('[data-part="body"] [data-part="row"], tbody [data-part="row"]')).map(row => row.textContent.trim())
const trigger = (container, column) => container.querySelector(`button[aria-label="Filter ${column}"]`)
const type = (input, text) => {
  input.value = text
  input.dispatchEvent(new window.Event('input', { bubbles: true }))
}

const choiceData = createTableData({
  columns: [{ id: 'name', label: 'Name' }, { id: 'team', label: 'Team', filterOptions: [{ value: 'red', label: 'Red' }, { value: 'blue', label: 'Blue' }] }],
  rows: data.rows,
})

for (const [kind, Component] of [['table', DataTable], ['grid', DataGrid]]) {
  test(`a text popover and a choice popover of a ${kind} opened in one tick both show their controls and filter together`, async t => {
    const container = mount(t, () => h(Component, { data: choiceData, label: 'Rows', filterPopover: TabularFilterPopover }))
    await settle()
    trigger(container, 'Name').click()
    trigger(container, 'Team').click()
    await settle()
    assert.equal(trigger(container, 'Team').getAttribute('aria-expanded'), 'true')
    const radios = Array.from(document.querySelectorAll('[role="dialog"][data-state="open"] [role="radio"]'))
    assert.deepEqual(radios.map(radio => radio.textContent.trim()), ['Any', 'Red', 'Blue'], 'the open choice popover holds its radios')
    type(document.querySelector('input[type="search"]'), 'an')
    radios[1].click()
    await settle(400)
    trigger(container, 'Name').click()
    trigger(container, 'Team').click()
    await settle(400)
    assert.equal(trigger(container, 'Name').getAttribute('aria-expanded'), 'false')
    assert.equal(trigger(container, 'Team').getAttribute('aria-expanded'), 'false')
    assert.equal(names(container).length, 1, 'only the row that matches both filters stays')
    assert.match(names(container)[0], /^Ann/u)
    assert.doesNotMatch(names(container)[0], /^Anna/u)
  })
}

for (const [kind, Component] of [['table', DataTable], ['grid', DataGrid]]) {
  test(`two filter popovers toggled in one tick of a ${kind} each keep what was typed and filter together`, async t => {
    const container = mount(t, () => h(Component, { data, label: 'Rows', filterPopover: TabularFilterPopover }))
    await settle()
    trigger(container, 'Name').click()
    trigger(container, 'Team').click()
    await settle()
    const [name, team] = document.querySelectorAll('input[type="search"]')
    // Both fields write in this tick, and both popovers close in it.
    type(name, 'an')
    type(team, 'red')
    name.dispatchEvent(new window.Event('search', { bubbles: true }))
    team.dispatchEvent(new window.Event('search', { bubbles: true }))
    trigger(container, 'Name').click()
    trigger(container, 'Team').click()
    await settle(400)
    assert.equal(trigger(container, 'Name').getAttribute('aria-expanded'), 'false')
    assert.equal(trigger(container, 'Team').getAttribute('aria-expanded'), 'false')
    assert.equal(names(container).length, 1, 'only the row that matches both filters stays')
    assert.match(names(container)[0], /^Ann/u)
    assert.doesNotMatch(names(container)[0], /^Anna/u)
  })
}
