import assert from 'node:assert/strict'
import test from 'node:test'
import { createTestWindow } from './happy-dom.mjs'

const window = createTestWindow({ url: 'http://localhost/' })
const observers = new Set()
window.ResizeObserver = class {
  constructor(callback) { this.callback = callback; this.targets = [] }
  observe(target) { this.targets.push(target); observers.add(this) }
  disconnect() { observers.delete(this) }
}
Object.assign(globalThis, {
  window, document: window.document, Node: window.Node, Element: window.Element, HTMLElement: window.HTMLElement, SVGElement: window.SVGElement,
  HTMLInputElement: window.HTMLInputElement, HTMLSelectElement: window.HTMLSelectElement, HTMLFormElement: window.HTMLFormElement,
  HTMLButtonElement: window.HTMLButtonElement, Event: window.Event, KeyboardEvent: window.KeyboardEvent, MouseEvent: window.MouseEvent,
  MutationObserver: window.MutationObserver, ResizeObserver: window.ResizeObserver,
})

const { createApp, createSSRApp, h, nextTick, shallowRef } = await import('vue')
const { renderToString } = await import('@vue/server-renderer')
const { CalendarCell, CalendarContent, CalendarGrid, CalendarMonthList, CalendarRoot } = await import('../.verification-dist/temporal/calendar.js')

const week = 40, title = 30, viewport = 300
const settle = async () => { for (let turn = 0; turn < 4; turn++) await nextTick(); await new Promise(resolve => setTimeout(resolve)) }
const label = ({ year, month }) => `${year}-${String(month).padStart(2, '0')}`
const day = (year, month, date) => ({ year, month, day: date })

// The parts a caller composes.
function calendar(options = {}) {
  const list = shallowRef(), top = shallowRef()
  const component = () => h(CalendarRoot, { referenceDate: day(2026, 5, 15), ...options }, () => h(CalendarContent, null, () => h(CalendarGrid, { 'aria-label': 'Day' }, () =>
    h(CalendarMonthList, { ref: list, monthLabel: label, 'onUpdate:visibleMonth': value => { top.value = value } }, {
      default: ({ weeks }) => weeks.map((days, index) => h('div', { key: index, role: 'row' }, days.map((value, column) => value === null
        ? h('div', { key: column, role: 'gridcell' })
        : h(CalendarCell, { key: column, value }, { default: state => `${value.day}${state.outsideMonth ? '!' : ''}` })))),
    }))))
  return { component, list, top }
}

async function mount(t, options) {
  const made = calendar(options), container = document.body.appendChild(document.createElement('div'))
  const app = createApp(made.component)
  app.mount(container)
  t.after(() => { app.unmount(); container.remove() })
  await settle()
  const scroller = container.querySelector('[data-part="month-list"]')
  const resize = async (height = viewport) => {
    for (const { callback, targets } of [...observers]) {
      callback(targets.map((target, index) => ({ target, contentRect: { height: index === 0 ? height : index === 1 ? (height && week * 4096) : height && title * 4096 } })))
    }
    await settle()
  }
  const scrollTo = async position => { scroller.scrollTop = position; scroller.dispatchEvent(new window.Event('scroll')); await settle() }
  const months = () => [...container.querySelectorAll('[data-part="month"]')].map(month => month.getAttribute('aria-label'))
  return { ...made, app, container, scroller, resize, scrollTo, months }
}

test('a list renders the months in view and one on each side, each day once', async t => {
  const { container, months, resize, top, scroller } = await mount(t)
  assert.deepEqual(months(), ['2026-05', '2026-06', '2026-07'], 'before it has a size')
  await resize()
  assert.deepEqual(months(), ['2026-04', '2026-05', '2026-06', '2026-07'])
  assert.deepEqual(top.value, { year: 2026, month: 5 })
  assert.ok(scroller.scrollTop > 0)
  const dates = [...container.querySelectorAll('[data-sectile-picker-date]')].map(cell => cell.dataset.sectilePickerDate)
  assert.equal(new Set(dates).size, dates.length)
  assert.equal(dates.length, 30 + 31 + 30 + 31)
  assert.ok([...container.querySelectorAll('[role="row"]')].every(row => row.children.length === 7))
  assert.ok(!container.textContent.includes('!'), 'no day is outside its month')
})

