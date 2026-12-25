import assert from 'node:assert/strict'
import test from 'node:test'
import { createTestWindow } from './happy-dom.mjs'

const browserWindow = createTestWindow({ url: 'http://localhost/' })
Object.assign(globalThis, {
  window: browserWindow,
  document: browserWindow.document,
  Node: browserWindow.Node,
  Element: browserWindow.Element,
  HTMLElement: browserWindow.HTMLElement,
  HTMLInputElement: browserWindow.HTMLInputElement,
  SVGElement: browserWindow.SVGElement,
  Event: browserWindow.Event,
  KeyboardEvent: browserWindow.KeyboardEvent,
  FocusEvent: browserWindow.FocusEvent,
  MutationObserver: browserWindow.MutationObserver,
})

const { createApp, h, nextTick, ref } = await import('vue')
const { PinInputInput, PinInputRoot } = await import('../.verification-dist/pin-input.js')

test('PIN input reconnects changed native topology and preserves localized cell names', async () => {
  const host = document.createElement('div'); document.body.append(host)
  const options = ref({ length: 4, defaultValue: '12', as: 'div' })
  const values = [], errors = []
  const app = createApp({ render: () => h(PinInputRoot, { ...options.value, label: '인증 코드', 'onUpdate:modelValue': value => values.push(value) }, {
    default: () => Array.from({ length: options.value.length }, (_, index) => h(PinInputInput, { index, key: index, 'aria-label': `인증 코드 ${index + 1}번째 자리` })),
  }) })
  app.config.errorHandler = error => errors.push(error)
  const drain = async () => { for (let turn = 0; turn < 5; turn++) await nextTick() }
  try {
    app.mount(host); await drain()
    const root = host.querySelector('[role=group]'), originalAdd = root.addEventListener
    let listeners = 0
    root.addEventListener = function (...args) { listeners += 1; return originalAdd.apply(this, args) }
    options.value = { ...options.value, length: 6 }; await drain()
    assert.equal(listeners, 0, 'the present connection takes the new cells')
    const inputs = [...host.querySelectorAll('input')]; assert.equal(inputs.length, 6)
    inputs[2].focus(); inputs[2].value = '3'; inputs[2].dispatchEvent(new Event('input', { bubbles: true })); await drain()
    assert.deepEqual(values, ['123'])
    assert.equal(inputs[2].getAttribute('aria-label'), '인증 코드 3번째 자리')
    options.value = { ...options.value, as: 'section' }; await drain()
    assert.ok(host.querySelector('section')); const next = [...host.querySelectorAll('input')]
    const count = values.length; inputs[3].value = '9'; inputs[3].dispatchEvent(new Event('input', { bubbles: true })); await drain()
    assert.equal(values.length, count, 'retired inputs cannot propose into the replacement connection')
    next[3].focus(); next[3].value = '4'; next[3].dispatchEvent(new Event('input', { bubbles: true })); await drain()
    assert.equal(values.at(-1), '1234'); assert.deepEqual(errors, [])
  } finally { app.unmount(); host.remove() }
})

test('PIN input settles valid controlled shrink before native input and rejects queued unmount work', async () => {
  const host = document.createElement('div'); document.body.append(host)
  const options = ref({ length: 6, modelValue: '12' }); const values = [], errors = []
  const app = createApp({ render: () => h(PinInputRoot, { ...options.value, 'onUpdate:modelValue': value => values.push(value) }, {
    default: () => Array.from({ length: options.value.length }, (_, index) => h(PinInputInput, { index, key: index })),
  }) })
  app.config.errorHandler = error => errors.push(error)
  const drain = async () => { for (let turn = 0; turn < 5; turn++) await nextTick() }
  try {
    app.mount(host); await drain(); options.value = { length: 2, modelValue: '12' }; await drain()
    const inputs = [...host.querySelectorAll('input')]; assert.equal(inputs.length, 2)
    inputs[0].focus(); inputs[0].value = '3'; inputs[0].dispatchEvent(new Event('input', { bubbles: true })); await drain()
    assert.deepEqual(values, ['32']); assert.deepEqual(inputs.map(input => input.value), ['1', '2'])
    options.value = { length: 4, modelValue: '12' }; await nextTick(); const count = values.length
    app.unmount(); await drain(); assert.equal(values.length, count); assert.deepEqual(errors, [])
  } finally { app.unmount(); host.remove() }
})

