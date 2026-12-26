import assert from 'node:assert/strict'
import test from 'node:test'
import { execFileSync } from 'node:child_process'
import { createTestWindow } from './happy-dom.mjs'

const browserWindow = createTestWindow({ url: 'http://localhost/' })
globalThis.window = browserWindow
globalThis.document = browserWindow.document
for (const name of ['Node', 'Element', 'HTMLElement', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLFormElement', 'HTMLButtonElement', 'SVGElement', 'Event', 'MouseEvent', 'KeyboardEvent', 'MutationObserver', 'FormData']) {
  globalThis[name] = browserWindow[name]
}
const { createApp, h, nextTick, shallowRef, KeepAlive } = await import('vue')
const { TransferRoot: Root, TransferList: List, TransferItem: Item, TransferMove: Move } = await import('../.verification-dist/transfer.js')
const { HostProvider } = await import('../.verification-dist/host-provider.js')
const { FormRoot, FormField, FormLabel } = await import('../.verification-dist/form.js')

const nodes = [
  { id: 'left', parentID: null }, { id: 'right', parentID: null },
  { id: 'a', parentID: 'left' }, { id: 'b', parentID: 'left' }, { id: 'c', parentID: 'right' },
]
const lists = { sourceID: 'left', targetID: 'right' }
const drain = async () => { for (let turn = 0; turn < 5; turn++) await nextTick() }
const item = (host, id) => [...host.querySelectorAll('[data-part="item"]')].find((element) => element.textContent === id)
const pane = (host, side) => host.querySelector(`[data-part="${side}"]`)
const current = (host, side) => pane(host, side).getAttribute('aria-activedescendant')
const click = (node) => node.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
const key = (node, value, extra = {}) => {
  const event = new KeyboardEvent('keydown', { key: value, bubbles: true, cancelable: true, ...extra })
  node.dispatchEvent(event)
  return event.defaultPrevented
}

function parts(state, options = {}) {
  return [
    h(List, { side: 'source', label: 'Available' }, () => state.sourceItems.map((id) => h(Item, { key: id, value: id }, () => id))),
    h(Move, { from: 'source' }, () => 'Assign'),
    h(Move, { from: 'target' }, () => 'Remove'),
    h(List, { side: 'target', label: 'Assigned', as: options.targetAs ?? 'div' },
      () => options.unmounted ? [] : state.targetItems.map((id) => h(Item, { key: id, value: id }, () => id))),
  ]
}

function mount(render) {
  const host = document.createElement('div')
  document.body.append(host)
  const app = createApp({ render })
  app.mount(host)
  return { host, close() { app.unmount(); host.remove() } }
}

/** A root whose slot state is kept for the test, together with everything that it told. */
function mountRoot(props, slot = parts) {
  const root = shallowRef(), told = []
  let state
  const listeners = {}
  for (const name of ['nodes', 'sourceValue', 'targetValue', 'sourceHighlightedValue', 'targetHighlightedValue']) {
    listeners[`onUpdate:${name}`] = (value) => told.push([name, name === 'nodes' ? value.map(({ id }) => id).join() : value])
  }
  listeners.onMove = ({ from, ids }) => told.push(['move', from, ids])
  listeners.onActivate = (side, id) => told.push(['activate', side, id])
  const mounted = mount(() => h(Root, { ref: root, nodes, ...lists, ...listeners, ...props() }, {
    default: (published) => {
      state = published
      return slot(published)
    },
  }))
  return { ...mounted, root, told, state: () => state }
}

test('Transfer SSR needs no DOM globals and renders both lists and one encoding of what was assigned', () => {
  const module = new URL('../.verification-dist/transfer.js', import.meta.url).href
  const html = execFileSync(process.execPath, ['--input-type=module', '-e', `
    import { createSSRApp, h } from 'vue'
    import { renderToString } from '@vue/server-renderer'
    import { TransferRoot, TransferList, TransferItem, TransferMove } from ${JSON.stringify(module)}
    import { FormRoot, FormField, FormLabel } from ${JSON.stringify(new URL('../.verification-dist/form.js', import.meta.url).href)}
    import { HostProvider } from ${JSON.stringify(new URL('../.verification-dist/host-provider.js', import.meta.url).href)}
    if (typeof document !== 'undefined') throw Error('DOM present')
    const nodes = ${JSON.stringify(nodes)}
    const root = () => h(TransferRoot, {
      nodes, sourceID: 'left', targetID: 'right', defaultSourceValue: ['a'],
    }, { default: (state) => [
      ...['source', 'target'].map((side) => h(TransferList, { side, label: side }, { default: () => state[side + 'Items'].map((id) => h(TransferItem, { value: id }, () => id)) })),
      h(TransferMove, { from: 'source' }), h(TransferMove, { from: 'target' }),
    ] })
    console.log(await renderToString(createSSRApp({ render: () => h(HostProvider, { direction: 'rtl' }, () =>
      h(FormRoot, null, { default: () => h(FormField, { name: 'assigned' }, { default: () => [h(FormLabel, null, () => 'Assigned'), root()] }) })) })))
  `], { cwd: new URL('..', import.meta.url), encoding: 'utf8' })
  const template = document.createElement('template')
  template.innerHTML = html
  assert.deepEqual([...template.content.querySelectorAll('[role="listbox"]')].map((list) => list.getAttribute('dir')), ['rtl', 'rtl'])
  assert.equal(template.content.querySelector('[data-part="target"]').getAttribute('aria-labelledby'), template.content.querySelector('[data-part="label"]').id)
  assert.equal(template.content.querySelectorAll('select[name="assigned"]').length, 1)
  const options = [...template.content.querySelectorAll('select option')]
  assert.deepEqual(options.map((option) => option.value), ['c'])
  assert.equal(options[0].hasAttribute('selected'), true)
  assert.equal(template.content.querySelector('[data-transfer-side="source"][data-part="item"]').getAttribute('aria-selected'), 'true')
  assert.deepEqual([...template.content.querySelectorAll('[data-part="move"]')].map((button) => button.hasAttribute('disabled')), [false, true])
})

test('Transfer keys and presses move items, and the form submits what was assigned and not what is chosen', async () => {
  const root = shallowRef()
  let state
  const mounted = mount(() => h('form', null, [h(Root, { ref: root, nodes, ...lists, name: 'assigned' }, {
    default: (published) => {
      state = published
      return parts(published)
    },
  })]))
  try {
    await drain()
    pane(mounted.host, 'source').focus()
    key(pane(mounted.host, 'source'), ' ')
    await drain()
    assert.deepEqual(state.sourceValue, ['a'])
    assert.deepEqual(new FormData(mounted.host.querySelector('form')).getAll('assigned'), ['c'])
    assert.equal(key(pane(mounted.host, 'source'), 'ArrowRight', { ctrlKey: true }), true)
    await drain()
    assert.deepEqual(state.sourceItems, ['b'])
    assert.deepEqual(state.targetItems, ['c', 'a'])
    assert.deepEqual(state.sourceValue, [])
    assert.equal(current(mounted.host, 'source'), item(mounted.host, 'b').id)
    assert.equal(document.activeElement === pane(mounted.host, 'source'), true)
    assert.equal(item(mounted.host, 'a').closest('[role="listbox"]') === pane(mounted.host, 'target'), true)
    assert.deepEqual([...mounted.host.querySelector('select').selectedOptions].map((option) => option.value), ['c', 'a'])
    assert.equal(mounted.host.querySelectorAll('[name="assigned"]').length, 1)
    click(item(mounted.host, 'a'))
    await drain()
    assert.equal(root.value.move('target'), true)
    await drain()
    assert.deepEqual(state.targetItems, ['c'])
  } finally { mounted.close() }
})

test('a move part is disabled exactly while its move takes nothing along', async () => {
  const readonly = shallowRef(false), policies = shallowRef({})
  const { host, close, root, state } = mountRoot(() => ({ disabledItems: ['a'], readonly: readonly.value, policies: policies.value }), (published) => [
    ...parts(published),
    h(Move, { from: 'source', all: true }, () => 'Assign all'), h(Move, { from: 'target', all: true }, () => 'Remove all'),
  ])
  const buttons = () => [...host.querySelectorAll('[data-part="move"]')].map((button) => !button.disabled)
  try {
    await drain()
    assert.deepEqual(buttons(), [false, false, true, true])
    click(item(host, 'b'))
    await drain()
    assert.deepEqual(buttons(), [true, false, true, true])
    policies.value = { capacity: { target: 1 } }
    await drain()
    assert.deepEqual(buttons(), [false, false, false, true], 'the other list has no room')
    policies.value = { canMove: (id) => id !== 'b' }
    await drain()
    assert.deepEqual(buttons(), [false, false, false, true], 'nothing may go')
    policies.value = {}
    await drain()
    click(host.querySelectorAll('[data-move="all"]')[0])
    await drain()
    assert.deepEqual(state().sourceItems, ['a'])
    assert.deepEqual(state().targetItems, ['c', 'b'])
    assert.deepEqual(buttons(), [false, false, false, true])
    readonly.value = true
    await drain()
    assert.deepEqual(buttons(), [false, false, false, false])
    assert.equal(root.value.moveAll('target'), false)
    readonly.value = false
    await drain()
    assert.equal(root.value.moveAll('target'), true)
    await drain()
    assert.deepEqual(state().sourceItems, ['a', 'c', 'b'])
    assert.deepEqual(buttons(), [false, false, true, false])
  } finally { close() }
})

test('a button that has moved all it could hands the focus to its list', async () => {
  const disabled = shallowRef(false)
  const { host, close, root } = mountRoot(() => ({ defaultSourceValue: ['a'], disabled: disabled.value }))
  try {
    await drain()
    const [assign, remove] = host.querySelectorAll('[data-part="move"]')
    assign.focus()
    click(assign)
    await drain()
    assert.equal(assign.disabled, true)
    assert.equal(document.activeElement === pane(host, 'source'), true)
    assert.equal(current(host, 'source'), item(host, 'b').id)

    click(item(host, 'c'))
    await drain()
    remove.focus()
    click(item(host, 'b'))
    await drain()
    remove.focus()
    root.value.move('source')
    await drain()
    assert.equal(assign.disabled, true)
    assert.equal(document.activeElement === remove, true, 'the focus was not on the button that is disabled')
    disabled.value = true
    await drain()
    assert.equal(remove.disabled, true)
    assert.equal(document.activeElement === pane(host, 'target'), false, 'a disabled list takes no focus')
  } finally { close() }
})

test('a move part of the application does nothing while it is disabled or its press is taken', async () => {
  const taken = shallowRef(false), disabled = shallowRef(true)
  const { host, close, state } = mountRoot(() => ({ defaultSourceValue: ['a'] }), (published) => [
    ...parts(published).filter((part) => part.type !== Move),
    h(Move, { from: 'source', as: 'span', disabled: disabled.value, onClick: (event) => { if (taken.value) event.preventDefault() } }, () => 'Assign'),
  ])
  try {
    await drain()
    const part = host.querySelector('[data-part="move"]')
    assert.equal(part.hasAttribute('disabled'), true)
    click(part)
    await drain()
    assert.deepEqual(state().targetItems, ['c'])
    disabled.value = false
    taken.value = true
    await drain()
    assert.equal(part.hasAttribute('disabled'), false)
    click(part)
    await drain()
    assert.deepEqual(state().targetItems, ['c'])
    taken.value = false
    click(part)
    await drain()
    assert.deepEqual(state().targetItems, ['c', 'a'])
  } finally { close() }
})

test('a move by the application needs no list, and does nothing while the component is hidden', async () => {
  const active = shallowRef(true), root = shallowRef()
  let state
  const mounted = mount(() => h(HostProvider, { active: active.value }, () => h(Root, { ref: root, nodes, ...lists }, { default: (published) => {
    state = published
    return h('p', published.targetItems.join())
  } })))
  try {
    assert.equal(root.value.move('source', ['a']), true)
    await drain()
    assert.equal(mounted.host.querySelector('p').textContent, 'c,a')
    active.value = false
    await drain()
    assert.equal(root.value.move('source', ['b']), false)
    assert.deepEqual(state.targetItems, ['c', 'a'])
  } finally { mounted.close() }
})

test('a row shows its item only in the list that holds it', async () => {
  const disabledItems = shallowRef([]), states = {}
  const row = (id, side) => h(Item, { key: id, value: id }, { default: (state) => {
    states[`${side} ${id}`] = `${state.selected ? 'selected ' : ''}${state.disabled ? 'disabled' : 'enabled'}`
    return id
  } })
  const { host, close, root } = mountRoot(() => ({ disabledItems: disabledItems.value, defaultSourceValue: ['a'] }), () => ['source', 'target'].map((side) =>
    h(List, { side }, () => ['a', 'b'].map((id) => row(id, side)))))
  const hidden = () => [...host.querySelectorAll('[data-part="item"]')].map((element) => element.hidden)
  try {
    await drain()
    assert.deepEqual(hidden(), [false, false, true, true])
    assert.deepEqual(states, { 'source a': 'selected enabled', 'source b': 'enabled', 'target a': 'enabled', 'target b': 'enabled' })
    disabledItems.value = ['b']
    await drain()
    assert.deepEqual(states, { 'source a': 'selected enabled', 'source b': 'disabled', 'target a': 'enabled', 'target b': 'enabled' })
    root.value.move('source')
    await drain()
    assert.deepEqual(hidden(), [true, false, false, true])
    assert.deepEqual(states, { 'source a': 'enabled', 'source b': 'disabled', 'target a': 'enabled', 'target b': 'enabled' })
    root.value.focus()
    assert.equal(document.activeElement === pane(host, 'target'), true)
  } finally { close() }
})

test('a controlled move waits for the owner, who then hears what it did to the choice', async () => {
  const held = {
    nodes: shallowRef(nodes), sourceValue: shallowRef(['a']), targetValue: shallowRef(['c']),
    sourceHighlightedValue: shallowRef('a'), targetHighlightedValue: shallowRef('c'),
  }
  const moves = [], told = []
  let state
  const props = () => Object.fromEntries(Object.entries(held).flatMap(([name, { value }]) => [
    [name, value],
    [`onUpdate:${name}`, (next) => {
      told.push(name)
      if (name !== 'nodes') held[name].value = next
    }],
  ]))
  const mounted = mount(() => h(Root, { ...lists, controlled: true, ...props(), onMove: (moved) => moves.push(moved) }, {
    default: (published) => {
      state = published
      return parts(published)
    },
  }))
  try {
    await drain()
    pane(mounted.host, 'source').focus()
    click(mounted.host.querySelector('[data-part="move"]'))
    await drain()
    assert.deepEqual(told, ['nodes'])
    assert.equal(moves.length, 1)
    assert.deepEqual({ from: moves[0].from, ids: moves[0].ids }, { from: 'source', ids: ['a'] })
    assert.deepEqual(state.sourceItems, ['a', 'b'])
    assert.deepEqual(state.sourceValue, ['a'])
    assert.equal(state.sourceHighlightedValue, 'a')

    held.nodes.value = moves[0].nodes
    await drain()
    assert.deepEqual(told, ['nodes', 'sourceValue', 'sourceHighlightedValue'])
    assert.deepEqual(state.sourceItems, ['b'])
    assert.deepEqual(state.sourceValue, [])
    assert.deepEqual(state.targetItems, ['c', 'a'])
    assert.equal(state.sourceHighlightedValue, 'b')
    assert.equal(moves.length, 1)
    assert.equal(current(mounted.host, 'source'), item(mounted.host, 'b').id)
  } finally { mounted.close() }
})

test('moved records keep every field, also through v-model', async () => {
  const records = shallowRef(nodes.map((node) => ({ ...node, label: `Name of ${node.id}` })))
  const before = records.value.find(({ id }) => id === 'b')
  const { host, close, state } = mountRoot(() => ({ nodes: records.value, 'onUpdate:nodes': (next) => { records.value = next } }))
  try {
    await drain()
    click(item(host, 'a'))
    await drain()
    click(host.querySelector('[data-part="move"]'))
    await drain()
    assert.deepEqual(records.value.find(({ id }) => id === 'a'), { id: 'a', parentID: 'right', label: 'Name of a' })
    assert.equal(records.value.find(({ id }) => id === 'b') === before, true)
    assert.deepEqual(state().targetItems, ['c', 'a'])
    records.value = [...records.value, { id: 'd', parentID: 'left', label: 'Name of d' }]
    await drain()
    assert.deepEqual(state().sourceItems, ['b', 'd'])
  } finally { close() }
})

test('the application hears of a move, and of an activated item, after the values that they changed', async () => {
  const { host, close, told } = mountRoot(() => ({ defaultSourceValue: ['a'], defaultSourceHighlightedValue: 'a' }))
  try {
    await drain()
    click(host.querySelector('[data-part="move"]'))
    assert.deepEqual(told.at(-1), ['move', 'source', ['a']])
    assert.deepEqual(told.slice(0, -1).map(([name]) => name).sort(), ['nodes', 'sourceHighlightedValue', 'sourceValue'])
    told.length = 0
    pane(host, 'source').focus()
    key(pane(host, 'source'), 'Enter')
    assert.deepEqual(told, [['sourceValue', ['b']], ['activate', 'source', 'b']])
  } finally { close() }
})

test('Transfer uses one form participant, the assigned label, inherited defaults and an uncontrolled reset', async () => {
  const disabled = shallowRef(false), readonly = shallowRef(false)
  let state
  const mounted = mount(() => h(FormRoot, null, { default: () => h(FormField, { name: 'assigned', required: true, disabled: disabled.value, readonly: readonly.value }, { default: () => [
    h(FormLabel, null, () => 'Assigned deliveries'),
    h(Root, { nodes, ...lists, defaultSourceValue: ['a'] }, { default: (published) => {
      state = published
      return parts(published)
    } }),
  ] }) }))
  try {
    await drain()
    const form = mounted.host.querySelector('form'), select = mounted.host.querySelector('select'), target = pane(mounted.host, 'target')
    const assigned = () => [...select.selectedOptions].map((option) => option.value)
    assert.equal(target.getAttribute('aria-labelledby'), mounted.host.querySelector('[data-part="label"]').id)
    assert.equal(select.name, 'assigned')
    assert.equal(select.required, true)
    click(mounted.host.querySelector('[data-part="move"]'))
    await drain()
    assert.deepEqual(state.targetItems, ['c', 'a'])
    form.reset()
    await new Promise((resolve) => setTimeout(resolve, 5))
    await drain()
    assert.deepEqual(state.targetItems, ['c'])
    assert.deepEqual(state.sourceValue, ['a'])
    assert.deepEqual(assigned(), ['c'], 'what the browser took back is chosen again')
    assert.equal(mounted.host.querySelectorAll('[name="assigned"]').length, 1)
    readonly.value = true
    await drain()
    assert.equal(mounted.host.querySelector('[data-part="move"]').disabled, true)
    assert.equal(target.getAttribute('aria-readonly'), 'true')
    disabled.value = true
    await drain()
    assert.equal(select.disabled, true)
    assert.equal(target.getAttribute('tabindex'), '-1')
  } finally { mounted.close() }
})

test('a reset keeps the moves that the application took over and lets go of a choice that went with them', async () => {
  const held = shallowRef(nodes)
  let state
  const mounted = mount(() => h('form', null, [h(Root, {
    nodes: held.value, ...lists, name: 'assigned', defaultSourceValue: ['a'], defaultSourceHighlightedValue: 'a',
    'onUpdate:nodes': (next) => { held.value = next },
  }, { default: (published) => {
    state = published
    return parts(published)
  } })]))
  try {
    await drain()
    click(mounted.host.querySelector('[data-part="move"]'))
    await drain()
    mounted.host.querySelector('form').reset()
    await new Promise((resolve) => setTimeout(resolve, 5))
    await drain()
    assert.deepEqual(state.targetItems, ['c', 'a'])
    assert.deepEqual(state.sourceValue, [])
    assert.equal(state.sourceHighlightedValue, 'b')
    assert.deepEqual([...mounted.host.querySelector('select').selectedOptions].map((option) => option.value), ['c', 'a'])
  } finally { mounted.close() }
})

test('Transfer keeps its state while it is hidden and has listeners only while it is shown', async () => {
  const active = shallowRef(true), visible = shallowRef(true), listeners = new Map()
  let reads = 0, state
  const input = nodes.map((node) => ({ get id() { reads++; return node.id }, parentID: node.parentID }))
  const { addEventListener, removeEventListener } = HTMLElement.prototype
  HTMLElement.prototype.addEventListener = function (type, listener, ...rest) {
    if (this.dataset.scope === 'transfer' && ['source', 'target'].includes(this.dataset.part)) {
      listeners.set(this, (listeners.get(this) ?? new Set()).add(listener))
    }
    return addEventListener.call(this, type, listener, ...rest)
  }
  HTMLElement.prototype.removeEventListener = function (type, listener, ...rest) {
    listeners.get(this)?.delete(listener)
    return removeEventListener.call(this, type, listener, ...rest)
  }
  const count = () => [...listeners.values()].reduce((sum, set) => sum + set.size, 0)
  let mounted
  try {
    mounted = mount(() => h(HostProvider, { active: active.value }, () => h(KeepAlive, null, { default: () => visible.value
      ? h(Root, { nodes: input, ...lists }, { default: (published) => {
        state = published
        return parts(published)
      } })
      : null })))
    await drain()
    const shown = count()
    assert.equal(shown > 0, true)
    click(item(mounted.host, 'a'))
    await drain()
    const before = reads
    for (let cycle = 0; cycle < 3; cycle++) {
      active.value = false
      await drain()
      assert.equal(count(), 0)
      assert.equal(item(mounted.host, 'a').getAttribute('aria-selected'), 'true')
      assert.equal(item(mounted.host, 'a').getAttribute('aria-disabled'), 'true')
      assert.equal(pane(mounted.host, 'source').getAttribute('aria-disabled'), 'true')
      assert.equal(mounted.host.querySelector('[data-part="move"]').disabled, true)
      active.value = true
      await drain()
      assert.equal(count(), shown)
      assert.equal(item(mounted.host, 'a').getAttribute('aria-disabled'), null)
      assert.equal(mounted.host.querySelector('[data-part="move"]').disabled, false)
    }
    visible.value = false
    await drain()
    assert.equal(count(), 0)
    visible.value = true
    await drain()
    assert.equal(count(), shown)
    assert.deepEqual(state.sourceValue, ['a'])
    assert.equal(reads, before)
    mounted.close()
    mounted = undefined
    assert.equal(count(), 0)
  } finally {
    mounted?.close()
    HTMLElement.prototype.addEventListener = addEventListener
    HTMLElement.prototype.removeEventListener = removeEventListener
  }
})

test('other elements for a list or its items keep the place and the focus', async () => {
  const as = shallowRef('div'), unmounted = shallowRef(false)
  const { host, close, root, state } = mountRoot(
    () => ({ defaultTargetHighlightedValue: 'c' }),
    (published) => parts(published, { targetAs: as.value, unmounted: unmounted.value }),
  )
  try {
    await drain()
    root.value.focus('target')
    as.value = 'section'
    await drain()
    assert.equal(pane(host, 'target').tagName, 'SECTION')
    assert.equal(document.activeElement === pane(host, 'target'), true)
    assert.equal(state().targetHighlightedValue, 'c')
    unmounted.value = true
    await drain()
    assert.equal(current(host, 'target'), null)
    assert.equal(state().targetHighlightedValue, 'c')
    unmounted.value = false
    await drain()
    assert.equal(current(host, 'target'), item(host, 'c').id)
  } finally { close() }
})

test('two lists that change their sides go on with the items of the other side', async () => {
  const sides = shallowRef(['source', 'target'])
  const { host, close, state } = mountRoot(() => ({}), (published) => sides.value.map((side, index) =>
    h(List, { key: index, side, label: side }, () => published[`${side}Items`].map((id) => h(Item, { key: id, value: id }, () => id)))))
  try {
    await drain()
    const [first] = host.querySelectorAll('[role="listbox"]')
    sides.value = ['target', 'source']
    await drain()
    assert.equal(first.dataset.part, 'target')
    first.focus()
    key(first, ' ')
    await drain()
    assert.deepEqual([state().sourceValue, state().targetValue], [[], ['c']])
    click(item(host, 'a'))
    await drain()
    assert.deepEqual([state().sourceValue, state().targetValue], [['a'], ['c']])
  } finally { close() }
})

test('items that the application takes away leave the choice without a move', async () => {
  const input = shallowRef(nodes)
  const { host, close, state, told } = mountRoot(() => ({ nodes: input.value, defaultSourceValue: ['a'], defaultSourceHighlightedValue: 'a' }))
  try {
    await drain()
    input.value = nodes.filter((node) => node.id !== 'a')
    await drain()
    assert.deepEqual(state().sourceValue, [])
    assert.equal(state().sourceHighlightedValue, 'b')
    assert.deepEqual(state().sourceItems, ['b'])
    assert.deepEqual(told, [['sourceValue', []], ['sourceHighlightedValue', 'b']])
    const nested = document.createElement('input')
    item(host, 'b').append(nested)
    const before = state().sourceValue
    key(nested, ' ')
    click(nested)
    await drain()
    assert.equal(state().sourceValue, before)
  } finally { close() }
})

test('a chosen item is awaited until it comes, and let go of when it comes to the other list', async () => {
  const input = shallowRef(nodes), value = shallowRef(['b', 'd', 'e'])
  const { host, close, state, told } = mountRoot(() => ({
    nodes: input.value, sourceValue: value.value, 'onUpdate:sourceValue': (next) => {
      told.push(['sourceValue', next])
      value.value = next
    },
  }))
  try {
    await drain()
    assert.deepEqual(state().sourceValue, ['b'])
    assert.deepEqual(told, [])
    input.value = [...nodes, { id: 'd', parentID: 'left' }]
    await drain()
    assert.deepEqual(state().sourceValue, ['b', 'd'])
    assert.deepEqual(told, [])
    click(item(host, 'a'))
    await drain()
    assert.deepEqual(told[0], ['sourceValue', ['a', 'b', 'd', 'e']], 'the awaited one stays with the owner')
    told.length = 0
    input.value = [...input.value, { id: 'e', parentID: 'right' }]
    await drain()
    assert.deepEqual(state().sourceValue, ['a', 'b', 'd'])
    assert.deepEqual(told, [['sourceValue', ['a', 'b', 'd']]])
  } finally { close() }
})

test('a value that names an item of the other list is let go of at the start', async () => {
  const value = shallowRef(['a', 'c']), place = shallowRef('c'), heard = []
  const { host, close, state } = mountRoot(() => ({
    sourceValue: value.value, 'onUpdate:sourceValue': (next) => {
      heard.push(next)
      value.value = next
    },
    sourceHighlightedValue: place.value, 'onUpdate:sourceHighlightedValue': (next) => { place.value = next },
  }))
  try {
    await drain()
    assert.deepEqual(state().sourceValue, ['a'])
    assert.deepEqual(heard, [['a']])
    assert.notEqual(place.value, 'c')
    assert.equal(item(host, 'c').getAttribute('aria-selected'), 'false')
  } finally { close() }
})

test('a choice that the application holds is taken without reading all nodes again', async () => {
  const value = shallowRef([])
  let reads = 0
  const input = nodes.map((node) => ({ get id() { reads++; return node.id }, parentID: node.parentID }))
  const { close, state } = mountRoot(() => ({ nodes: input, controlled: true, sourceValue: value.value }))
  try {
    await drain()
    reads = 0
    value.value = ['b']
    await drain()
    assert.deepEqual(state().sourceValue, ['b'])
    assert.equal(reads, 0)
  } finally { close() }
})

test('typed letters find an item by its name, also while the rules change', async () => {
  const labels = { a: 'Beta one', b: 'Beta two', c: 'Charlie' }, disabledItems = shallowRef([])
  const { host, close, state } = mountRoot(() => ({ textValue: (id) => labels[id], disabledItems: disabledItems.value }))
  try {
    await drain()
    const source = pane(host, 'source')
    source.focus()
    for (const letter of 'beta') key(source, letter)
    disabledItems.value = ['c']
    await drain()
    assert.equal(state().sourceHighlightedValue, 'b', 'the first letter goes on from the item that the focus came to')
    for (const letter of ' on') key(source, letter)
    await drain()
    assert.equal(state().sourceHighlightedValue, 'a')
    assert.equal(current(host, 'source'), item(host, 'a').id)
    assert.deepEqual(state().sourceValue, [])
    key(source, 'b', { isComposing: true })
    await drain()
    assert.equal(state().sourceHighlightedValue, 'a')
    assert.equal(document.activeElement === source, true)
  } finally { close() }
})

test('only the rows that show something else render again', async () => {
  const many = [...nodes.slice(0, 2), ...Array.from({ length: 200 }, (_, index) => ({ id: `n${index}`, parentID: 'left' }))]
  const renders = new Map(), held = shallowRef(many), label = shallowRef('')
  let roots = 0, asked = 0
  const eligible = () => {
    asked += 1
    return true
  }
  const row = (id) => h(Item, { key: id, value: id }, () => {
    renders.set(id, (renders.get(id) ?? 0) + 1)
    return id
  })
  const { host, close } = mountRoot(() => ({
    nodes: held.value, 'onUpdate:nodes': (next) => { held.value = next }, policies: { eligible }, 'aria-label': label.value,
  }), (state) => {
    roots += 1
    return [
      h(List, { side: 'source' }, () => state.sourceItems.map(row)), h(Move, { from: 'source' }, () => 'Assign'),
      h(List, { side: 'target' }, () => state.targetItems.map(row)),
    ]
  })
  const again = async (act) => {
    renders.clear()
    roots = 0
    act()
    await drain()
    return { rows: [...renders.keys()], roots }
  }
  try {
    await drain()
    const source = pane(host, 'source')
    source.focus()
    await drain()
    assert.deepEqual(await again(() => { key(source, 'ArrowDown') }), { rows: ['n0', 'n1'], roots: 0 })
    assert.deepEqual(await again(() => { key(source, ' ') }), { rows: ['n1'], roots: 0 })
    asked = 0
    label.value = 'Another name'
    await drain()
    assert.equal(asked <= 200, true, 'the same rules in a new object ask for each row that renders, and no more')
    const { rows } = await again(() => { key(source, 'ArrowRight', { ctrlKey: true }) })
    // The list renders again with one item less, and gives every other row the slot of a new render.
    assert.equal(rows.includes('n1') && rows.includes('n2'), true)
    assert.equal(renders.get('n100') <= 1, true)
  } finally { close() }
})

test('saved methods hold neither the page nor the application after the component is gone', { skip: typeof global.gc !== 'function' }, async () => {
  const held = heldMethods()
  held.close()
  await drain()
  for (let turn = 0; turn < 25; turn++) {
    await new Promise((resolve) => setImmediate(resolve))
    global.gc()
  }
  assert.equal(held.source.deref() === undefined, true)
  assert.equal(held.target.deref() === undefined, true)
  assert.equal(held.payload.deref() === undefined, true)
  assert.equal(held.move('source', new Proxy([], { get() { throw Error('retired payload') } })), false)
  held.focus('target')
})

test('a policy that fails while the lists are connected is reported and leaves no listener behind', async () => {
  const failure = Error('eligibility after the listeners'), errors = [], listeners = new Set()
  let armed = false
  const { addEventListener, removeEventListener } = HTMLElement.prototype
  HTMLElement.prototype.addEventListener = function (type, listener, ...rest) {
    const result = addEventListener.call(this, type, listener, ...rest)
    if (this.dataset.scope === 'transfer' && ['source', 'target'].includes(this.dataset.part)) {
      listeners.add(listener)
      if (this.dataset.part === 'target' && type === 'focus') armed = true
    }
    return result
  }
  HTMLElement.prototype.removeEventListener = function (type, listener, ...rest) {
    listeners.delete(listener)
    return removeEventListener.call(this, type, listener, ...rest)
  }
  const host = document.createElement('div')
  document.body.append(host)
  const eligible = () => {
    if (armed) throw failure
    return true
  }
  const app = createApp({ render: () => h(Root, { nodes, ...lists, policies: { eligible } }, { default: parts }) })
  app.config.errorHandler = (error) => errors.push(error)
  try {
    app.mount(host)
    armed = false
    assert.equal(errors.includes(failure), true)
    app.unmount()
    assert.equal(listeners.size, 0)
  } finally {
    armed = false
    host.remove()
    HTMLElement.prototype.addEventListener = addEventListener
    HTMLElement.prototype.removeEventListener = removeEventListener
  }
})

function closing(callback) {
  let live = callback
  return () => {
    const close = live
    live = undefined
    close?.()
  }
}

function heldMethods() {
  const root = shallowRef(), payload = { calls: 0 }
  const mounted = mount(() => h(Root, { ref: root, nodes, ...lists, onMove: () => payload.calls++ }, { default: parts }))
  return {
    move: root.value.move, focus: root.value.focus, close: closing(mounted.close),
    source: new WeakRef(pane(mounted.host, 'source')), target: new WeakRef(pane(mounted.host, 'target')), payload: new WeakRef(payload),
  }
}
