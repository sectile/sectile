import assert from 'node:assert/strict'
import test from 'node:test'
import {
  AsyncAction, Chart, ChartPie, ChartRadial, CommandPalette, FileUpload, Form, IconButton, Tabs, VirtualMasonry, Virtualizer, createDenseTrackGridLayout, createUniformExtentIndex,
  defineComponentHandlers, defineFormHandlers, trackGridLayoutStrategy, useComponentEvent, useComponentTransition,
} from '@sectile/opus'
import { applyMasonryMeasurements, masonryRectAt } from '@sectile/virtual/masonry-layout'
import { createRenderer, createSSRApp, defineComponent, h, isReadonly, isRef, mergeProps, nextTick, shallowRef, watch } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { linkComponentKey } from '../dist/components/shared/link-component.js'

function createNode() {
  return { parent: null, children: [], props: {}, style: {}, ownerDocument: { defaultView: null } }
}

function createTestRenderer(createElement = createNode) {
  const remove = (child) => {
    if (!child.parent) return
    const siblings = child.parent.children
    siblings.splice(siblings.indexOf(child), 1)
    child.parent = null
  }
  return createRenderer({
    insert(child, parent, anchor) {
      remove(child)
      parent.children.splice(anchor ? parent.children.indexOf(anchor) : parent.children.length, 0, child)
      child.parent = parent
    },
    remove,
    createElement,
    createText: createNode,
    createComment: createNode,
    patchProp: (node, key, _previous, value) => { node.props[key] = value },
    setText() {},
    setElementText() {},
    parentNode: child => child.parent,
    nextSibling: child => child.parent?.children[child.parent.children.indexOf(child) + 1] ?? null,
  })
}

test('a loading icon link releases its spinner when the router link replaces the native anchor', async t => {
  const loading = shallowRef(true)
  const root = createNode()
  const app = createTestRenderer().createApp({
    render: () => h(IconButton, { label: 'Reports', icon: () => h('svg'), to: '/reports', loading: loading.value }),
  })
  app.provide(linkComponentKey, defineComponent({
    setup(_, { slots }) { return () => h('a', { id: 'router-link' }, slots.default?.()) },
  }))
  app.mount(root)
  t.after(() => app.unmount())

  function hasSpinner(node) {
    return node.props['data-ui-style-slot'] === 'spinner' || node.children.some(hasSpinner)
  }
  assert.equal(hasSpinner(root), true)
  loading.value = false
  await nextTick()
  assert.equal(root.children[0].props.id, 'router-link')
  assert.equal(hasSpinner(root), false)
})

test('the same pie series can change from a full sector to a ring', async t => {
  const innerRadius = shallowRef(undefined)
  const data = [{ id: 'ok', count: 3 }]
  const app = createTestRenderer().createApp({
    render: () => h(Chart, { ref: 'chart', tooltip: false, dom: { renderStyle: {} } }, () =>
      h(ChartRadial, null, () => h(ChartPie, { id: 'result', data, valueField: 'count', innerRadius: innerRadius.value }))),
  })
  const { $refs } = app.mount(createNode())
  t.after(() => app.unmount())
  await nextTick()

  const segment = () => $refs.chart.controller.getModel().toModel().layers[0].data[0]
  assert.deepEqual(segment(), { id: 'ok', value: 3, innerRadius: 0, outerRadius: 1 })

  innerRadius.value = 0.6
  await nextTick()
  await nextTick()
  assert.deepEqual(segment(), { id: 'ok', value: 3, innerRadius: 0.6, outerRadius: 1 })
})

