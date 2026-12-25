// Choice lists whose content exists only while it is open: there is no connection when they are asked to open.
import assert from 'node:assert/strict'
import test from 'node:test'
import { createTestWindow } from './happy-dom.mjs'

const browserWindow = createTestWindow({ url: 'https://sectile.dev/' })
Object.assign(globalThis, {
  window: browserWindow, document: browserWindow.document, Node: browserWindow.Node,
  Element: browserWindow.Element, HTMLElement: browserWindow.HTMLElement, HTMLFormElement: browserWindow.HTMLFormElement,
  HTMLButtonElement: browserWindow.HTMLButtonElement, HTMLInputElement: browserWindow.HTMLInputElement,
  HTMLSelectElement: browserWindow.HTMLSelectElement, HTMLTextAreaElement: browserWindow.HTMLTextAreaElement,
  SVGElement: browserWindow.SVGElement, Event: browserWindow.Event, InputEvent: browserWindow.InputEvent, MutationObserver: browserWindow.MutationObserver,
  getComputedStyle: browserWindow.getComputedStyle.bind(browserWindow),
})

const { createApp, createSSRApp, h, nextTick, ref, shallowRef } = await import('vue')
const { renderToString } = await import('@vue/server-renderer')
const selects = await import('../.verification-dist/select.js')
const cascades = await import('../.verification-dist/cascade-select.js')
const { FormField, FormRoot } = await import('../.verification-dist/form.js')
const ids = ['alpha', 'beta', 'gamma']
const families = {
  Select: {
    collection: (values) => ({ items: values }),
    render: (props, values = ids) => h(selects.SelectRoot, { items: values, unmountOnExit: true, label: 'Choice', ...props }, { default: () => [
      h(selects.SelectTrigger, null, { default: () => 'Open' }),
      h(selects.SelectContent, null, { default: () => h(selects.SelectViewport, null, {
        default: () => values.map((value) => h(selects.SelectItem, { key: value, value, 'data-probe': value }, { default: () => value })),
      }) }),
    ] }),
  },
  CascadeSelect: {
    collection: (values) => ({ nodes: values.map((id) => ({ id, parentID: null })) }),
    render: (props, values = ids) => h(cascades.CascadeSelectRoot, {
      nodes: values.map((id) => ({ id, parentID: null })), unmountOnExit: true, label: 'Choice', ...props,
    }, { default: () => [
      h(cascades.CascadeSelectTrigger, null, { default: () => 'Open' }),
      h(cascades.CascadeSelectContent, null, { default: () => h(cascades.CascadeSelectColumn, { depth: 0 }, {
        default: ({ items }) => items.map((value) => h(cascades.CascadeSelectItem, { key: value, value, 'data-probe': value }, { default: () => value })),
      }) }),
    ] }),
  },
}

async function settle() {
  for (let index = 0; index < 6; index += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 5))
}
async function mount(render) {
  const host = document.createElement('div')
  document.body.append(host)
  const errors = []
  const app = createApp({ render })
  app.config.errorHandler = (error) => { errors.push(error) }
  app.mount(host)
  await settle()
  return {
    host, errors,
    probe: (name) => host.querySelector(`[data-probe="${name}"]`),
    part: (name) => host.querySelector(`[data-part="${name}"]`),
    dispose() { app.unmount(); host.remove() },
  }
}
const focused = () => document.activeElement.dataset.probe ?? document.activeElement.dataset.part
const escape = async () => {
  document.activeElement.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
  await settle()
}
const click = (detail) => function press(view) { view.part('trigger').dispatchEvent(new window.MouseEvent('click', { detail, bubbles: true, cancelable: true })) }
const key = (value) => (view) => {
  const event = new window.KeyboardEvent('keydown', { key: value, bubbles: true, cancelable: true })
  view.part('trigger').dispatchEvent(event)
  assert.equal(event.defaultPrevented, true)
}

