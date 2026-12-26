import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { Window } from 'happy-dom'

globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__ ??= { emit() {} }
const window = new Window({ url: 'https://sectile.test/temporal-native-reset' })
after(async () => {
  await window.happyDOM.abort()
  await window.happyDOM.close()
})
Object.assign(globalThis, {
  window, document: window.document, Node: window.Node, Element: window.Element, HTMLElement: window.HTMLElement,
  HTMLInputElement: window.HTMLInputElement, HTMLButtonElement: window.HTMLButtonElement, HTMLSelectElement: window.HTMLSelectElement,
  HTMLTextAreaElement: window.HTMLTextAreaElement, HTMLFormElement: window.HTMLFormElement, SVGElement: window.SVGElement, Event: window.Event, KeyboardEvent: window.KeyboardEvent,
  MutationObserver: window.MutationObserver, ResizeObserver: window.ResizeObserver,
})
const { createApp, createSSRApp, h, shallowRef } = await import('vue')
const { renderToString } = await import('vue/server-renderer')
const { DateField, DateRangeField, DateTimeField, DateTimeRangeField, Form, FormField, TimeField, TimeRangeField } = await import('@sectile/opus')

const settle = () => new Promise(resolve => setTimeout(resolve, 50))
const initialDate = { year: 2026, month: 12, day: 16 }, initialTime = { hour: 9, minute: 0, second: 0, millisecond: 0 }

test('a native form reset returns the fields and the values they hold to their defaults', async t => {
  const container = document.createElement('div')
  document.body.append(container)
  const values = [initialDate, { date: initialDate, time: initialTime }, initialTime]
  const app = createApp({ render: () => h('form', [DateField, DateTimeField, TimeField].map((field, index) => h('div', { class: `field-${index}` }, [
    h(field, { defaultValue: values[index], picker: true, clearable: true, clearLabel: 'Clear' }),
  ]))) })
  app.mount(container)
  t.after(() => { app.unmount(); container.remove() })
  await settle()
  const inputs = [0, 1, 2].map(index => container.querySelector(`.field-${index} input`))
  // The clear button of a field without a value stays in place, but hidden.
  const clears = () => container.querySelectorAll('button[aria-label="Clear"]:not(.opus-clear-button--hidden)').length
  const texts = () => inputs.map(input => input.value)
  const before = texts(), offered = clears()
  assert.ok(before.every(text => text !== ''))
  for (const input of inputs) {
    input.value = ''
    input.dispatchEvent(new window.InputEvent('input', { bubbles: true }))
    input.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
  }
  await settle()
  assert.deepEqual(texts(), ['', '', ''])
  assert.ok(clears() < offered)

  container.querySelector('form').reset()
  await settle()
  assert.deepEqual(texts(), before)
  assert.equal(clears(), offered)
})

const moment = { date: initialDate, time: initialTime }, title = root => root.querySelector('[data-part="year-view-trigger"]')?.textContent.trim()
for (const [name, component, defaultValue] of [
  ['DateField', DateField, initialDate], ['DateRangeField', DateRangeField, { start: initialDate, end: initialDate }],
  ['DateTimeField', DateTimeField, moment], ['DateTimeRangeField', DateTimeRangeField, { start: moment, end: moment }],
  ['TimeField', TimeField, initialTime], ['TimeRangeField', TimeRangeField, { start: initialTime, end: initialTime }],
]) {
  test(`a reset closes the picker of ${name} and shows the period of its value again`, async t => {
    const container = document.createElement('div'), told = []
    document.body.append(container)
    const app = createApp({ render: () => h('form', h(component, { defaultValue, picker: true, portal: false, 'onUpdate:highlightedValue': value => told.push(value) })) })
    app.mount(container)
    t.after(() => { app.unmount(); container.remove() })
    await settle()
    const trigger = container.querySelector('button[aria-expanded]')
    trigger.click()
    await settle()
    assert.equal(trigger.getAttribute('aria-expanded'), 'true')
    const first = title(container)
    container.querySelector('[data-part="next-month"]')?.click()
    await settle()
    if (first !== undefined) assert.equal(title(container), 'January 2027')
    told.length = 0
    container.querySelector('form').reset()
    await settle()
    assert.equal(trigger.getAttribute('aria-expanded'), 'false')
    trigger.click()
    await settle()
    assert.equal(trigger.getAttribute('aria-expanded'), 'true')
    assert.equal(title(container), first)
    assert.deepEqual(told, [], 'a reset is no move of the person')
  })
}

