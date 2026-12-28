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
const { MonthPickerCell, MonthPickerContent, MonthPickerGrid, MonthPickerRoot, MonthPickerYearList } = await import('../.verification-dist/temporal/month-picker.js')
const { YearPickerCell, YearPickerContent, YearPickerGrid, YearPickerRoot, YearPickerYearList } = await import('../.verification-dist/temporal/year-picker.js')

const week = 40, title = 30, viewport = 300
Object.defineProperty(window.HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => viewport })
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

async function mount(t, options, html = '') {
  const made = calendar(options), container = document.body.appendChild(document.createElement('div'))
  container.innerHTML = html
  const app = (html === '' ? createApp : createSSRApp)(made.component)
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

test('a list that the server rendered in another month shows the month of the browser', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date(2026, 11, 31, 12) })
  const options = { referenceDate: undefined }, html = await renderToString(createSSRApp(calendar(options).component))
  assert.ok(html.includes('aria-label="2026-12"'))
  t.mock.timers.setTime(new Date(2027, 0, 2, 12).getTime())
  const { container, resize, top } = await mount(t, options, html)
  await resize()
  assert.deepEqual(top.value, { year: 2027, month: 1 })
  assert.deepEqual([...container.querySelectorAll('[tabindex="0"], [aria-current]')].map(cell => cell.dataset.sectilePickerDate), ['2027-01-02'])
})

async function mountPeriods(t, { root, content, grid, list, cell, rows }, props) {
  const shown = shallowRef(), top = shallowRef(), container = document.body.appendChild(document.createElement('div'))
  const app = createApp(() => h(root, { inline: true, ...props }, () => (content ? slot => h(content, null, slot) : slot => slot())(() => h(grid, { 'aria-label': 'Period' }, () =>
    h(list, { ref: shown, ...(list === MonthPickerYearList ? { yearLabel: value => String(value.year), 'onUpdate:visibleYear': value => { top.value = value.year } } : {}) }, {
      default: state => state[rows].map((values, index) => h('div', { key: index, role: 'row' }, values.map((value, column) => h(cell, { key: column, value }, () => value.month ?? value.year)))),
    })))))
  app.mount(container)
  t.after(() => { app.unmount(); container.remove() })
  await settle()
  for (const { callback, targets } of [...observers]) {
    callback(targets.map((target, index) => ({ target, contentRect: { height: index === 0 ? viewport : (index === 1 ? week : list === MonthPickerYearList ? title : 0) * 4096 } })))
  }
  await settle()
  return { container, shown, top, scroller: container.querySelector('[data-part="year-list"]'), cells: () => [...container.querySelectorAll('[role="gridcell"]')] }
}
const monthParts = { root: MonthPickerRoot, content: MonthPickerContent, grid: MonthPickerGrid, list: MonthPickerYearList, cell: MonthPickerCell, rows: 'months' }
const yearParts = { root: YearPickerRoot, content: YearPickerContent, grid: YearPickerGrid, list: YearPickerYearList, cell: YearPickerCell, rows: 'years' }

test('the months of many years scroll in one list with a bounded number of cells', async t => {
  const { container, shown, top, scroller, cells } = await mountPeriods(t, monthParts, { defaultHighlightedValue: day(2026, 5, 1) })
  assert.equal(top.value, 2026)
  assert.equal(scroller.scrollTop, 100 * (4 * week + title))
  for (let step = 0; step < 30; step++) { scroller.scrollTop += 200; scroller.dispatchEvent(new window.Event('scroll')); await settle() }
  assert.ok(top.value > 2050)
  // Three years in view, one on each side and the highlighted one.
  assert.ok(cells().length <= 72, `${cells().length}`)
  assert.equal(container.querySelectorAll('[tabindex="0"]').length, 1)
  shown.value.showYear({ year: 2026 })
  await settle()
  assert.equal(top.value, 2026)
})

test('the years scroll in one list, start in the middle and end at the page of a bound', async t => {
  const { cells, scroller } = await mountPeriods(t, yearParts, { defaultHighlightedValue: day(2026, 1, 1), policies: { min: day(2020, 1, 1), max: day(2040, 1, 1) } })
  const years = cells().map(cell => Number(cell.textContent))
  assert.deepEqual([years[0], years.at(-1)], [2020, 2043])
  assert.equal(new Set(years).size, years.length)
  assert.equal(cells().filter(cell => cell.disabled).length, 3)
  assert.equal(cells().find(cell => cell.tabIndex === 0).textContent, '2026')
  const far = await mountPeriods(t, yearParts, { defaultHighlightedValue: day(2026, 1, 1) })
  // The page of three rows lies in the middle of the viewport.
  assert.equal(far.scroller.scrollTop % (3 * week), 3 * week - (viewport - 3 * week) / 2 % (3 * week))
  assert.ok(scroller.scrollTop <= 0)
})

test('a grid in the page works without a content part around it', async t => {
  const { container } = await mountPeriods(t, { ...monthParts, content: undefined }, { defaultHighlightedValue: day(2026, 12, 1) })
  container.querySelector('[tabindex="0"]').focus()
  document.activeElement.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }))
  await settle()
  assert.equal(document.activeElement.getAttribute('data-sectile-picker-month'), '2027-01')
})