// A key does what it does on the control of a list that is mounted.
const openings = [
  ['Select', 'click', click(1), 'pointer'], ['Select', 'Enter', click(0), 'keyboard'],
  ['Select', 'ArrowDown', key('ArrowDown'), 'keyboard'], ['Select', 'ArrowUp', key('ArrowUp'), 'keyboard'],
  ['Select', 'End', key('End'), 'keyboard'], ['Select', 'typeahead', key('g'), 'keyboard'],
  ['CascadeSelect', 'click', click(1), 'pointer'], ['CascadeSelect', 'ArrowDown', key('ArrowDown'), 'keyboard'],
  ['CascadeSelect', 'End', key('End'), 'keyboard'],
]
for (const [name, label, act, inputMethod] of openings) for (const controlled of [false, true]) {
  test(`${name}: ${label} opens content that is not mounted (${controlled ? 'controlled' : 'uncontrolled'})`, async () => {
    const expected = []
    const mounted = await mount(() => families[name].render({ unmountOnExit: false, position: false }))
    mounted.part('trigger').focus()
    for (let round = 0; round < 2; round += 1) {
      act(mounted)
      await settle()
      expected.push(focused())
      await escape()
    }
    mounted.dispose()
    // An opening always enters the list, also when nothing is chosen yet.
    assert.notEqual(expected[0], 'trigger')

    const open = ref(false), refuse = ref(true), requests = []
    const view = await mount(() => families[name].render({
      position: false, ...(controlled ? { open: open.value } : {}),
      onOpenChangeRequest: (details) => {
        requests.push(details)
        if (refuse.value) details.cancel()
      },
      'onUpdate:open': (next) => { open.value = next },
    }))
    try {
      const trigger = view.part('trigger')
      trigger.focus()
      act(view)
      await settle()
      assert.equal(view.part('content'), null, 'a refused opening mounts nothing')

      refuse.value = false
      for (let round = 0; round < 2; round += 1) {
        requests.length = 0
        act(view)
        await settle()
        assert.equal(requests.length, 1)
        assert.equal(requests[0].inputMethod, inputMethod)
        assert.equal(requests[0].trigger, trigger)
        assert.equal(trigger.getAttribute('aria-expanded'), 'true')
        assert.equal(focused(), expected[round])
        await escape()
        assert.equal(view.part('content'), null)
        assert.equal(focused(), 'trigger')
      }
      assert.deepEqual(view.errors, [])
    } finally { view.dispose() }
  })
}

for (const [name, family] of Object.entries(families)) {
  test(`${name}: a value changed while unmounted is the one the list opens on`, async () => {
    const value = ref('alpha')
    const view = await mount(() => family.render({ position: false, modelValue: value.value }))
    try {
      value.value = 'gamma'
      await settle()
      click(1)(view)
      await settle()
      assert.equal(view.probe('gamma').getAttribute('aria-selected'), 'true')
      assert.equal(view.probe('gamma').tabIndex, 0)
      key('ArrowUp')(view)
      await settle()
      assert.equal(focused(), 'beta', 'keys on the control move on from the value')
    } finally { view.dispose() }
  })

  test(`${name}: resetting a form while the list is unmounted restores the first value`, async () => {
    const view = await mount(() => h(FormRoot, null, { default: () => h(FormField, { name: 'choice' }, {
      default: () => family.render({ position: false, defaultValue: 'beta' }),
    }) }))
    try {
      const value = () => new window.FormData(view.host.querySelector('form')).get('choice')
      click(1)(view)
      await settle()
      view.probe('gamma').click()
      await settle()
      assert.equal(view.part('content'), null)
      assert.equal(value(), 'gamma')
      view.host.querySelector('form').reset()
      await settle()
      assert.equal(value(), 'beta')
      click(1)(view)
      await settle()
      assert.equal(view.probe('beta').tabIndex, 0)
      assert.equal(view.probe('beta').getAttribute('aria-selected'), 'true')
    } finally { view.dispose() }
  })

  test(`${name}: items, value and open state can change together`, async () => {
    for (const open of [false, true]) {
      const state = shallowRef({ values: ids, value: 'alpha', open })
      const emitted = []
      const view = await mount(() => family.render({
        position: false, unmountOnExit: false, modelValue: state.value.value, open: state.value.open,
        'onUpdate:modelValue': (next) => { emitted.push(next) },
      }, state.value.values))
      try {
        state.value = { values: ['delta', 'epsilon'], value: 'epsilon', open: !open }
        await settle()
        assert.deepEqual(view.errors, [])
        assert.deepEqual(emitted, [], 'the new value belongs to the new items')
        assert.equal(view.part('content').hidden, open)
        assert.equal(view.probe('epsilon').getAttribute('aria-selected'), 'true')
      } finally { view.dispose() }
    }
  })

  test(`${name}: new options keep focus in the open list`, async () => {
    const values = shallowRef(ids)
    const view = await mount(() => family.render({ position: false, defaultValue: 'alpha' }, values.value))
    try {
      key('ArrowDown')(view)
      await settle()
      assert.equal(focused(), 'alpha', 'the list opens on its value')
      view.probe('alpha').dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }))
      await settle()
      assert.equal(focused(), 'beta')
      values.value = [...ids, 'delta']
      await settle()
      assert.equal(view.part('trigger').getAttribute('aria-expanded'), 'true')
      assert.equal(focused(), 'beta')
      view.probe('beta').dispatchEvent(new window.KeyboardEvent('keydown', { key: 'End', bubbles: true, cancelable: true }))
      await settle()
      assert.equal(focused(), 'delta')
    } finally { view.dispose() }
  })

  test(`${name}: the server renders no unmounted content and names none`, async () => {
    const html = await renderToString(createSSRApp({ render: () => family.render({}) }))
    assert.doesNotMatch(html, /data-part="content"|aria-controls/u)
  })
}

