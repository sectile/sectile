import assert from 'node:assert/strict'
import test from 'node:test'
import {
  Anchor, AsyncAction, Button, Chart, ChartPie, ChartRadial, CommandPalette, FileUpload, Form, IconButton, Tabs, VirtualMasonry, Virtualizer, createDenseTrackGridLayout,
  createUniformExtentIndex, defineComponentHandlers, defineFormHandlers, trackGridLayoutStrategy, useComponentEvent,
} from '@sectile/opus'
import sectileOpus from '@sectile/opus/vue'
import sectileOpusComponents from '@sectile/opus/vue/components'
import { applyMasonryMeasurements, masonryRectAt } from '@sectile/virtual/masonry-layout'
import { createRenderer, createSSRApp, defineComponent, h, mergeProps, nextTick, shallowRef } from 'vue'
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
    return node.props['data-opus-style-slot'] === 'spinner' || node.children.some(hasSpinner)
  }
  assert.equal(hasSpinner(root), true)
  loading.value = false
  await nextTick()
  assert.equal(root.children[0].props.id, 'router-link')
  assert.equal(hasSpinner(root), false)
})

/** A link component with the properties and the slot of vue-router's `RouterLink`, for an application served below /app. */
function createRouterLink(visits) {
  return defineComponent({
    props: { to: [String, Object], replace: Boolean, custom: Boolean },
    setup(props, { slots }) {
      const navigate = () => { visits.push([props.to, Boolean(props.replace)]) }
      return () => {
        const href = `/app${typeof props.to === 'string' ? props.to : `/${props.to.name}`}`
        const content = slots.default?.({ href, navigate })
        return props.custom ? content : h('a', { href, class: 'router-link', onClick: navigate }, content)
      }
    },
  })
}

test('a Vue application registers every component under its prefix', () => {
  const app = createTestRenderer().createApp({})
  app.use(sectileOpusComponents, { prefix: 'O' })
  assert.equal(app.component('OButton'), Button)
  assert.equal(app.component('UIButton'), undefined)
})

test('the plugin without a link component names the entry that registers components', () => {
  const app = createTestRenderer().createApp({})
  assert.throws(() => app.use(sectileOpus), /`link`.*@sectile\/opus\/vue\/components/u)
})

test('a Vue application registers the link component of its router', async t => {
  const visits = []
  const routes = {
    inside: { to: '/reports' }, route: { to: { name: 'reports' } }, replaced: { to: '/reports', replace: true },
    site: { to: 'https://example.com/a' }, mail: { href: 'mailto:a@example.com' }, file: { to: '/files/a.pdf', external: true },
    window: { to: '/reports', target: '_blank' }, relation: { to: '/reports', target: '_blank', rel: 'nofollow' }, part: { to: '#part' },
  }
  function mount(component) {
    const root = createNode()
    const app = createTestRenderer().createApp({
      render: () => Object.entries(routes).map(([id, props]) => h(component, { id, ...props }, () => id)),
    })
    app.use(sectileOpus, { link: createRouterLink(visits) })
    app.mount(root)
    t.after(() => app.unmount())
    const links = {}
    const collect = node => { if (node.props.id in routes) links[node.props.id] = node.props; node.children.forEach(collect) }
    collect(root)
    return links
  }
  for (const component of [Anchor, Button]) {
    const links = mount(component)
    assert.deepEqual(Object.fromEntries(Object.entries(links).map(([id, { href }]) => [id, href])), {
      inside: '/app/reports', route: '/app/reports', replaced: '/app/reports',
      site: 'https://example.com/a', mail: 'mailto:a@example.com', file: '/files/a.pdf',
      window: '/app/reports', relation: '/app/reports', part: '#part',
    })
    assert.equal(links.site.rel, 'noopener noreferrer')
    assert.equal(links.window.rel, 'noopener noreferrer')
    assert.match(links.relation.rel, /^nofollow/)
    for (const props of Object.values(links)) {
      for (const name of ['external', 'custom', 'to', 'prefetch', 'prefetchOn', 'noPrefetch']) assert.equal(name in props, false, name)
    }
    visits.length = 0
    const click = id => [].concat(links[id].onClick ?? []).flat().forEach(listener => listener?.({ defaultPrevented: false, preventDefault() {}, stopPropagation() {} }))
    for (const id of Object.keys(routes)) click(id)
    assert.deepEqual(visits, [['/reports', false], [{ name: 'reports' }, false], ['/reports', true]], 'only routes of this application, in this window')
  }
})