test('PIN input element registration settles without recursive updates', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  const errors = []
  const app = createApp({
    render: () => h(PinInputRoot, { length: 6, defaultValue: '12' }, {
      default: () => Array.from({ length: 6 }, (_, index) => h(PinInputInput, { index })),
    }),
  })
  app.config.errorHandler = (error) => errors.push(error)

  app.mount(host)
  await nextTick()
  await nextTick()

  assert.equal(host.querySelectorAll('[data-part="input"]').length, 6)
  assert.deepEqual(errors, [])

  app.unmount()
  host.remove()
})

test('controlled PIN input preserves every character while focus advances', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  const value = ref('')
  const app = createApp({
    render: () => h(PinInputRoot, {
      length: 6,
      modelValue: value.value,
      'onUpdate:modelValue': (next) => { value.value = next },
    }, {
      default: () => Array.from({ length: 6 }, (_, index) => h(PinInputInput, { index })),
    }),
  })

  app.mount(host)
  await nextTick()
  const inputs = [...host.querySelectorAll('[data-part="input"]')]
  inputs[0].focus()

  for (const character of '123456') {
    const input = document.activeElement
    assert.ok(input instanceof HTMLInputElement)
    input.value = character
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await nextTick()
  }

  assert.equal(value.value, '123456')
  assert.deepEqual(inputs.map((input) => input.value), ['1', '2', '3', '4', '5', '6'])

  app.unmount()
  host.remove()
})

test('controlled PIN input settles a rejected native proposal after the browser edit', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  const updates = []
  const app = createApp({
    render: () => h(PinInputRoot, {
      length: 4,
      modelValue: '',
      'onUpdate:modelValue': (next) => updates.push(next),
    }, {
      default: () => Array.from({ length: 4 }, (_, index) => h(PinInputInput, { index })),
    }),
  })

  app.mount(host)
  await nextTick()
  const input = host.querySelector('[data-part="input"]')
  assert.ok(input instanceof HTMLInputElement)

  input.focus()
  input.value = '1'
  input.dispatchEvent(new Event('input', { bubbles: true }))
  assert.deepEqual(updates, ['1'])

  await nextTick()
  await Promise.resolve()
  assert.equal(input.value, '')
  assert.equal(document.activeElement, input, 'the person is back where the refused character was typed')

  app.unmount()
  host.remove()
})

/** A mounted code whose owner answers each proposal with `answer`, or none that holds a value. */
function mountPin(t, { answer, cell = {}, ...first } = {}) {
  const host = document.createElement('div'), outside = document.createElement('button')
  document.body.append(host, outside)
  const options = ref({ length: 4, ...first }), values = [], completed = [], errors = []
  const app = createApp({ render: () => h(PinInputRoot, {
    ...options.value,
    'onUpdate:modelValue': (next) => {
      values.push(next)
      if (answer !== undefined) options.value = { ...options.value, modelValue: answer(next, options.value.modelValue) }
    },
    onComplete: (value) => { completed.push(value) },
  }, { default: () => Array.from({ length: options.value.length }, (_, index) => h(PinInputInput, { index, key: index, ...cell })) }) })
  app.config.errorHandler = (error) => { errors.push(error) }
  app.mount(host)
  t.after(() => { app.unmount(); host.remove(); outside.remove(); assert.deepEqual(errors, []) })
  const cells = () => [...host.querySelectorAll('[data-part="input"]')]
  const settle = async () => { for (let turn = 0; turn < 4; turn += 1) await nextTick() }
  return {
    host, outside, options, values, completed, cells, settle,
    shown: () => cells().map(({ value }) => value || '_').join(''),
    focused: () => cells().indexOf(document.activeElement),
    key: async (key) => {
      document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
      await settle()
    },
    write: (index, text) => {
      const cell = cells()[index]
      cell.value = text
      cell.dispatchEvent(new Event('input', { bubbles: true }))
    },
  }
}

test('a correction in the middle keeps its place, whoever holds the code', async (t) => {
  for (const options of [{ defaultValue: '1234' }, { modelValue: '1234', answer: (next) => next }]) {
    const { cells, key, write, settle, shown, focused, values, completed } = mountPin(t, options)
    await settle()
    cells()[1].focus()
    await key('Delete')
    assert.deepEqual([shown(), focused()], ['134_', 1])
    write(1, '23'); await settle()
    assert.deepEqual([shown(), focused(), values, completed], ['1234', 2, ['134', '1234'], ['1234']])
    assert.deepEqual(cells().map(({ tabIndex }) => tabIndex), [-1, -1, 0, -1])
  }
})

