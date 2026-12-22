import assert from 'node:assert/strict'
import test from 'node:test'
import { createTestWindow } from './happy-dom.mjs'

const browserWindow = createTestWindow({ url: 'http://localhost/' })
globalThis.window = browserWindow
globalThis.document = browserWindow.document
for (const name of ['Node', 'Element', 'HTMLElement', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLFormElement', 'HTMLButtonElement',
  'SVGElement', 'Event', 'InputEvent', 'MouseEvent', 'KeyboardEvent', 'MutationObserver', 'FormData']) globalThis[name] = browserWindow[name]

const { Teleport, createApp, defineComponent, h, nextTick, shallowRef } = await import('vue')
const load = name => import(`../.verification-dist/${name}.js`)
const { CheckboxRoot } = await load('checkbox')
const { CheckboxGroupRoot, CheckboxGroupItem } = await load('checkbox-group')
const { RadioGroupRoot, RadioGroupItem } = await load('radio-group')
const { SliderRoot, SliderTrack, SliderThumb } = await load('slider')
const { SwitchRoot } = await load('switch')
const { TextField } = await load('text')
const { PinInputRoot, PinInputInput } = await load('pin-input')
const { TransferRoot, TransferList, TransferItem } = await load('transfer')
const { TreeSelectRoot, TreeSelectInput, TreeSelectContent, TreeSelectItem } = await load('tree-select')
const { FormField, FormRoot, provideFormControlOwner, useCompositeFormControl } = await load('form')
const { provideFormControlReset } = await load('form/control')

const ids = ['a', 'b', 'c']
const settle = () => new Promise(resolve => setTimeout(resolve, 10))
async function mount(t, render) {
  const host = document.createElement('div')
  document.body.append(host)
  const app = createApp({ render })
  const warnings = []
  app.config.warnHandler = message => warnings.push(message)
  app.mount(host)
  const close = () => { app.unmount(); host.remove() }
  t.after(close)
  await settle()
  return { host, close, warnings, form: host.querySelector('form') }
}
const type = (input, text) => {
  input.value = text
  input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }))
}

for (const named of [true, false]) {
  test(`a reset of a plain form returns ${named ? 'named' : 'unnamed'} controls to their defaults`, async t => {
    const name = value => named ? { name: value } : {}
    const { host, form } = await mount(t, () => h('form', null, [
      h(CheckboxRoot, { defaultValue: true, ...name('checkbox') }),
      h(SwitchRoot, { ...name('switch') }),
      h(RadioGroupRoot, { items: ids, defaultValue: 'b', ...name('radio') }, () => ids.map(value => h(RadioGroupItem, { value }))),
      h(CheckboxGroupRoot, { items: ids, defaultValue: ['b'], ...name('group') }, () => ids.map(value => h(CheckboxGroupItem, { value }))),
      h(SliderRoot, { min: '0', max: '10', step: '1', defaultValue: '4', ...name('slider') }, () => h(SliderTrack, null, () => h(SliderThumb))),
      h(TextField, { defaultValue: 'one', class: 'text', ...name('text') }),
    ]))
    const read = () => ({
      checked: [...host.querySelectorAll('[aria-checked]')].map(node => node.getAttribute('aria-checked')),
      slider: host.querySelector('[role="slider"]').getAttribute('aria-valuenow'),
      text: host.querySelector('.text').value,
      data: [...new FormData(form)],
    })
    const initial = read()
    host.querySelector('[data-scope="checkbox"]').click()
    host.querySelector('[role="switch"]').click()
    host.querySelectorAll('[role="radio"]')[2].click()
    host.querySelectorAll('[data-scope="checkbox-group"][role="checkbox"], [data-scope="checkbox-group"] [role="checkbox"]')[2].click()
    host.querySelector('[role="slider"]').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }))
    await settle()
    const changed = read()
    assert.notDeepEqual(changed.checked, initial.checked)
    assert.notEqual(changed.slider, initial.slider)

    // Another form does not reach these controls, and neither does a reset the page cancels last.
    const other = document.createElement('form')
    document.body.append(other)
    other.reset()
    other.remove()
    const cancel = event => event.preventDefault()
    document.addEventListener('reset', cancel)
    form.reset()
    document.removeEventListener('reset', cancel)
    await settle()
    assert.deepEqual(read().checked, changed.checked)

    form.reset()
    await settle()
    assert.deepEqual(read(), initial)
  })
}