test('the command input handles navigation and selection outside IME composition', async t => {
  const input = Object.assign(new EventTarget(), createNode(), {
    tagName: 'INPUT', localName: 'input', value: '', selectionStart: null, selectionEnd: null,
  })
  const selected = []
  const app = createTestRenderer(tag => tag === 'input' ? input : createNode()).createApp({
    render: () => h(CommandPalette, {
      groups: [{ id: 'commands', label: 'Commands', items: [{ id: 'open', label: 'Open' }, { id: 'save', label: 'Save' }] }],
      onSelect: ({ value }) => selected.push(value.id),
    }),
  })
  app.mount(createNode())
  t.after(() => app.unmount())
  await nextTick()

  function press(key, options) {
    const event = Object.assign(new Event('keydown', { cancelable: true }), { key, ...options })
    for (const listener of [].concat(input.props.onKeydown)) listener(event)
    return event.defaultPrevented
  }

  const first = input.props['aria-activedescendant']
  assert.equal(press('ArrowDown', { isComposing: true }), false)
  assert.equal(input.props['aria-activedescendant'], first)
  assert.equal(press('ArrowDown'), true)
  await nextTick()
  assert.notEqual(input.props['aria-activedescendant'], first)
  assert.equal(press('Enter', { isComposing: true }), false)
  assert.equal(press('Enter', { isComposing: false, keyCode: 229 }), false)
  assert.deepEqual(selected, [])
  assert.equal(press('Enter'), true)
  assert.deepEqual(selected, ['save'])
})

test('command links keep their destination and listbox selection semantics', async () => {
  const html = await renderToString(createSSRApp({
    render: () => h(CommandPalette, {
      groups: [{ id: 'docs', label: 'Docs', items: [{ id: 'guide', label: 'Guide', href: '/guide' }] }],
    }),
  }))
  const link = /<a\b[^>]*\bhref="\/guide"[^>]*>/.exec(html)?.[0] ?? ''
  assert.match(link, /\brole="option"/)
  assert.match(link, /\baria-selected="true"/)
  assert.match(link, /\btabindex="-1"/)
})

test('transition callbacks follow the bound instance and preserve reentrant delivery order', async (t) => {
  const renderer = createTestRenderer()
  const target = shallowRef('first')
  const observed = []
  const delivery = []
  const started = []
  let firstAction
  let secondAction
  const work = input => { started.push(input); return input }
  const { latest, transition } = useComponentTransition('AsyncAction', 'status')
  const stop = watch(latest, change => {
    if (change.current === 'pending' && change === observed[0]) firstAction.cancel('aborted by listener')
  }, { flush: 'sync' })
  const receive = change => {
    delivery.push(`before ${change.current}`)
    observed.push(change)
    transition(change)
    delivery.push(`after ${change.current}`)
  }
  const props = name => ({ work, transition: target.value === name ? receive : undefined })
  const app = renderer.createApp({
    render() {
      return [
        h(AsyncAction, props('first'), { default: action => { firstAction = action; return null } }),
        h(AsyncAction, props('second'), { default: action => { secondAction = action; return null } }),
      ]
    },
  })
  t.after(() => { stop(); app.unmount() })
  app.mount(createNode())
  await nextTick()

  assert.ok(isRef(latest) && isReadonly(latest))
  assert.equal(latest.value, undefined)
  assert.deepEqual(await firstAction.run('first'), { status: 'canceled', reason: 'aborted by listener' })
  assert.deepEqual(await secondAction.run('second'), { status: 'succeeded', result: 'second' })
  assert.deepEqual(observed, [
    { name: 'status', previous: 'idle', current: 'pending', reason: 'start' },
    { name: 'status', previous: 'pending', current: 'idle', reason: 'canceled', detail: { cause: 'aborted by listener' } },
  ])
  assert.deepEqual(delivery, ['before pending', 'after pending', 'before idle', 'after idle'])
  assert.equal(latest.value, observed.at(-1))
  assert.deepEqual(started, ['second'])

  target.value = 'second'
  await nextTick()
  const previous = latest.value
  await firstAction.run('ignored')
  assert.equal(latest.value, previous)
  await secondAction.run('third')
  assert.deepEqual(observed.slice(2), [
    { name: 'status', previous: 'succeeded', current: 'pending', reason: 'start' },
    { name: 'status', previous: 'pending', current: 'succeeded', reason: 'succeeded', detail: { result: 'third' } },
  ])
  assert.equal(latest.value, observed.at(-1))

  target.value = undefined
  await nextTick()
  await secondAction.run('after removing bindings')
  assert.equal(observed.length, 4)
  assert.equal(latest.value.detail.result, 'third')
})