test('Select: a popup open inside the list outlives new options', async () => {
  const { PopoverContent, PopoverRoot, PopoverTrigger } = await import('../.verification-dist/overlay/popover.js')
  const values = shallowRef(ids), updates = []
  const view = await mount(() => h(selects.SelectRoot, { items: values.value, defaultOpen: true, position: false, label: 'Choice' }, { default: () => [
    h(selects.SelectTrigger, null, { default: () => 'Open' }),
    h(selects.SelectContent, null, { default: () => [
      h(selects.SelectViewport, null, { default: () => values.value.map((value) => h(selects.SelectItem, { key: value, value }, { default: () => value })) }),
      h(PopoverRoot, { position: false, defaultOpen: true, 'onUpdate:open': (open) => { updates.push(open) } }, {
        default: () => [h(PopoverTrigger), h(PopoverContent, { 'data-probe': 'nested' })],
      }),
    ] }),
  ] }))
  try {
    for (const next of [[...ids, 'delta'], ids]) {
      values.value = next
      await settle()
      assert.equal(view.part('trigger').getAttribute('aria-expanded'), 'true')
      assert.equal(view.probe('nested').hidden, false)
      assert.equal(view.probe('nested').inert, false)
    }
    assert.deepEqual(updates, [])
    assert.deepEqual(view.errors, [])
  } finally { view.dispose() }
})

const combos = await import('../.verification-dist/combobox.js')
const trees = await import('../.verification-dist/tree-select.js')
/** Controls with a text input, which connect without a list. */
const editable = {
  Combobox: {
    render: (props, values = ids) => h(combos.ComboboxRoot, {
      items: values.map((id) => ({ id, label: id })), unmountOnExit: true, label: 'Choice', position: false, ...props,
    }, { default: () => [
      h(combos.ComboboxInput),
      h(combos.ComboboxContent, null, { default: () => values.map((value) => h(combos.ComboboxItem, { key: value, value, 'data-probe': value }, { default: () => value })) }),
    ] }),
    text: 'inputValue', model: (value) => value,
  },
  TreeSelect: {
    render: (props, values = ids) => h(trees.TreeSelectRoot, {
      nodes: values.map((id) => ({ id, parentID: null })), unmountOnExit: true, label: 'Choice', position: false, ...props,
    }, { default: () => [
      h(trees.TreeSelectInput),
      h(trees.TreeSelectContent, null, { default: () => values.map((value) => h(trees.TreeSelectItem, { key: value, value, 'data-probe': value }, { default: () => value })) }),
    ] }),
    text: 'query', model: (value) => value === null ? [] : [value],
  },
}
const type = (input, value, composing = false) => {
  input.value = value
  input.setSelectionRange(value.length, value.length)
  input.dispatchEvent(new window.InputEvent('input', { bubbles: true, inputType: composing ? 'insertCompositionText' : 'insertText', isComposing: composing }))
}
const expanded = (view) => view.part('input').getAttribute('aria-expanded')