test('a control outside every form follows the form its submission names', async t => {
  const { host } = await mount(t, () => h('div', null, [
    h('form', { id: 'named' }),
    h('form', { id: 'other' }),
    h(SwitchRoot, { name: 'choice', form: 'named' }),
  ]))
  const checked = () => host.querySelector('[role="switch"]').getAttribute('aria-checked')
  host.querySelector('[role="switch"]').click()
  await settle()
  assert.equal(checked(), 'true')
  host.querySelector('#other').reset()
  await settle()
  assert.equal(checked(), 'true')
  host.querySelector('#named').reset()
  await settle()
  assert.equal(checked(), 'false')
})

test('a bound value stays with its owner, and the control shows it again after a reset', async t => {
  const text = shallowRef('one')
  const { host, form } = await mount(t, () => h('form', null, [
    h(TextField, { name: 'text', modelValue: text.value, 'onUpdate:modelValue': value => { text.value = value } }),
  ]))
  const input = host.querySelector('input')
  type(input, 'two')
  await settle()
  form.reset()
  await settle()
  assert.equal(text.value, 'two')
  assert.equal(input.value, 'two')
})

test('controls inside another control answer a reset, and a derived control resets once', async t => {
  const resets = []
  const Owner = defineComponent({ setup(_, { slots }) {
    const root = shallowRef(null)
    useCompositeFormControl({ root, reset: () => resets.push('owner') })
    provideFormControlOwner()
    return () => h('div', { ref: root }, slots.default())
  } })
  const Derived = defineComponent({ setup(_, { slots }) {
    provideFormControlReset(() => resets.push('derived'))
    return () => slots.default()
  } })
  const pin = () => h(PinInputRoot, { length: 3, defaultValue: '12' }, () => [0, 1, 2].map(index => h(PinInputInput, { index })))
  for (const field of [false, true]) {
    const content = () => h(Derived, null, () => h(Owner, null, pin))
    const { host, form, close } = await mount(t, () => field
      ? h(FormRoot, null, () => h(FormField, { name: 'pin' }, content)) : h('form', null, [content()]))
    const cells = () => [...host.querySelectorAll('input[data-part="input"]')].map(input => input.value)
    assert.deepEqual(cells(), ['1', '2', ''])
    resets.length = 0
    form.reset()
    await settle()
    // The browser empties the cells even though the value never changed.
    assert.deepEqual(cells(), ['1', '2', ''])
    assert.deepEqual(resets, ['derived', 'owner'])
    close()
  }
})

test('a form shown inside a control does not reset that control', async t => {
  const resets = []
  const Derived = defineComponent({ setup(_, { slots }) {
    provideFormControlReset(() => resets.push('derived'))
    return () => slots.default()
  } })
  const Control = defineComponent({ setup(_, { slots }) {
    const root = shallowRef(null)
    useCompositeFormControl({ root, reset: () => resets.push('control') })
    return () => h('div', { ref: root }, slots.default())
  } })
  const { form } = await mount(t, () => h('form', null, [h(Derived, () => h(Control, () => h(Teleport, { to: 'body' },
    h('form', { id: 'inner' }, h('div', h(TextField, { defaultValue: 'one' }))))))]))
  const inner = document.getElementById('inner'), input = inner.querySelector('input')
  type(input, 'two')
  await settle()
  inner.reset()
  await settle()
  assert.equal(input.value, 'one')
  assert.deepEqual(resets, [])
  form.reset()
  await settle()
  assert.deepEqual(resets, ['derived', 'control'])
})