test('handler bindings convert event names to Vue listener keys', () => {
  const observe = () => {}
  assert.deepEqual(defineComponentHandlers('Form', { submit: observe }), { onSubmit: observe })
  const update = () => {}
  assert.deepEqual(defineComponentHandlers('FileInput', { 'update:modelValue': update }), {
    'onUpdate:modelValue': update,
  })
})

test('Form handler bindings return the runtime schema and separate submission callbacks', () => {
  const schema = { '~standard': { version: 1, vendor: 'test', validate: value => ({ value }) } }
  const submit = () => ({ ok: true })
  const observe = () => {}
  const reset = () => {}
  const form = defineFormHandlers({ schema, submit, events: { submit: observe, reset } })
  assert.equal(form.schema, schema)
  assert.deepEqual(form.bindings, { onSubmit: observe, onReset: reset, submit })
  assert.deepEqual(defineFormHandlers({ submit }), { schema: undefined, bindings: { submit } })
})

test('Form forwards only the native submit event its own form element receives', async (t) => {
  const submitted = []
  const root = createNode()
  const form = { ...createNode(), tag: 'form', dataset: {}, addEventListener() {}, removeEventListener() {} }
  const app = createTestRenderer(() => form).createApp({
    render: () => h(Form, { onSubmit: (event) => submitted.push(event) }),
  })
  app.mount(root)
  t.after(() => app.unmount())
  await nextTick()
  assert.deepEqual(root.children, [form])
  assert.equal(typeof form.props.onSubmitCapture, 'function')
  const own = { target: form, currentTarget: form }
  form.props.onSubmitCapture({ target: {}, currentTarget: form })
  form.props.onSubmitCapture(own)
  assert.deepEqual(submitted, [own])
})

test('Vue model bindings, observation and direct listeners compose on one event', (t) => {
  const Choice = defineComponent({ emits: ['update:open'], render: () => null })
  const calls = []
  const open = shallowRef(false)
  const { latest, bindings } = useComponentEvent(Choice, 'update:open', {
    select: value => value ? 'open' : 'closed',
    onEvent: value => calls.push(['observe', value]),
  })
  const handlers = defineComponentHandlers(Choice, { 'update:open': value => calls.push(['listener', value]) })
  const app = createTestRenderer().createApp({
    render: () => h(Choice, mergeProps(bindings, handlers, {
      ref: 'choice',
      'onUpdate:open': value => { open.value = value },
      'onUpdate:openOnce': value => { calls.push(['once', value]) },
    })),
  })
  const { $refs } = app.mount(createNode())
  t.after(() => app.unmount())
  $refs.choice.$emit('update:open', true)
  assert.equal(open.value, true)
  assert.equal(latest.value, 'open')
  $refs.choice.$emit('update:open', false)
  assert.equal(open.value, false)
  assert.equal(latest.value, 'closed')
  assert.deepEqual(calls, [['observe', true], ['listener', true], ['once', true], ['observe', false], ['listener', false]])
})

test('FileUpload delivers both state names through one prop and keeps state while unobserved', async (t) => {
  const file = shallowRef(null)
  const observe = useComponentTransition('FileUpload')
  const selection = useComponentTransition('FileUpload', 'file')
  const handler = shallowRef(observe.transition)
  const received = []
  const stop = watch(observe.latest, change => received.push(change), { flush: 'sync' })
  const adapter = () => ({ result: Promise.resolve('receipt') })
  const app = createTestRenderer().createApp({
    render: () => h(FileUpload, { file: file.value, adapter, transition: handler.value }),
  })
  t.after(() => { stop(); app.unmount() })
  app.mount(createNode())
  assert.equal(observe.latest.value, undefined)

  const first = new File(['first'], 'first.txt')
  file.value = first
  await nextTick()
  assert.ok(received.some(change => change.name === 'file' && change.previous === null && change.current === first))
  assert.ok(received.some(change => change.name === 'status' && change.current === 'queued' && change.detail.file === first))

  handler.value = undefined
  await nextTick()
  const second = new File(['second'], 'second.txt')
  file.value = second
  await nextTick()
  const latest = observe.latest.value

  handler.value = selection.transition
  await nextTick()
  assert.equal(selection.latest.value, undefined)
  file.value = null
  await nextTick()
  assert.deepEqual(selection.latest.value, { name: 'file', previous: second, current: null, reason: 'prop' })
  assert.equal(observe.latest.value, latest)
})