test('an owner that writes the code in its own way, or clears it, takes the person along', async (t) => {
  const upper = mountPin(t, { modelValue: '', answer: (next) => next.toUpperCase() })
  await upper.settle()
  upper.cells()[0].focus()
  for (const letter of 'abc') { upper.write(upper.focused(), letter); await upper.settle() }
  assert.deepEqual([upper.shown(), upper.focused()], ['ABC_', 3])
  const cleared = mountPin(t, { modelValue: '', answer: (next) => next.length === 4 ? '' : next })
  await cleared.settle()
  cleared.cells()[0].focus()
  cleared.write(0, '1234'); await cleared.settle()
  assert.deepEqual([cleared.shown(), cleared.focused(), cleared.completed], ['____', 0, ['1234']])
  cleared.outside.focus()
  cleared.options.value = { ...cleared.options.value, modelValue: '12' }; await cleared.settle()
  assert.deepEqual([cleared.shown(), document.activeElement === cleared.outside], ['12__', true])
})

test('a shorter code is cut and its owner hears of it, and the person stays in a cell', async (t) => {
  const { options, values, cells, shown, focused, settle, host } = mountPin(t, { length: 6, modelValue: '123456', answer: (next) => next })
  await settle()
  cells()[5].focus()
  options.value = { ...options.value, length: 4 }; await settle()
  assert.deepEqual([shown(), values, focused(), host.querySelector('[data-complete]') !== null], ['1234', ['1234'], 3, true])
  options.value = { ...options.value, length: 5 }; await settle()
  assert.deepEqual([shown(), cells()[0].getAttribute('maxlength'), cells()[4].disabled], ['1234_', '5', false])
})

test('a password manager fills a code of an owner in any order', async (t) => {
  for (const order of [[0, 1, 2, 3], [3, 2, 1, 0], [2, 0, 3, 1]]) {
    for (const pauses of [false, true]) {
      const page = mountPin(t, { modelValue: '', answer: (next) => next })
      await page.settle()
      for (const index of order) {
        page.cells()[index].focus()
        page.write(index, String(index + 1))
        if (pauses) await page.settle()
      }
      await page.settle()
      assert.deepEqual([page.shown(), page.options.value.modelValue, page.completed], ['1234', '1234', ['1234']], `${order} ${pauses}`)
    }
  }
})

test('an application names the keyboard of a cell, and rules of a template do not disturb a typed character', async (t) => {
  const { cells, settle, options, write, shown, values } = mountPin(t, { cell: { inputmode: 'text' }, defaultValue: '1' })
  await settle()
  assert.ok(cells().every((cell) => cell.getAttribute('inputmode') === 'text'))
  cells()[1].focus()
  cells()[1].value = '2'
  options.value = { ...options.value, policies: { accept: (character) => character !== '9' } }; await settle()
  assert.equal(shown(), '12__')
  write(1, '2')
  assert.deepEqual([shown(), values], ['12__', ['12']])
  write(2, '9')
  assert.deepEqual([shown(), values], ['12__', ['12']])
})

test('PIN input keeps the active cell browser-owned until composition commits', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  const value = ref('')
  const app = createApp({
    render: () => h(PinInputRoot, {
      length: 4,
      modelValue: value.value,
      'onUpdate:modelValue': (next) => { value.value = next },
    }, {
      default: () => Array.from({ length: 4 }, (_, index) => h(PinInputInput, { index })),
    }),
  })

  app.mount(host)
  await nextTick()
  const inputs = [...host.querySelectorAll('[data-part="input"]')]
  const first = inputs[0]
  assert.ok(first instanceof HTMLInputElement)
  first.focus()
  first.dispatchEvent(new Event('compositionstart', { bubbles: true }))
  first.value = '1'
  first.dispatchEvent(new Event('input', { bubbles: true }))
  await nextTick()

  assert.equal(value.value, '')
  assert.equal(first.value, '1')
  assert.equal(document.activeElement, first)

  first.dispatchEvent(new Event('compositionend', { bubbles: true }))
  await Promise.resolve()
  await nextTick()

  assert.equal(value.value, '1')
  assert.equal(inputs[0].value, '1')
  assert.equal(document.activeElement, inputs[1])

  app.unmount()
  host.remove()
})
