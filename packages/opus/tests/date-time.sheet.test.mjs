import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { Window } from 'happy-dom'

globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__ ??= { emit() {} }
const window = new Window({ url: 'https://sectile.test/date-time-sheet' })
after(async () => {
  await window.happyDOM.abort()
  await window.happyDOM.close()
})
let narrow = true
Object.assign(globalThis, {
  window, document: window.document, Node: window.Node, Element: window.Element, HTMLElement: window.HTMLElement,
  HTMLInputElement: window.HTMLInputElement, SVGElement: window.SVGElement, Event: window.Event, KeyboardEvent: window.KeyboardEvent,
  MutationObserver: window.MutationObserver, ResizeObserver: window.ResizeObserver,
  matchMedia: () => ({ matches: narrow, addEventListener() {}, removeEventListener() {} }),
})
const { createApp, h, nextTick, shallowRef } = await import('vue')
const { DateField, DateTimeField, DateTimeRangeField, TemporalProvider } = await import('@sectile/opus')

const settle = () => new Promise(resolve => setTimeout(resolve, 40))
const at = (day, hour, minute = 0) => ({ date: { year: 2026, month: 8, day }, time: { hour, minute, second: 0, millisecond: 0 } })
const all = (container, selector) => Array.from(container.querySelectorAll(selector))
const texts = (container, selector) => all(container, selector).map(element => element.textContent.trim())
const focused = element => assert.ok(document.activeElement === element, document.activeElement?.outerHTML.slice(0, 160))
const pages = ['page', 'scroll']

async function open(t, component, props) {
  const model = shallowRef(props.value ?? null)
  const container = document.body.appendChild(document.createElement('div'))
  const app = createApp({ render: () => h(TemporalProvider, { formatting: { locale: 'ko-KR-u-hc-h23' } }, () => h(component, {
    picker: true, position: false, defaultHighlightedValue: { year: 2026, month: 8, day: 22 }, ...props, value: undefined,
    modelValue: model.value, 'onUpdate:modelValue': value => { model.value = value },
  })) })
  app.mount(container)
  const trigger = container.querySelector('button[aria-haspopup]')
  const show = async () => { trigger.click(); await settle(); return all(document, '[data-part="content"][data-state="open"]').at(-1) }
  t.after(() => { app.unmount(); container.remove() })
  await nextTick()
  const popup = await show()
  const times = () => all(popup, '.opus-temporal-picker__times button')
  return {
    model, popup, trigger, show, times,
    press: async element => { element.click(); await settle() },
    escape: async () => {
      document.activeElement.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
      await settle()
    },
    back: () => popup.querySelector('.opus-temporal-picker__time > button'),
    columns: () => all(popup, '[role="listbox"]'),
    option: (column, text) => all(all(popup, '[role="listbox"]')[column], '[role="option"]').find(option => option.textContent.trim() === text),
  }
}

test('a sheet shows the calendar or the time of its field, and leads from one to the other', async t => {
  for (const paging of pages) {
    const field = await open(t, DateTimeField, { paging, value: at(22, 9, 30) })
    const { popup, times, press } = field
    assert.equal(popup.dataset.placement, 'edge')
    assert.equal(popup.dataset.timeView, undefined)
    assert.equal(field.columns().length, 0, 'columns are drawn while they are shown')
    assert.deepEqual(texts(popup, '.opus-temporal-picker__times button'), ['Time 09:30'])
    await press(times()[0])
    assert.equal(popup.dataset.timeView, 'end')
    assert.equal(times()[0].getAttribute('aria-pressed'), 'true')
    assert.equal(field.back().textContent.trim(), '8월 22일 (토)')
    assert.equal(field.back().getAttribute('aria-label'), '8월 22일 (토), Choose date')
    focused(field.columns()[0])
    await press(field.option(0, '14'))
    assert.deepEqual(field.model.value, at(22, 14, 30))
    assert.deepEqual(texts(popup, '.opus-temporal-picker__times button'), ['Time 14:30'])
    await press(field.back())
    assert.equal(popup.dataset.timeView, undefined)
    focused(times()[0])
    // The marked button leads back as well.
    await press(times()[0])
    await press(times()[0])
    assert.equal(popup.dataset.timeView, undefined)
    assert.equal(times()[0].getAttribute('aria-pressed'), 'false')
  }
})

