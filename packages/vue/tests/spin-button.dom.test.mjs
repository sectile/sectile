import assert from 'node:assert/strict'
import test from 'node:test'
import { createTestWindow } from './happy-dom.mjs'

const window = createTestWindow({ url: 'http://localhost/' })
const { document } = window
Object.assign(globalThis, {
  window, document, Node: window.Node, Element: window.Element, HTMLElement: window.HTMLElement, HTMLInputElement: window.HTMLInputElement,
  SVGElement: window.SVGElement, Event: window.Event, MutationObserver: window.MutationObserver,
})
const { createApp, h, nextTick, shallowReactive } = await import('vue')
const { SpinButtonDecrement, SpinButtonIncrement, SpinButtonInput, SpinButtonRoot } = await import('../.verification-dist/spin-button.js')

/** A spin button whose owner reads `props` on every render and records what it is told. */
async function mount(t, initial) {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const host = document.createElement('div'), props = shallowReactive({ min: 0, max: 10, ...initial }), log = []
  document.body.append(host)
  const app = createApp({
    render: () => h(SpinButtonRoot, {
      ...props, 'onUpdate:modelValue': value => { log.push(value) }, 'onUpdate:draft': draft => { log.push(['draft', draft]) },
    }, () => [h(SpinButtonDecrement), h(SpinButtonInput), h(SpinButtonIncrement)]),
  })
  app.mount(host)
  await nextTick()
  const input = host.querySelector('input'), part = name => host.querySelector(`[data-part="${name}"]`)
  const pointer = (type, target) => target.dispatchEvent(new window.PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true, button: 0, pointerType: 'mouse' }))
  t.after(() => { if (host.isConnected) { app.unmount(); host.remove() } })
  return {
    app, props, log, input, increment: part('increment'), decrement: part('decrement'), pointer,
    key: key => input.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })),
    type: (text) => { input.value = text; input.dispatchEvent(new window.InputEvent('input', { inputType: 'insertText', bubbles: true })) },
    /** Lets time pass in steps of a repetition, with a render after each. */
    hold: async (times) => { t.mock.timers.tick(400); await nextTick(); for (let turn = 1; turn < times; turn += 1) { t.mock.timers.tick(50); await nextTick() } },
  }
}

test('three quick steps reach an owner that answers late as three requests, from buttons and keys', async (t) => {
  const requests = []
  const spin = await mount(t, { modelValue: '3', onStepRequest: (details) => { requests.push([details.step, details.value, details.draft]); details.cancel() } })
  for (let press = 0; press < 3; press += 1) spin.increment.click()
  for (const key of ['ArrowDown', 'ArrowDown', 'PageUp', 'PageDown']) spin.key(key)
  assert.deepEqual(requests, ['increment', 'increment', 'increment', 'decrement', 'decrement', 'page-up', 'page-down'].map(step => [step, '3', null]))
  assert.deepEqual(spin.log, [], 'no value is proposed for a step the owner took over')
  spin.props.modelValue = '6'
  await nextTick()
  assert.equal(spin.input.value, '6')
})

test('an owner that takes a step over gets the typed text once', async (t) => {
  const requests = []
  const spin = await mount(t, { modelValue: '3', onStepRequest: (details) => { requests.push(details.draft); details.cancel() } })
  spin.type('7')
  spin.key('ArrowUp'); spin.key('ArrowUp')
  assert.deepEqual(requests, ['7', null])
  assert.deepEqual(spin.log, [['draft', '7'], ['draft', null]])
})

test('a request that nobody refuses leaves the built-in calculation in charge', async (t) => {
  const requests = []
  const spin = await mount(t, { defaultValue: '3', step: 2, min: 1, max: 9, pageStep: 2, onStepRequest: ({ step }) => { requests.push(step) } })
  spin.increment.click(); spin.key('ArrowDown'); spin.key('PageUp'); spin.key('Home'); spin.key('ArrowDown'); spin.key('End')
  assert.deepEqual(spin.log, ['5', '3', '7', '1', '9'])
  // Home and End name a value, and a key at the bound has no step to ask for.
  assert.deepEqual(requests, ['increment', 'decrement', 'page-up'])
})

