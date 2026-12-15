import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { Window } from 'happy-dom'

globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__ ??= { emit() {} }
const window = new Window({ url: 'https://sectile.test/calendar' })
after(async () => {
  await window.happyDOM.abort()
  await window.happyDOM.close()
})
Object.assign(globalThis, {
  window, document: window.document, Node: window.Node, Element: window.Element, HTMLElement: window.HTMLElement,
  HTMLInputElement: window.HTMLInputElement, SVGElement: window.SVGElement, Event: window.Event, KeyboardEvent: window.KeyboardEvent,
  MutationObserver: window.MutationObserver, ResizeObserver: window.ResizeObserver,
})
const { createApp, h } = await import('vue')
const { Calendar, RangeCalendar } = await import('@sectile/opus')

const settle = () => new Promise(resolve => setTimeout(resolve, 50))
const date = (year, month, day) => ({ year, month, day })

async function mount(t, component, props) {
  const container = document.createElement('div')
  document.body.append(container)
  const picks = []
  const app = createApp({ render: () => h(component, { defaultHighlightedValue: date(2026, 12, 16), ...props, 'onUpdate:modelValue': value => picks.push(value) }) })
  app.mount(container)
  t.after(() => { app.unmount(); container.remove() })
  await settle()
  return { container, picks }
}
const cells = (container, scope) => Array.from(container.querySelectorAll(`[data-scope="${scope}"][role="gridcell"]`))
const cellOf = (container, scope, text) => cells(container, scope).find(node => node.textContent.trim() === text)
const pick = async (container, scope, text) => {
  const cell = cellOf(container, scope, text)
  assert.notEqual(cell, undefined, `${scope} ${text}`)
  cell.click()
  await settle()
}

test('a month calendar is drawn in place and picks the first day of a month', async t => {
  const { container, picks } = await mount(t, Calendar, { granularity: 'month' })
  assert.equal(container.querySelector('[data-scope="month-picker"][data-part="content"]')?.getAttribute('data-state'), 'open')
  assert.equal(container.querySelector('[data-scope="month-picker"][data-part="trigger"]'), null, 'no popup trigger')
  assert.equal(cells(container, 'month-picker').length, 12)
  await pick(container, 'month-picker', 'September')
  assert.deepEqual(picks, [date(2026, 9, 1)])
  assert.equal(container.querySelector('[data-scope="month-picker"][data-part="content"]')?.getAttribute('data-state'), 'open', 'a pick does not close an inline calendar')
})

test('a year calendar picks the first day of a year', async t => {
  const { container, picks } = await mount(t, Calendar, { granularity: 'year' })
  await pick(container, 'year-picker', '2027')
  assert.deepEqual(picks, [date(2027, 1, 1)])
})

test('a week calendar selects every day of the picked week and reports its first day', async t => {
  const { container, picks } = await mount(t, Calendar, { granularity: 'week' })
  await pick(container, 'week-calendar', '16')
  assert.deepEqual(picks, [date(2026, 12, 14)])
  const selected = cells(container, 'week-calendar').filter(cell => cell.getAttribute('aria-selected') === 'true')
  assert.deepEqual(selected.map(cell => cell.textContent.trim()), ['14', '15', '16', '17', '18', '19', '20'])
})

test('range calendars of every granularity commit on the second pick', async t => {
  for (const [granularity, scope, first, second, expected] of [
    ['month', 'month-range-picker', 'March', 'July', { start: date(2026, 3, 1), end: date(2026, 7, 1) }],
    ['year', 'year-range-picker', '2025', '2027', { start: date(2025, 1, 1), end: date(2027, 1, 1) }],
    ['week', 'week-range-calendar', '9', '23', { start: date(2026, 12, 7), end: date(2026, 12, 21) }],
  ]) {
    const { container, picks } = await mount(t, RangeCalendar, { granularity })
    await pick(container, scope, first)
    assert.deepEqual(picks, [], `${granularity}: a draft is not a value`)
    await pick(container, scope, second)
    assert.deepEqual(picks, [expected], granularity)
  }
})

test('a month calendar admits the month a minimum falls in, and the default stays the day calendar', async t => {
  const { container } = await mount(t, Calendar, { granularity: 'month', defaultHighlightedValue: date(2026, 5, 15), min: date(2026, 5, 20) })
  assert.equal(cellOf(container, 'month-picker', 'May').getAttribute('aria-disabled'), 'false')
  assert.equal(cellOf(container, 'month-picker', 'April').getAttribute('aria-disabled'), 'true')
  const day = await mount(t, Calendar, {})
  assert.ok(day.container.querySelector('[data-scope="calendar"][role="grid"]'))
})
