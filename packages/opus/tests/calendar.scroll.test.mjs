import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { Window } from 'happy-dom'

globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__ ??= { emit() {} }
const window = new Window({ url: 'https://sectile.test/calendar-scroll' })
after(async () => {
  await window.happyDOM.abort()
  await window.happyDOM.close()
})
// Sizes come from the test: a viewport of 300, weeks of 40 and titles of 30 pixels.
class SizeObserver {
  constructor(callback) { this.callback = callback }
  observe(target) {
    const list = target.closest?.('[data-part="month-list"], [data-part="year-list"]')
    if (!list) return
    const height = target === list ? 300 : 4096 * (target === target.parentElement.children[0] ? 40 : 30)
    queueMicrotask(() => { if (!this.stopped) this.callback([{ target, contentRect: { height, width: 300 } }]) })
  }
  unobserve() {}
  disconnect() { this.stopped = true }
}
window.ResizeObserver = SizeObserver
Object.defineProperty(window.HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => 300 })
Object.assign(globalThis, {
  window, document: window.document, Node: window.Node, Element: window.Element, HTMLElement: window.HTMLElement,
  HTMLInputElement: window.HTMLInputElement, SVGElement: window.SVGElement, Event: window.Event, KeyboardEvent: window.KeyboardEvent,
  MutationObserver: window.MutationObserver, ResizeObserver: SizeObserver,
})
const { createApp, h, nextTick, shallowRef } = await import('vue')
const { Calendar, RangeCalendar } = await import('@sectile/opus')

const settle = () => new Promise(resolve => setTimeout(resolve, 50))
const date = (year, month, day) => ({ year, month, day })
const all = (container, selector) => Array.from(container.querySelectorAll(selector))
const months = container => all(container, '[data-part="month"]').map(month => month.getAttribute('aria-label'))
const title = container => all(container, '[data-part="year-view-trigger"]').find(button => !button.closest('[data-year-open]')).textContent.trim()
const labelled = (container, text) => all(container, '[data-part="cell"]').find(cell => cell.getAttribute('aria-label')?.includes(text))

async function mount(t, component, props, slots) {
  const container = document.body.appendChild(document.createElement('div'))
  const app = createApp({ render: () => h(component, { defaultHighlightedValue: date(2026, 12, 16), paging: 'scroll', ...(typeof props === 'function' ? props() : props) }, slots) })
  app.mount(container)
  t.after(() => { app.unmount(); container.remove() })
  await settle()
  const list = container.querySelector('[data-part="month-list"]')
  return { container, scrollBy: async distance => { list.scrollTop += distance; list.dispatchEvent(new window.Event('scroll')); await settle() } }
}

test('a scrolled calendar lists months under one weekday row and has no page buttons', async t => {
  for (const component of [Calendar, RangeCalendar]) {
    const { container, scrollBy } = await mount(t, component)
    assert.equal(all(container, '[role="columnheader"]').length, 7)
    assert.deepEqual(months(container), ['November 2026', 'December 2026', 'January 2027', 'February 2027'])
    assert.equal(all(container, '[data-part^="previous-"], [data-part^="next-"]').length, 0)
    assert.equal(title(container), 'December 2026')
    await scrollBy(300)
    assert.equal(title(container), 'January 2027')
    assert.equal(all(container, '[tabindex="0"][data-part="cell"]').length, 1)
  }
})

test('a week view and calendars of longer units keep their pages', async t => {
  for (const props of [{ defaultView: 'week' }, { granularity: 'week' }, { granularity: 'month' }, { granularity: 'year' }, { paging: 'page' }]) {
    const { container } = await mount(t, Calendar, props)
    assert.equal(all(container, '[data-part="month-list"]').length, 0, JSON.stringify(props))
    assert.ok(all(container, '[data-part^="next-"]').length > 0, JSON.stringify(props))
  }
})

test('a move of the highlight draws the two days it concerns, and the slot follows its state', async t => {
  let drawn = []
  const mark = shallowRef('a')
  const { container } = await mount(t, Calendar, undefined, { day: ({ value, text }) => { drawn.push(value.day); return `${mark.value}${text}` } })
  const cell = labelled(container, 'December 16')
  cell.focus()
  drawn = []
  cell.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }))
  await settle()
  assert.equal(document.activeElement.getAttribute('aria-label'), labelled(container, 'December 17').getAttribute('aria-label'))
  assert.ok(drawn.length <= 2, drawn.join())
  mark.value = 'b'
  await settle()
  assert.equal(labelled(container, 'December 17').textContent, 'b17')
})

test('the footer names the month in view and goes back to a day that is highlighted already', async t => {
  let state
  const { container, scrollBy } = await mount(t, Calendar, undefined, { footer: props => { state = props; return 'footer' } })
  await scrollBy(4000)
  assert.notEqual(title(container), 'December 2026')
  assert.equal(`${state.view.year}`, title(container).split(' ')[1])
  state.navigate(date(2026, 12, 16))
  await settle()
  assert.equal(title(container), 'December 2026')
})