test('the two times of a range take turns, each under its own date', async t => {
  for (const paging of pages) {
    const field = await open(t, DateTimeRangeField, { paging, value: { start: at(22, 9), end: at(25, 18) } })
    const { popup, times, press } = field
    assert.deepEqual(texts(popup, '.opus-temporal-picker__times button'), ['Start 09:00', 'End 18:00'])
    await press(times()[1])
    assert.equal(field.back().textContent.trim(), '8월 25일 (화)')
    await press(times()[0])
    assert.equal(popup.dataset.timeView, 'start')
    assert.equal(field.back().textContent.trim(), '8월 22일 (토)')
    assert.deepEqual(times().map(button => button.getAttribute('aria-pressed')), ['true', 'false'])
    assert.equal(all(popup, '.opus-temporal-picker__time').length, 1)
    focused(field.columns()[0])
    await press(field.option(0, '10'))
    assert.deepEqual(field.model.value, { start: at(22, 10), end: at(25, 18) })
    assert.deepEqual(texts(popup, '.opus-temporal-picker__times button'), ['Start 10:00', 'End 18:00'])
  }
})

test('Escape leaves the time before it closes the sheet, which opens at its calendar again', async t => {
  const field = await open(t, DateTimeField, { value: at(22, 9, 30) })
  await field.press(field.times()[0])
  await field.escape()
  assert.equal(field.popup.dataset.timeView, undefined)
  assert.equal(field.popup.dataset.state, 'open')
  focused(field.times()[0])
  await field.escape()
  assert.equal(field.popup.dataset.state, 'closed')
  assert.equal((await field.show()).dataset.timeView, undefined)
  await field.press(all(document, '.opus-temporal-picker__times button').at(-1))
  field.trigger.click()
  await settle()
  assert.equal((await field.show()).dataset.timeView, undefined, 'also after it closed at the time')
})

test('a time chosen before the date is shown and kept', async t => {
  const field = await open(t, DateTimeField, {})
  assert.deepEqual(texts(field.popup, '.opus-temporal-picker__times button'), ['Time 00:00'])
  await field.press(field.times()[0])
  assert.equal(field.back().textContent.trim(), 'Select date')
  await field.press(field.option(0, '07'))
  assert.equal(field.model.value, null)
  assert.deepEqual(texts(field.popup, '.opus-temporal-picker__times button'), ['Time 07:00'])
  await field.press(field.back())
  await field.press(all(field.popup, '[data-part="cell"]').find(cell => cell.getAttribute('aria-label')?.includes('8월 20일')))
  assert.deepEqual(field.model.value, at(20, 7))
})

test('the choice of times decides what a sheet offers', async t => {
  const hours = await open(t, DateTimeField, { value: at(22, 9), timeChoices: 'hour' })
  await hours.press(hours.times()[0])
  assert.equal(hours.columns().length, 1)
  const none = await open(t, DateTimeField, { value: at(22, 9), timeChoices: false })
  assert.equal(none.times().length, 0)
  const days = await open(t, DateField, { value: at(22, 9).date })
  assert.equal(days.times().length, 0)
})

test('a popup beside its field keeps the calendar and the columns together', async t => {
  narrow = false
  t.after(() => { narrow = true })
  const field = await open(t, DateTimeRangeField, { value: { start: at(22, 9), end: at(25, 18) } })
  assert.equal(field.times().length, 0)
  assert.equal(field.columns().length, 4)
  assert.deepEqual(texts(field.popup, '.opus-temporal-picker__time > .opus-field-label'), ['Start time', 'End time'])
  await field.escape()
  assert.equal(field.popup.dataset.state, 'closed')
})