for (const [name, family] of Object.entries(editable)) {
  for (const controlled of [false, true]) {
    test(`${name}: typing opens content that is not mounted and stays in the input (${controlled ? 'controlled' : 'uncontrolled'})`, async () => {
      const open = ref(false), refuse = ref(true), requests = []
      const view = await mount(() => family.render({
        ...(controlled ? { open: open.value } : {}),
        onOpenChangeRequest: (details) => { requests.push(details); if (refuse.value) details.cancel() },
        'onUpdate:open': (next) => { open.value = next },
      }))
      try {
        const input = view.part('input')
        input.focus()
        type(input, 'a')
        await settle()
        assert.equal(view.part('content'), null, 'a refused opening mounts nothing')
        assert.equal(input.value, 'a', 'the text stands')
        assert.equal(input.getAttribute('aria-controls'), null)

        refuse.value = false
        requests.length = 0
        type(input, 'al')
        await settle()
        assert.equal(expanded(view), 'true')
        assert.equal(requests.length, 1)
        assert.equal(requests[0].event.type, 'input')
        assert.equal(document.activeElement, input)
        assert.equal(input.value, 'al')
        assert.equal(input.getAttribute('aria-controls'), view.part('content').id)
        await escape()
        assert.equal(view.part('content'), null)
        assert.equal(document.activeElement, input)
        assert.deepEqual(view.errors, [])
      } finally { view.dispose() }
    })
  }

  test(`${name}: a composition survives the content it opens and new options`, async () => {
    const values = shallowRef(ids), texts = []
    const view = await mount(() => family.render({ [`onUpdate:${family.text}`]: (value) => { texts.push(value) } }, values.value))
    try {
      const input = view.part('input')
      input.focus()
      input.dispatchEvent(new window.Event('compositionstart', { bubbles: true }))
      type(input, 'ㅎ', true)
      await settle()
      input.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }))
      await settle()
      values.value = [...ids, 'delta']
      type(input, '한', true)
      await settle()
      assert.equal(input.value, '한')
      assert.equal(document.activeElement, input)
      input.dispatchEvent(new window.Event('compositionend', { bubbles: true }))
      type(input, '한')
      await settle()
      assert.equal(input.value, '한')
      assert.equal(texts.at(-1), '한')
      assert.deepEqual(view.errors, [])
    } finally { view.dispose() }
  })

  test(`${name}: requestClose asks with and without mounted content`, async () => {
    const root = ref(), requests = []
    for (const unmountOnExit of [false, true]) {
      const view = await mount(() => family.render({
        ref: root, unmountOnExit, defaultOpen: true, onOpenChangeRequest: (details) => { requests.push([details.open, details.reason]) },
      }))
      try {
        requests.length = 0
        root.value.requestClose('escape')
        await settle()
        assert.equal(expanded(view), 'false')
        root.value.requestClose()
        await settle()
        assert.deepEqual(requests, [[false, 'escape']], 'a closed popup is not asked again')
      } finally { view.dispose() }
    }
  })

  test(`${name}: the model, options and open state can change together`, async () => {
    for (const open of [false, true]) {
      const state = shallowRef({ values: ids, value: 'alpha', open }), emitted = []
      const view = await mount(() => family.render({
        unmountOnExit: false, modelValue: family.model(state.value.value), open: state.value.open,
        'onUpdate:modelValue': (next) => { emitted.push(next) },
      }, state.value.values))
      try {
        state.value = { values: ['delta', 'epsilon'], value: 'epsilon', open: !open }
        await settle()
        assert.deepEqual(view.errors, [])
        assert.deepEqual(emitted, [], 'the new value belongs to the new options')
        assert.equal(view.part('content').hidden, open)
        assert.equal(view.probe('epsilon').getAttribute('aria-selected'), 'true')
      } finally { view.dispose() }
    }
  })

  test(`${name}: resetting a form while the list is unmounted restores the first text`, async () => {
    const view = await mount(() => h(FormRoot, null, { default: () => h(FormField, { name: 'choice' }, {
      default: () => family.render({ [name === 'Combobox' ? 'defaultInputValue' : 'defaultQuery']: 'first' }),
    }) }))
    try {
      const input = view.part('input')
      type(input, 'second')
      await settle()
      await escape()
      view.host.querySelector('form').reset()
      await settle()
      assert.equal(input.value, 'first')
      type(input, 'third')
      await settle()
      assert.equal(expanded(view), 'true')
      assert.deepEqual(view.errors, [])
    } finally { view.dispose() }
  })

  test(`${name}: the server renders no unmounted content and names none`, async () => {
    const html = await renderToString(createSSRApp({ render: () => family.render({}) }))
    assert.doesNotMatch(html, /data-part="content"|aria-controls/u)
  })
}

test('Combobox: an inline list connects to an input without a layer or a position', async () => {
  const requests = []
  const view = await mount(() => editable.Combobox.render({ inline: true, unmountOnExit: false, position: undefined, defaultOpen: true, onOpenChangeRequest: (details) => { requests.push(details.reason) } }))
  try {
    const input = view.part('input'), content = view.part('content')
    assert.equal(content.style.position, '')
    assert.equal(content.dataset.placement, undefined)
    assert.equal(input.getAttribute('aria-controls'), content.id)
    input.focus()
    await escape()
    assert.deepEqual(requests, [], 'Escape belongs to the surrounding content')
    assert.equal(expanded(view), 'true')
    view.probe('beta').click()
    await settle()
    assert.equal(view.probe('beta').getAttribute('aria-selected'), 'true')
  } finally { view.dispose() }
})

test('Select: items outside a viewport are reported', async () => {
  const view = await mount(() => h(selects.SelectRoot, { items: ids, position: false }, {
    default: () => [h(selects.SelectTrigger), h(selects.SelectContent)],
  }))
  try { assert.match(view.errors[0].message, /SelectContent requires a SelectViewport/u) }
  finally { view.dispose() }
})