test('an equal bound that the page writes anew keeps the half of a time range that was chosen', async t => {
  const container = document.createElement('div'), minute = shallowRef(0), told = []
  document.body.append(container)
  const app = createApp({ render: () => h(TimeRangeField, {
    picker: true, portal: false, min: { hour: 8, minute: minute.value % 2, second: 0, millisecond: 0 }, 'data-render': minute.value, 'onUpdate:modelValue': value => told.push(value),
  }) })
  app.mount(container)
  t.after(() => { app.unmount(); container.remove() })
  await settle()
  container.querySelector('button[aria-expanded]').click()
  await settle()
  const chosen = () => Array.from(container.querySelectorAll('[role="option"][aria-selected="true"]'), option => option.textContent.trim())
  container.querySelector('[role="option"]').click()
  await settle()
  const half = chosen()
  assert.ok(half.length > 0)
  minute.value = 2
  await settle()
  assert.deepEqual(chosen(), half)
  minute.value = 3
  await settle()
  assert.deepEqual([chosen(), told], [[], []], 'another bound starts the choice again')
})

test('the label of a field names its date and time, on the server and after hydration', async t => {
  const props = { picker: true, portal: false }
  const view = label => h(Form, null, () => [
    h(FormField, { name: 'day', id: 'day', label, description: 'Help' }, () => h(DateField, props)),
    h(FormField, { name: 'moment', id: 'moment', label }, () => h(DateTimeField, props)),
    h(FormField, { name: 'moments', id: 'moments', label }, () => h(DateTimeRangeField, props)),
    h(FormField, { name: 'time', id: 'time', label }, () => h(TimeField, props)),
    h(FormField, { name: 'inline', id: 'inline', label }, () => h(TimeField, { inline: true })),
    h(FormField, { name: 'own', id: 'own', label }, () => h(DateField, { ...props, label: 'Own' })),
  ])
  const container = document.createElement('div')
  document.body.append(container)
  container.innerHTML = await renderToString(createSSRApp({ render: () => view('When') }))
  /** The words that name an element, by the order of ARIA: the elements that label it, its own label, a label for it. */
  const nameOf = (root, element) => {
    const by = (element.getAttribute('aria-labelledby') ?? '').split(' ').map(id => id && root.querySelector(`#${id}`)?.textContent.trim()).filter(Boolean)
    return by.join(' ') || element.getAttribute('aria-label') || (element.id && root.querySelector(`label[for="${element.id}"]`)?.textContent.trim()) || null
  }
  const names = () => ({
    labels: Array.from(container.querySelectorAll('label[for]'), label => container.querySelector(`#${label.getAttribute('for')}`) !== null),
    day: nameOf(container, container.querySelector('#day-control input')),
    moment: nameOf(container, container.querySelector('#moment-control input')),
    moments: [nameOf(container, container.querySelector('#moments-control')), nameOf(container, container.querySelector('#moments-control input'))],
    time: nameOf(container, container.querySelector('#time-control')),
    inline: nameOf(container, container.querySelector('[data-scope="time-picker"][role="group"][aria-labelledby]')),
    own: nameOf(container, container.querySelector('#own-control input')),
    described: container.querySelector('#day-control input').getAttribute('aria-describedby')?.split(' ').includes('day-description'),
  })
  const expected = {
    labels: [true], day: 'When', moment: 'When', moments: ['When', 'Start date'], time: 'When', inline: 'When', own: 'Own', described: true,
  }
  assert.deepEqual(names(), expected, 'on the server')
  const warnings = [], warn = console.warn
  console.warn = (...args) => { warnings.push(args.join(' ')) }
  t.after(() => { console.warn = warn })
  const app = createSSRApp({ render: () => view('When') })
  app.mount(container)
  t.after(() => { app.unmount(); container.remove() })
  await settle()
  assert.deepEqual(names(), expected, 'after hydration')
  assert.deepEqual(warnings.filter(text => /hydration/i.test(text)), [])
})