test('a range its owner changes shows the end that moved, and a picked one stays where it is', async t => {
  const value = shallowRef({ start: date(2026, 12, 10), end: date(2026, 12, 20) })
  const { container, scrollBy } = await mount(t, RangeCalendar, () => ({ modelValue: value.value, 'onUpdate:modelValue': next => { value.value = next } }))
  value.value = { start: date(2026, 12, 10), end: date(2027, 6, 20) }
  await nextTick()
  await settle()
  assert.equal(title(container), 'June 2027')
  await scrollBy(-60)
  const shown = title(container)
  assert.equal(shown, 'May 2027')
  labelled(container, 'June 2, 2027').click()
  await settle()
  labelled(container, 'June 9, 2027').click()
  await settle()
  assert.deepEqual(value.value, { start: date(2027, 6, 2), end: date(2027, 6, 9) })
  assert.equal(title(container), shown)
})

test('the years and months behind the title scroll without buttons and lead to the chosen month', async t => {
  const { container } = await mount(t, Calendar, { max: date(2030, 5, 20) })
  all(container, '[data-part="year-view-trigger"]')[0].click()
  await settle()
  assert.equal(all(container, '[data-part^="previous-"], [data-part^="next-"]').length, 0)
  const years = all(container, '.opus-calendar-list[data-cells="year"] [data-part="cell"]')
  assert.ok(years.length >= 24 && years.length <= 72, `${years.length}`)
  assert.equal(years.find(cell => cell.tabIndex === 0).textContent, '2026')
  assert.ok(years.find(cell => cell.textContent === '2031').disabled)
  years.find(cell => cell.textContent === '2028').click()
  await settle()
  const list = container.querySelector('[data-scope="month-picker"][data-part="year-list"]')
  const shown = () => all(list, '[data-part="year"]').map(year => year.getAttribute('aria-label'))
  assert.ok(shown().includes('2028') && shown().length <= 5, shown().join())
  const trigger = container.querySelector('.opus-calendar-period-header__year')
  assert.equal(trigger.textContent.trim(), '2028')
  list.scrollTop += 200
  list.dispatchEvent(new window.Event('scroll'))
  await settle()
  assert.equal(trigger.textContent.trim(), '2029')
  assert.ok(labelled(container, 'June 2030').disabled)
  labelled(container, 'March 2029').click()
  await settle()
  assert.equal(title(container), 'March 2029')
})

test('an arrow key goes from the last months of a year to the next one', async t => {
  const { container } = await mount(t, Calendar)
  all(container, '[data-part="year-view-trigger"]')[0].click()
  await settle()
  all(container, '.opus-calendar-list[data-cells="year"] [data-part="cell"]').find(cell => cell.tabIndex === 0).click()
  await settle()
  assert.equal(document.activeElement.getAttribute('aria-label'), 'December 2026')
  document.activeElement.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }))
  await settle()
  assert.equal(document.activeElement.getAttribute('aria-label'), 'January 2027')
})

test('the year being read is the one the choice of a year starts from', async t => {
  const { container } = await mount(t, Calendar)
  all(container, '[data-part="year-view-trigger"]')[0].click()
  await settle()
  const cells = () => all(container, '.opus-calendar-list[data-cells="year"] [data-part="cell"]')
  cells().find(cell => cell.textContent === '2026').click()
  await settle()
  const list = container.querySelector('[data-scope="month-picker"][data-part="year-list"]')
  const trigger = container.querySelector('.opus-calendar-period-header__year')
  list.scrollTop += 3 * 200
  list.dispatchEvent(new window.Event('scroll'))
  await settle()
  const read = trigger.textContent.trim()
  assert.notEqual(read, '2026')
  trigger.click()
  await settle()
  assert.equal(cells().find(cell => cell.tabIndex === 0).textContent, read)
  // The year is chosen already, so the picker has no change to report.
  cells().find(cell => cell.textContent === read).click()
  await settle()
  assert.equal(document.activeElement.getAttribute('aria-label'), `December ${read}`)
})

test('focus follows a key to another year of months, on a page and in a list', async t => {
  for (const props of [{ paging: 'scroll' }, { granularity: 'week', paging: 'page' }]) {
    const { container } = await mount(t, Calendar, props)
    all(container, '[data-part="year-view-trigger"]')[0].click()
    await settle()
    all(container, '[data-scope="year-picker"][data-part="cell"]').find(cell => cell.tabIndex === 0).click()
    await settle()
    for (const [key, name] of [['PageDown', 'December 2027'], ['ArrowDown', 'March 2028'], ['PageUp', 'March 2027']]) {
      document.activeElement.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
      await settle()
      assert.equal(document.activeElement.getAttribute('aria-label'), name, JSON.stringify(props))
    }
  }
})