test('the registered link component renders the same links on the server', async () => {
  const app = createSSRApp({ render: () => [h(Anchor, { to: '/reports' }, () => 'A'), h(Button, { to: '/reports' }, () => 'B'), h(Anchor, { to: 'https://example.com' }, () => 'C')] })
  app.use(sectileOpus, { link: createRouterLink([]) })
  const html = await renderToString(app)
  assert.equal(html.match(/href="\/app\/reports"/g).length, 2)
  assert.match(html, /href="https:\/\/example\.com"[^>]* rel="noopener noreferrer"|rel="noopener noreferrer"[^>]* href="https:\/\/example\.com"/)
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
      inline: true,
      groups: [{ id: 'commands', label: 'Commands', items: [{ id: 'open', label: 'Open' }, { id: 'save', label: 'Save' }] }],
      onInvoke: item => selected.push(item.id),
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
      inline: true,
      groups: [{ id: 'docs', label: 'Docs', items: [{ id: 'guide', label: 'Guide', href: '/guide' }] }],
    }),
  }))
  const link = /<a\b[^>]*\bhref="\/guide"[^>]*>/.exec(html)?.[0] ?? ''
  assert.match(link, /\brole="option"/)
  assert.match(link, /\baria-selected="true"/)
  assert.match(link, /\btabindex="-1"/)
})

test('AsyncAction emits each status change, including one a listener causes', async (t) => {
  const renderer = createTestRenderer()
  const observed = []
  const started = []
  let action
  const work = input => { started.push(input); return input }
  const onStatusChange = change => {
    observed.push(change)
    if (change.current === 'pending' && observed.length === 1) action.cancel('aborted by listener')
  }
  const app = renderer.createApp({
    render: () => h(AsyncAction, { work, onStatusChange }, { default: scope => { action = scope; return null } }),
  })
  t.after(() => app.unmount())
  app.mount(createNode())
  await nextTick()

  assert.deepEqual(await action.run('first'), { status: 'canceled', reason: 'aborted by listener' })
  assert.deepEqual(await action.run('second'), { status: 'succeeded', result: 'second' })
  assert.deepEqual(observed, [
    { previous: 'idle', current: 'pending', reason: 'start' },
    { previous: 'pending', current: 'idle', reason: 'canceled', detail: { cause: 'aborted by listener' } },
    { previous: 'idle', current: 'pending', reason: 'start' },
    { previous: 'pending', current: 'succeeded', reason: 'succeeded', detail: { result: 'second' } },
  ])
  assert.deepEqual(started, ['second'])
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
  const form = { ...createNode(), tag: 'form', dataset: {}, ownerDocument: {}, addEventListener() {}, removeEventListener() {},
    setAttribute() {}, getAttribute: () => null }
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

test('FileUpload emits file and status changes and keeps state while unobserved', async (t) => {
  const file = shallowRef(null)
  const listening = shallowRef(true)
  const files = []
  const statuses = []
  const adapter = () => ({ result: Promise.resolve('receipt') })
  const app = createTestRenderer().createApp({
    render: () => h(FileUpload, {
      file: file.value,
      adapter,
      ...(listening.value && { onFileChange: change => files.push(change), onStatusChange: change => statuses.push(change) }),
    }),
  })
  t.after(() => app.unmount())
  app.mount(createNode())

  const first = new File(['first'], 'first.txt')
  file.value = first
  await nextTick()
  assert.deepEqual(files, [{ previous: null, current: first, reason: 'prop' }])
  assert.ok(statuses.some(change => change.current === 'queued' && change.detail.file === first))

  listening.value = false
  await nextTick()
  const second = new File(['second'], 'second.txt')
  file.value = second
  await nextTick()
  const observed = statuses.length

  listening.value = true
  await nextTick()
  file.value = null
  await nextTick()
  assert.deepEqual(files.at(-1), { previous: second, current: null, reason: 'prop' })
  assert.equal(files.length, 2)
  assert.ok(statuses.slice(observed).every(change => change.detail.file === second))
})

test("Virtualizer passes the root's planChange through its wrapper", async () => {
  const planned = []
  const defaultState = createDenseTrackGridLayout({
    rows: createUniformExtentIndex(1, { kind: 'exact', value: 30 }),
    columns: createUniformExtentIndex(1, { kind: 'exact', value: 30 }),
    ids: ['only-cell'],
  })
  await renderToString(createSSRApp({
    render: () => h(Virtualizer, {
      defaultState, strategy: trackGridLayoutStrategy, onPlanChange: plan => planned.push(plan),
      initialViewport: { x: 0, y: 0, width: 30, height: 30 },
    }),
  }))
  assert.ok(planned.length > 0)
  assert.deepEqual(planned.at(-1).placements.map(item => item.id), ['only-cell'])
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

test('Tabs passes the highlight of the root through after initialization and reconciliation', async (t) => {
  const items = shallowRef(['first', 'second'])
  const highlighted = []
  const target = createNode()
  const app = createTestRenderer().createApp({
    render: () => h(Tabs, {
      items: items.value,
      defaultValue: 'first',
      'onUpdate:highlightedValue': value => highlighted.push(value),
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

  assert.deepEqual(highlighted, ['second', 'third'])
})