test('scrolling away keeps the highlighted month, the tab stop and a bounded number of months', async t => {
  const { container, months, resize, scrollTo, scroller, top } = await mount(t)
  await resize()
  for (let step = 1; step <= 40; step++) await scrollTo(scroller.scrollTop + 170)
  assert.ok(months().length <= 5, months().join())
  assert.equal(months()[0], '2026-05')
  assert.ok(top.value.year > 2027)
  assert.deepEqual([...container.querySelectorAll('[tabindex="0"]')].map(cell => cell.dataset.sectilePickerDate), ['2026-05-15'])
})

test('a month is shown on request, also that of the highlighted day and one the list does not reach', async t => {
  const { list, months, resize, scrollTo, scroller, top } = await mount(t)
  await resize()
  await scrollTo(scroller.scrollTop + 4000)
  list.value.showMonth({ year: 2026, month: 5 })
  await settle()
  assert.deepEqual(top.value, { year: 2026, month: 5 })
  list.value.showMonth({ year: 1700, month: 2 })
  await settle()
  assert.deepEqual(top.value, { year: 1700, month: 2 })
  assert.ok(months().includes('1700-02'))
})

test('a highlight its owner moves is shown, and one that is in view stays where it is', async t => {
  const highlighted = shallowRef(day(2026, 5, 15))
  const { container, resize, scroller, top } = await mount(t, { get highlightedValue() { return highlighted.value } })
  await resize()
  const before = scroller.scrollTop
  highlighted.value = day(2026, 6, 1)
  await settle()
  assert.equal(scroller.scrollTop, before)
  highlighted.value = day(2031, 1, 9)
  await settle()
  assert.deepEqual(top.value, { year: 2031, month: 1 })
  assert.equal(container.querySelector('[tabindex="0"]').dataset.sectilePickerDate, '2031-01-09')
})

test('arrow keys move focus into a month that was not rendered', async t => {
  const { container, months, resize } = await mount(t)
  await resize()
  const press = async (key, options) => { document.activeElement.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...options })); await settle() }
  container.querySelector('[tabindex="0"]').focus()
  await press('PageDown', { shiftKey: true })
  assert.equal(document.activeElement.dataset.sectilePickerDate, '2027-05-15')
  assert.ok(months().includes('2027-05'))
  for (let step = 0; step < 3; step++) await press('ArrowDown')
  assert.equal(document.activeElement.dataset.sectilePickerDate, '2027-06-05')
})

test('bounds end the list, and a highlight outside them starts at the nearest one', async t => {
  const { months, resize, scrollTo, top } = await mount(t, { referenceDate: day(2020, 1, 1), policies: { min: day(2026, 3, 9), max: day(2026, 4, 2) } })
  await resize()
  await scrollTo(1e6)
  assert.deepEqual(months(), ['2026-03', '2026-04'])
  assert.equal(top.value.year, 2026)
})

test('server and client render the same months, and nothing remains after unmount', async t => {
  const warnings = []
  const { warn, error } = console
  console.warn = console.error = (...values) => { warnings.push(values.join(' ')) }
  t.after(() => Object.assign(console, { warn, error }))
  for (const options of [{}, { referenceDate: day(2020, 1, 1), policies: { min: day(2026, 3, 9), max: day(2026, 4, 2) } }]) {
    const container = document.body.appendChild(document.createElement('div'))
    container.innerHTML = await renderToString(createSSRApp(calendar(options).component))
    assert.ok(container.querySelectorAll('[data-part="month"]').length >= 2)
    const app = createSSRApp(calendar(options).component)
    app.mount(container)
    await settle()
    const count = observers.size
    app.unmount()
    container.remove()
    assert.equal(observers.size, count - 1)
  }
  assert.deepEqual(warnings, [])
})