for (const controlled of [false, true]) test(`holding a button steps until the bound, which moves focus to the value (controlled: ${controlled})`, async (t) => {
  const spin = await mount(t, controlled ? { modelValue: '4' } : { defaultValue: '4' })
  if (controlled) Object.assign(spin.props, { 'onUpdate:modelValue': undefined })
  const values = []
  spin.props.onStepRequest = (details) => {
    if (!controlled) return
    details.cancel(); spin.props.modelValue = String(Number(details.value) + (details.step === 'increment' ? 1 : -1))
  }
  await nextTick()
  spin.increment.focus()
  spin.pointer('pointerdown', spin.increment)
  await spin.hold(3)
  assert.equal(spin.input.value, '7')
  assert.equal(document.activeElement, spin.increment)
  await spin.hold(20)
  assert.equal(spin.input.value, '10')
  assert.equal(spin.increment.disabled, true)
  assert.equal(document.activeElement, spin.input)
  values.push(...spin.log)
  await spin.hold(5)
  assert.deepEqual(spin.log, values)

  // The finished press leaves nothing that the next click could meet.
  spin.decrement.click()
  await nextTick()
  assert.equal(spin.input.value, '9')
})

test('a control that stops being read-only takes the text that it refused before', async (t) => {
  const spin = await mount(t, { modelValue: 3, readonly: true, label: 'Quantity' })
  assert.deepEqual(['aria-valuenow', 'aria-label'].map((name) => spin.input.getAttribute(name)), ['3', 'Quantity'])
  assert.deepEqual([spin.decrement, spin.increment].map((button) => button.getAttribute('aria-label')), ['Decrement', 'Increment'])
  const type = (text) => { spin.type(text); spin.input.dispatchEvent(new window.FocusEvent('blur')) }
  type('4')
  assert.deepEqual(spin.log, [])

  spin.props.readonly = false
  await nextTick()
  type('4')
  assert.deepEqual(spin.log, [['draft', '4'], '4', ['draft', null]])
  spin.increment.click()
  assert.deepEqual(spin.log.slice(3), ['4'], 'the owner still holds the former value')
})

test('the value follows its bounds, and only an owner that holds it is asked', async (t) => {
  for (const controlled of [false, true]) {
    const spin = await mount(t, { [controlled ? 'modelValue' : 'defaultValue']: 9 })
    spin.props.max = 5
    await nextTick()
    assert.equal(spin.input.value, '5')
    assert.deepEqual(spin.log, controlled ? ['5'] : [])
    spin.app.unmount()
    t.mock.timers.reset()
  }
  const late = await mount(t, { defaultValue: 12 })
  assert.equal(late.input.value, '10')
})

test('numbers in exponent form are bounds, steps and values', async (t) => {
  const spin = await mount(t, { min: 0, max: 1e-6, step: 1e-7, defaultValue: 5e-7 })
  spin.increment.click()
  assert.deepEqual(spin.log, ['0.0000006'])
})

test('a hold ends when the control becomes read-only and when it is removed', async (t) => {
  const spin = await mount(t, { defaultValue: '4' })
  spin.pointer('pointerdown', spin.increment)
  await spin.hold(2)
  spin.props.readonly = true
  await nextTick()
  await spin.hold(5)
  assert.equal(spin.input.value, '6')
  spin.props.readonly = false
  await nextTick()
  await spin.hold(5)
  assert.equal(spin.input.value, '6', 'the former press does not come back')

  spin.pointer('pointerdown', spin.decrement)
  await spin.hold(1)
  assert.equal(spin.input.value, '5')
  const told = spin.log.length
  spin.app.unmount()
  await spin.hold(5)
  assert.equal(spin.log.length, told)
})