test("Virtualizer's transition prop observes the initial layout on a wrapper", async () => {
  const { latest, transition } = useComponentTransition('Virtualizer', 'plan')
  const planned = []
  const stop = watch(latest, change => planned.push(change), { flush: 'sync' })
  const defaultState = createDenseTrackGridLayout({
    rows: createUniformExtentIndex(1, { kind: 'exact', value: 30 }),
    columns: createUniformExtentIndex(1, { kind: 'exact', value: 30 }),
    ids: ['only-cell'],
  })
  try {
    await renderToString(createSSRApp({
      render: () => h(Virtualizer, {
        defaultState, strategy: trackGridLayoutStrategy, transition,
        initialViewport: { x: 0, y: 0, width: 30, height: 30 },
      }),
    }))
  } finally {
    stop()
  }
  assert.equal(latest.value?.name, 'plan')
  assert.equal(planned[0]?.previous, undefined)
  assert.equal(latest.value?.previous, planned.at(-2)?.current)
  assert.equal(latest.value?.reason, 'layout')
  assert.deepEqual(latest.value?.current.placements.map(item => item.id), ['only-cell'])
})

test('VirtualMasonry keeps its default lanes during measurement and exposes explicit repacking', t => {
  const items = Array.from({ length: 20 }, (_, index) => index)
  const masonry = shallowRef()
  const app = createTestRenderer().createApp({
    render: () => h(VirtualMasonry, {
      ref: masonry, items, getID: id => id, lanes: 4, estimateItemSize: () => 100,
      initialViewport: { x: 0, y: 0, width: 800, height: 400 },
    }),
  })
  app.mount(createNode())
  t.after(() => app.unmount())

  const { state: before } = masonry.value
  const { state: measured } = applyMasonryMeasurements(before, {
    generation: before.generation,
    measurements: [{ index: 4, extent: { kind: 'exact', value: 160 } }],
    anchor: null,
  })
  assert.deepEqual(items.map(id => masonryRectAt(measured, id).x), items.map(id => masonryRectAt(before, id).x))
  assert.equal(masonryRectAt(measured, 8).y - masonryRectAt(before, 8).y, 60)
  assert.equal(typeof masonry.value.repack().ok, 'boolean')
})

test('tab highlight transitions start from the focused choice after initialization and reconciliation', async (t) => {
  const items = shallowRef(['first', 'second'])
  const transitions = []
  const target = createNode()
  const app = createTestRenderer().createApp({
    render: () => h(Tabs, {
      items: items.value,
      defaultValue: 'first',
      transition: context => transitions.push(context),
    }),
  })
  t.after(() => app.unmount())
  app.mount(target)

  const descend = node => [node, ...node.children.flatMap(descend)]
  function focusSecondTab() {
    const tabs = descend(target).filter(node => node.props.role === 'tab')
    assert.equal(tabs[0]?.props.tabindex, 0)
    assert.equal(tabs[1]?.props.tabindex, -1)
    tabs[1].props.onFocus({ currentTarget: { matches: selector => selector === ':focus' } })
  }

  focusSecondTab()
  items.value = ['first', 'third']
  await nextTick()
  focusSecondTab()

  assert.deepEqual(transitions, [
    { name: 'highlightedValue', previous: 'first', current: 'second', reason: 'highlight' },
    { name: 'highlightedValue', previous: 'first', current: 'third', reason: 'highlight' },
  ])
})