test('controls stop listening for resets when they unmount', async t => {
  const add = document.addEventListener, remove = document.removeEventListener
  const listeners = new Set()
  document.addEventListener = function (type, listener, ...rest) { if (type === 'reset') listeners.add(listener); return add.call(this, type, listener, ...rest) }
  document.removeEventListener = function (type, listener, ...rest) { listeners.delete(listener); return remove.call(this, type, listener, ...rest) }
  t.after(() => { document.addEventListener = add; document.removeEventListener = remove })
  const shown = shallowRef(true), updates = []
  const { form } = await mount(t, () => h('form', null, shown.value ? [h(TextField, { defaultValue: 'one' }), h(CheckboxRoot, { 'onUpdate:modelValue': value => updates.push(value) })] : []))
  assert.equal(listeners.size, 2)
  form.reset()
  shown.value = false
  await settle()
  assert.equal(listeners.size, 0)
  assert.deepEqual(updates, [])
})

test('Transfer keeps the moves its parent took over and drops the ones it did not', async t => {
  const initial = [{ id: 'left', parentID: null }, { id: 'right', parentID: null }, { id: 'a', parentID: 'left' }, { id: 'b', parentID: 'right' }]
  for (const bound of [true, false]) {
    const nodes = shallowRef(initial), root = shallowRef(null)
    let state
    const { form, close } = await mount(t, () => h('form', null, [h(TransferRoot, {
      ref: root, nodes: nodes.value, sourceID: 'left', targetID: 'right', name: 'assigned', defaultSourceValue: ['a'], defaultSourceHighlightedValue: 'a',
      'onUpdate:nodes': value => { if (bound) nodes.value = value },
    }, { default: current => {
      state = current
      return ['source', 'target'].map(side => h(TransferList, { side, label: side }, () => (side === 'source' ? current.sourceItems : current.targetItems).map(value => h(TransferItem, { key: value, value }))))
    } })]))
    root.value.moveAll('source')
    await settle()
    assert.deepEqual(state.targetItems, ['b', 'a'])
    form.reset()
    await settle()
    assert.deepEqual(state.targetItems, bound ? ['b', 'a'] : ['b'])
    assert.deepEqual(state.sourceValue, bound ? [] : ['a'])
    close()
  }
})

test('a named TreeSelect renders its submission inside its own render', async t => {
  const { host, form, warnings } = await mount(t, () => h('form', null, [h(TreeSelectRoot, {
    nodes: ids.map(id => ({ id, parentID: null })), defaultValue: ['b'], defaultOpen: true, position: false, name: 'tree', label: 'Tree',
  }, () => [h(TreeSelectInput), h(TreeSelectContent, null, { default: () => ids.map(value => h(TreeSelectItem, { value }, () => value)) })])]))
  host.querySelector('[data-sectile-tree-select-item="c"]').dispatchEvent(new MouseEvent('click', { bubbles: true }))
  await settle()
  await nextTick()
  assert.deepEqual(new FormData(form).getAll('tree'), ['c'])
  // Production Vue throws where development Vue only warns.
  assert.deepEqual(warnings.filter(message => message.includes('ref')), [])
  form.reset()
  await settle()
  assert.deepEqual(new FormData(form).getAll('tree'), ['b'])
})

test('a TreeSelect without a submission returns to its default', async t => {
  let state
  const { host, form } = await mount(t, () => h('form', null, [h('div', [h(TreeSelectRoot, {
    nodes: ids.map(id => ({ id, parentID: null })), defaultValue: ['b'], defaultOpen: true, position: false, label: 'Tree',
  }, { default: current => {
    state = current
    return [h(TreeSelectInput), h(TreeSelectContent, null, { default: () => ids.map(value => h(TreeSelectItem, { value }, () => value)) })]
  } })])]))
  assert.equal(host.querySelector('select'), null)
  host.querySelector('[data-sectile-tree-select-item="c"]').dispatchEvent(new MouseEvent('click', { bubbles: true }))
  await settle()
  assert.deepEqual([...state.value], ['c'])
  form.reset()
  await settle()
  assert.deepEqual([...state.value], ['b'])
})
