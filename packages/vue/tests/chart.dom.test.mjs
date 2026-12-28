import assert from 'node:assert/strict'
import test from 'node:test'
import { createTestWindow } from './happy-dom.mjs'

const browserWindow = createTestWindow({ url: 'https://sectile.dev/chart' })
Object.assign(globalThis, {
  window: browserWindow,
  document: browserWindow.document,
  Node: browserWindow.Node,
  Element: browserWindow.Element,
  HTMLElement: browserWindow.HTMLElement,
  HTMLCanvasElement: browserWindow.HTMLCanvasElement,
  SVGElement: browserWindow.SVGElement,
  Event: browserWindow.Event,
  PointerEvent: browserWindow.PointerEvent,
  MouseEvent: browserWindow.MouseEvent,
  KeyboardEvent: browserWindow.KeyboardEvent,
  WheelEvent: browserWindow.WheelEvent,
  MutationObserver: browserWindow.MutationObserver,
  ResizeObserver: browserWindow.ResizeObserver,
})
browserWindow.HTMLElement.prototype.getBoundingClientRect = () => ({
  x: 0, y: 0, left: 0, top: 0, right: 400, bottom: 300,
  width: 400, height: 300, toJSON() {},
})

const { createApp, createSSRApp, h, nextTick, shallowRef } = await import('vue')
const { renderToString } = await import('@vue/server-renderer')
const { createChartController } = await import('@sectile/chart/controller')
const { createChartMotionPlanner } = await import('@sectile/chart/motion')
const {
  ChartAxisView,
  ChartCartesian,
  ChartExternalViewControls,
  ChartLine,
  ChartNavigation,
  ChartPanControl,
  ChartPlot,
  ChartProvider,
  ChartRenderer,
  ChartResetView,
  ChartRoot,
  ChartScatter,
  ChartSurface,
  ChartViewControls,
  ChartXAxis,
  ChartYAxis,
  ChartZoomControl,
  useChartAxisSelector,
  useChartLayerSelector,
  useChartSelector,
} = await import('../.verification-dist/chart.js')

const initial = Object.freeze([
  Object.freeze({ id: 1, month: new Date(0), revenue: 12 }),
  Object.freeze({ id: '2', month: 1_000, revenue: 18 }),
])
const controlledChartDefinition = {
  coordinate: { kind: 'cartesian', axes: [
    { id: 'x', orientation: 'x', scale: 'temporal', field: 'month' },
    { id: 'y', orientation: 'y', scale: 'linear', field: 'revenue' },
  ] },
  layers: [{ id: 'series', kind: 'line', data: initial, xAxis: 'x', yAxis: 'y' }],
}

function controlledChartDeclarations() {
  return h(ChartCartesian, null, () => [
    h(ChartXAxis, { id: 'x', scale: 'temporal', field: 'month' }, () => h(ChartAxisView)),
    h(ChartYAxis, { id: 'y', scale: 'linear', field: 'revenue' }),
    h(ChartLine, { id: 'series', data: initial, xAxis: 'x', yAxis: 'y' }),
  ])
}

function mockRenderer(projections) {
  return {
    capabilities: { canvas2d: true, webgl2: false, asynchronousGPUTiming: false },
    render: (projection) => projections.push(projection),
    getDiagnostics: () => ({ mode: 'canvas2d', uploadedBytes: 0, drawCalls: 1, liveResources: 1 }),
    flush() {},
    disconnect() {},
  }
}

test('an axis passes on that its categories are moments, and that they no longer are', async () => {
  const categories = shallowRef('temporal')
  const host = document.createElement('div')
  document.body.append(host)
  let controller = null
  const app = createApp({
    render: () => h(ChartRoot, { dom: { renderer: mockRenderer([]) } }, {
      default: (slot) => {
        controller = slot.controller
        return [
          h(ChartCartesian, null, () => [
            h(ChartXAxis, { id: 'x', scale: 'categorical', field: 'month', categories: categories.value }),
            h(ChartYAxis, { id: 'y', field: 'revenue' }),
            h(ChartLine, { id: 'sales', data: [{ id: 1, month: 0, revenue: 12 }, { id: 2, month: 1_000, revenue: 18 }], xAxis: 'x', yAxis: 'y' }),
          ]),
          h(ChartPlot, null, () => h(ChartRenderer)),
        ]
      },
    }),
  })
  app.mount(host)
  await nextTick(); await nextTick()
  assert.equal(controller.getDefinition().axes[0].categories, 'temporal')
  categories.value = undefined
  await nextTick(); await nextTick()
  assert.equal(controller.getDefinition().axes[0].categories, undefined)
  app.unmount(); host.remove()
})

test('declarative ChartRoot batches layer replacement and inherits axis scope for controls', async () => {
  const data = shallowRef(initial)
  const accessibilityLabel = shallowRef('Revenue chart')
  const projections = []
  let controller = null
  let rootComponent = null
  const host = document.createElement('div')
  document.body.append(host)
  const app = createApp({
    render: () => h(ChartRoot, { ref: (value) => { rootComponent = value }, dom: { renderer: mockRenderer(projections), accessibilityLabel: accessibilityLabel.value } }, {
      default: (slot) => {
        controller = slot.controller
        return [
          h(ChartCartesian, null, () => [
            h(ChartXAxis, { id: 7, scale: 'temporal', field: 'month', label: 'Month' }, () => [
              h(ChartAxisView, { update: 'follow-end' }),
              h(ChartViewControls, null, () => [
                h(ChartPanControl, { direction: 'backward' }, () => 'Earlier'),
                h(ChartZoomControl, { direction: 'in' }, () => 'Zoom in'),
                h(ChartResetView, { to: 'latest' }, () => 'Latest'),
              ]),
            ]),
            h(ChartYAxis, { id: 'revenue', field: 'revenue', label: 'Revenue' }),
            h(ChartLine, { id: 'sales', data: data.value, xAxis: 7, yAxis: 'revenue' }),
            h(ChartNavigation, { axes: [7], drag: 'pan', wheel: 'native', keyboard: true }),
          ]),
          h(ChartPlot, null, () => h(ChartRenderer)),
        ]
      },
    }),
  })
  app.mount(host)
  await nextTick(); await nextTick()
  assert.ok(controller)
  assert.equal(controller.getDefinition().axes[0].id, 7)
  assert.equal(controller.getSnapshot().state.view.axes[0].axisID, 7)
  assert.ok(host.querySelector('canvas') instanceof HTMLCanvasElement)
  assert.equal(host.querySelector('canvas').getAttribute('data-drag'), 'pan')
  assert.equal(host.querySelector('[data-part="root"]').getAttribute('aria-label'), 'Revenue chart')
  assert.ok(host.querySelector('[data-chart-overlay="axes"]'))
  const priorGeneration = controller.getModel().generation
  const priorDiagnostics = rootComponent.getDeclarationDiagnostics()
  assert.equal(priorDiagnostics.registeredRecords, 7)

  data.value = Object.freeze([...initial, Object.freeze({ id: 3, month: 2_000, revenue: 24 })])
  await nextTick(); await nextTick()
  assert.equal(controller.getModel().generation, priorGeneration + 1)
  assert.equal(controller.getDefinition().diagnostics.resolvedDatums, 3)
  const nextDiagnostics = rootComponent.getDeclarationDiagnostics()
  assert.equal(nextDiagnostics.publications, priorDiagnostics.publications + 1)
  assert.equal(nextDiagnostics.readRecords, 7)
  assert.equal(projections.length, 1, 'declaration publication leaves painting to the requested frame')
  await new Promise((resolve) => browserWindow.requestAnimationFrame(resolve))
  assert.equal(projections.length, 2)
  accessibilityLabel.value = 'Quarterly revenue chart'
  await nextTick()
  assert.equal(host.querySelector('[data-part="root"]').getAttribute('aria-label'), 'Quarterly revenue chart')
  assert.equal(host.querySelector('canvas').getAttribute('data-drag'), 'pan', 'a rerender keeps the projected drag mode')
  app.unmount(); host.remove()
})

test('ChartRoot takes data and the values its owner holds as one change', async () => {
  const rows = (...ids) => Object.freeze(ids.map((id) => Object.freeze({ id, month: id, revenue: id })))
  const data = shallowRef(rows(1, 2))
  const activeDatum = shallowRef(1)
  const errors = []
  const requests = []
  let controller = null
  const host = document.createElement('div')
  document.body.append(host)
  const app = createApp({
    render: () => h(ChartRoot, {
      dom: { renderer: mockRenderer([]) }, activeDatum: activeDatum.value,
      'onUpdate:activeDatum': (id) => requests.push(id), onError: (error) => errors.push(error.message),
    }, { default: (slot) => {
      controller = slot.controller
      return [h(ChartCartesian, null, () => [
        h(ChartXAxis, { id: 'x', field: 'month' }), h(ChartYAxis, { id: 'y', field: 'revenue' }),
        h(ChartLine, { id: 'series', data: data.value, xAxis: 'x', yAxis: 'y' }),
      ]), h(ChartPlot, null, () => h(ChartRenderer))]
    } }),
  })
  app.mount(host)
  const settle = async () => { for (let turn = 0; turn < 4; turn += 1) await nextTick() }
  await settle()
  assert.equal(controller.getSnapshot().state.activeDatum, 1)

  data.value = rows(2, 3)
  activeDatum.value = 3
  await settle()
  assert.equal(controller.getSnapshot().state.activeDatum, 3)
  assert.deepEqual(errors, [])

  activeDatum.value = 9
  await settle()
  assert.equal(errors.length, 1, 'a value no data has is reported once')
  assert.equal(controller.getSnapshot().state.activeDatum, 3)

  activeDatum.value = 3
  await settle()
  data.value = rows(4)
  await settle()
  assert.deepEqual(requests, [null], 'the owner is asked to let go of a datum that is gone')
  assert.equal(errors.length, 1)
  app.unmount(); host.remove()
})

test('ChartRoot opens with the first definition the chart accepts', async () => {
  const field = shallowRef('missing')
  const errors = []
  let controller = null
  const host = document.createElement('div')
  document.body.append(host)
  const app = createApp({
    render: () => h(ChartRoot, { dom: { renderer: mockRenderer([]) }, onError: (error) => errors.push(error.message) }, {
      default: (slot) => {
        controller = slot.controller
        return [h(ChartCartesian, null, () => [
          h(ChartXAxis, { id: 'x', field: 'revenue' }), h(ChartYAxis, { id: 'y', field: field.value }),
          h(ChartLine, { id: 'series', data: initial, xAxis: 'x', yAxis: 'y' }),
        ]), h(ChartPlot, null, () => h(ChartRenderer))]
      },
    }),
  })
  app.mount(host)
  const settle = async () => { for (let turn = 0; turn < 4; turn += 1) await nextTick() }
  await settle()
  assert.equal(controller, null)
  assert.equal(errors.length, 1)
  field.value = 'revenue'
  await settle()
  assert.equal(errors.length, 1)
  assert.equal(controller.getDefinition().diagnostics.resolvedDatums, 2)
  assert.ok(host.querySelector('[data-chart-overlay="axes"]'))
  app.unmount(); host.remove()
})

test('chart view controls keep the caller disabled state once the controller is ready', async () => {
  for (const callerDisabled of [true, false]) {
    const host = document.createElement('div')
    document.body.append(host)
    const own = { disabled: callerDisabled }
    const app = createApp({
      render: () => h(ChartRoot, { dom: { renderer: mockRenderer([]) } }, {
        default: () => [
          h(ChartCartesian, null, () => [
            h(ChartXAxis, { id: 7, scale: 'temporal', field: 'month' }, () => [
              h(ChartAxisView, { update: 'follow-end' }),
              h(ChartViewControls, null, () => [
                h(ChartPanControl, { direction: 'backward', ...own }, () => 'Earlier'),
                h(ChartZoomControl, { direction: 'in', ...own }, () => 'Zoom in'),
                h(ChartResetView, { to: 'latest', ...own }, () => 'Latest'),
              ]),
            ]),
            h(ChartYAxis, { id: 'revenue', field: 'revenue' }),
            h(ChartLine, { id: 'sales', data: initial, xAxis: 7, yAxis: 'revenue' }),
          ]),
          h(ChartPlot, null, () => h(ChartRenderer)),
        ],
      }),
    })
    app.mount(host)
    await nextTick(); await nextTick()
    assert.equal(host.querySelector('canvas').hasAttribute('data-drag'), false, 'no drag without ChartNavigation')
    // The whole series is in view, so only zooming in would change it; panning and resetting are at their bound.
    for (const part of ['pan-control', 'zoom-control', 'reset-view']) {
      const button = host.querySelector(`[data-part="${part}"]`)
      assert.ok(button, part)
      assert.equal(button.disabled, callerDisabled || part !== 'zoom-control', `${part} caller disabled=${callerDisabled}`)
    }
    app.unmount(); host.remove()
  }
})

test('chart view controls disable at the view bounds and keep keyboard focus inside the group', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  const app = createApp({
    render: () => h(ChartRoot, { dom: { renderer: mockRenderer([]) } }, {
      default: () => [
        h(ChartCartesian, null, () => [
          h(ChartXAxis, { id: 7, scale: 'temporal', field: 'month' }, () => [
            h(ChartAxisView),
            h(ChartViewControls, null, () => [
              h(ChartPanControl, { direction: 'backward' }, () => 'Earlier'),
              h(ChartZoomControl, { direction: 'in', factor: 4 }, () => 'Zoom in'),
              h(ChartZoomControl, { direction: 'out', factor: 4 }, () => 'Zoom out'),
              h(ChartResetView, null, () => 'Reset'),
            ]),
          ]),
          h(ChartYAxis, { id: 'revenue', field: 'revenue' }),
          h(ChartLine, { id: 'sales', data: initial, xAxis: 7, yAxis: 'revenue' }),
        ]),
        h(ChartPlot, null, () => h(ChartRenderer)),
      ],
    }),
  })
  try {
    app.mount(host)
    await nextTick(); await nextTick()
    const [pan, zoomIn, zoomOut, reset] = [...host.querySelectorAll('[data-scope="chart"][data-part$="-control"], [data-part="reset-view"]')]
    assert.deepEqual([pan, zoomIn, zoomOut, reset].map(button => button.disabled), [true, false, true, true])
    assert.deepEqual([pan, zoomIn, zoomOut, reset].map(button => button.getAttribute('aria-label')),
      ['Pan 7 backward', 'Zoom 7 in', 'Zoom 7 out', 'Reset 7 view'])

    zoomIn.focus()
    zoomIn.click()
    await nextTick(); await nextTick()
    assert.deepEqual([pan.disabled, zoomIn.disabled, zoomOut.disabled, reset.disabled], [false, false, false, false])
    assert.equal(document.activeElement, zoomIn, 'a press that leaves room keeps focus')

    // Zooming back out to the whole series reaches the bound: the control disables and focus moves on.
    zoomOut.focus()
    zoomOut.click()
    await nextTick(); await nextTick()
    assert.deepEqual([pan.disabled, zoomIn.disabled, zoomOut.disabled, reset.disabled], [true, false, true, true])
    assert.equal(document.activeElement, zoomIn, 'focus moves to the opposite zoom control')
  } finally {
    app.unmount(); host.remove()
  }
})

test('ChartRoot publishes shallow render styles without rebuilding data or projections', async () => {
  const prior = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'getContext')
  let draws = 0, exposed, queries = 0; const errors = [], style = shallowRef({ color: [1, 0, 0, 1], lineWidth: 3 })
  const context = { setTransform() { draws++ }, clearRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {} }
  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', { configurable: true, value: kind => kind === '2d' ? context : null })
  const host = document.createElement('div'); document.body.append(host)
  const app = createApp({ render: () => h(ChartRoot, { ref: value => { exposed = value }, onError: error => errors.push(String(error)),
    dom: { renderer: 'canvas2d', renderStyle: style.value } }, { default: () => [controlledChartDeclarations(), h(ChartPlot, null, () => h(ChartRenderer))] }) })
  try {
    app.mount(host); await nextTick(); await nextTick(); assert.deepEqual(errors, [])
    assert.equal(draws, 1); assert.equal(context.lineWidth, 3); const datumPaint = context.strokeStyle
    const owner = exposed.controller, diagnostics = exposed.getDeclarationDiagnostics(), project = owner.project.bind(owner)
    owner.project = input => { queries++; return project(input) }
    style.value.lineWidth = 9; await nextTick(); assert.equal(draws, 1, 'deep edits do not publish'); assert.equal(context.lineWidth, 3)
    style.value = { color: [0, 1, 0, 1], lineWidth: 6 }; await nextTick(); assert.equal(context.lineWidth, 6)
    assert.equal(context.strokeStyle, datumPaint, 'canonical datum colors remain authoritative over fallback paint')
    assert.equal(draws, 2); assert.equal(queries, 0); assert.ok(exposed.controller === owner)
    assert.deepEqual(exposed.getDeclarationDiagnostics(), diagnostics)
    style.value = { lineWidth: 0 }; await nextTick(); assert.equal(errors.length, 1); assert.equal(draws, 2)
    style.value = undefined; await nextTick(); assert.equal(draws, 3); assert.equal(queries, 0)
    assert.notEqual(context.lineWidth, 6); assert.equal(context.strokeStyle, datumPaint)
    const retained = exposed; app.unmount(); assert.equal(retained.controller, null); assert.equal(host.querySelector('[data-chart-overlay]'), null)
  } finally {
    if (host.firstChild) app.unmount(); host.remove()
    if (prior) Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', prior); else delete HTMLCanvasElement.prototype.getContext
  }
})

test('ChartRoot warns when controlled ownership shape changes without a remount', async () => {
  const selection = shallowRef(undefined)
  const activeDatum = shallowRef(undefined)
  const cursor = shallowRef(undefined)
  const view = shallowRef(undefined)
  const warnings = []
  const originalWarn = console.warn
  let controller = null
  const host = document.createElement('div')
  document.body.append(host)
  console.warn = (message) => warnings.push(String(message))
  const app = createApp({
    render: () => h(ChartRoot, {
      modelValue: selection.value,
      activeDatum: activeDatum.value,
      cursor: cursor.value,
      view: view.value,
    }, {
      default: (slot) => {
        controller = slot.controller ?? controller
        return controlledChartDeclarations()
      },
    }),
  })
  try {
    app.mount(host)
    await nextTick(); await nextTick()
    selection.value = { type: 'points', ids: [1] }
    activeDatum.value = null
    cursor.value = null
    view.value = null
    await nextTick(); await nextTick()
    assert.equal(warnings.length, 4)
    for (const property of ['modelValue', 'activeDatum', 'cursor', 'view']) {
      assert.ok(warnings.some((message) => message.includes(`cannot switch ${property}`)), property)
    }
    controller.dispatch({ type: 'set-cursor', id: '2' })
    assert.equal(controller.getSnapshot().state.cursor, '2', 'ownership remains uncontrolled after the unsupported switch')
  } finally {
    console.warn = originalWarn
    app.unmount()
    host.remove()
  }
})

test('ChartRoot publishes every controlled request after the generic command callback', async () => {
  const seed = createChartController({ definition: controlledChartDefinition, viewCapabilities: [{ axisID: 'x' }] })
  const selection = shallowRef({ type: 'points', ids: [1] })
  const activeDatum = shallowRef(1)
  const cursor = shallowRef(1)
  const view = shallowRef(seed.getSnapshot().state.view)
  seed.dispose()
  const observed = []
  let controller = null
  const ownerValue = (slice) => slice === 'activeDatum' ? activeDatum.value
    : slice === 'cursor' ? cursor.value
      : slice === 'selection' ? selection.value : view.value
  const committedValue = (slice) => slice === 'activeDatum' ? controller.getSnapshot().state.activeDatum
    : slice === 'cursor' ? controller.getSnapshot().state.cursor
      : slice === 'selection' ? controller.getSnapshot().state.selection : controller.getSnapshot().state.view
  const recordChange = (slice, requested) => observed.push({
    phase: 'change', slice, requested, owner: ownerValue(slice), committed: committedValue(slice),
  })
  const host = document.createElement('div')
  document.body.append(host)
  const app = createApp({
    render: () => h(ChartRoot, {
      modelValue: selection.value,
      activeDatum: activeDatum.value,
      cursor: cursor.value,
      view: view.value,
      'onUpdate:modelValue': (next) => { selection.value = next; recordChange('selection', next) },
      'onUpdate:activeDatum': (next) => { activeDatum.value = next; recordChange('activeDatum', next) },
      'onUpdate:cursor': (next) => { cursor.value = next; recordChange('cursor', next) },
      'onUpdate:view': (next) => { view.value = next; recordChange('view', next) },
      onCommand: (command) => {
        const slice = command.type === 'active-change-requested' ? 'activeDatum'
          : command.type === 'cursor-change-requested' ? 'cursor'
            : command.type === 'selection-change-requested' ? 'selection'
              : command.type === 'view-change-requested' ? 'view' : null
        if (slice === null) return
        const requested = command.type === 'selection-change-requested' ? command.selection
          : command.type === 'view-change-requested' ? command.view : command.id
        observed.push({ phase: 'command', slice, requested, owner: ownerValue(slice), committed: committedValue(slice) })
      },
    }, {
      default: (slot) => {
        controller = slot.controller ?? controller
        return controlledChartDeclarations()
      },
    }),
  })
  app.mount(host)
  await nextTick(); await nextTick()
  assert.ok(controller)

  const scenarios = [
    { slice: 'activeDatum', event: { type: 'set-active', id: '2' } },
    { slice: 'cursor', event: { type: 'set-cursor', id: '2' } },
    { slice: 'selection', event: { type: 'set-selection', selection: { type: 'points', ids: ['2'] } } },
    { slice: 'view', event: { type: 'zoom-axis-view', axisID: 'x', factor: 2, phase: 'settled' } },
  ]
  for (const scenario of scenarios) {
    observed.length = 0
    const beforeOwner = ownerValue(scenario.slice)
    const beforeCommitted = committedValue(scenario.slice)
    const result = controller.dispatch(scenario.event)
    assert.equal(result.ok, true)
    assert.deepEqual(observed.map(({ phase, slice }) => [phase, slice]), [
      ['command', scenario.slice], ['change', scenario.slice],
    ])
    assert.deepEqual(observed[0].owner, beforeOwner)
    assert.deepEqual(observed[0].committed, beforeCommitted)
    assert.deepEqual(observed[1].owner, observed[1].requested)
    assert.deepEqual(observed[1].committed, beforeCommitted)
    await nextTick(); await nextTick()
    assert.deepEqual(committedValue(scenario.slice), ownerValue(scenario.slice))
  }

  app.unmount()
  host.remove()
})

test('direct gestures require a declared visible or external control alternative', async () => {
  const errors = []
  const host = document.createElement('div')
  document.body.append(host)
  const app = createApp({
    render: () => h(ChartRoot, { onError: (error) => errors.push(error) }, () => [
      h(ChartCartesian, null, () => [
        h(ChartXAxis, { id: 'x', scale: 'linear' }),
        h(ChartYAxis, { id: 'y', scale: 'linear' }),
        h(ChartLine, { id: 'series', data: [{ id: 1, x: 0, y: 0 }], xAxis: 'x', yAxis: 'y' }),
        h(ChartNavigation, { drag: 'pan' }),
      ]),
      h(ChartPlot, null, () => h(ChartRenderer)),
    ]),
  })
  app.mount(host)
  await nextTick()
  assert.equal(errors.length, 1)
  assert.match(String(errors[0]), /ChartViewControls|ChartExternalViewControls/)
  app.unmount(); host.remove()
})

test('external Chart controls admit gestures and release their declaration without owning application controls', async (t) => {
  const enabled = shallowRef(true), errors = [], projections = []
  let exposed, controller, mounted = false
  const host = document.createElement('div'); document.body.append(host)
  const app = createApp({ render: () => h('div', [
    h('button', { onClick: () => controller.dispatch({ type: 'zoom-axis-view', axisID: 'x', factor: 2, phase: 'settled' }) }, 'External zoom'),
    h(ChartRoot, { ref: value => { if (value) exposed = value },
      dom: { renderer: mockRenderer(projections) }, onError: error => errors.push(error) }, {
      default: state => {
        controller = state.controller
        return [controlledChartDeclarations(), h(ChartNavigation, { axes: ['x'], drag: enabled.value ? 'pan' : 'none' }),
          enabled.value ? h(ChartExternalViewControls) : null, h(ChartPlot, null, () => h(ChartRenderer))]
      },
    }),
  ]) })
  t.after(() => { if (mounted) app.unmount(); host.remove() })
  app.mount(host); mounted = true; await nextTick(); await nextTick()
  assert.deepEqual(errors, []); assert.ok(controller)
  const owner = controller, diagnostics = exposed.getDeclarationDiagnostics()
  const before = owner.getSnapshot().state.view
  host.querySelector('button').click(); await nextTick(); await nextTick()
  assert.notDeepEqual(owner.getSnapshot().state.view, before, 'the application-owned control changes the real chart view')
  assert.equal(host.querySelectorAll('button').length, 1, 'the external declaration creates no competing controls')
  enabled.value = false; await nextTick(); await nextTick()
  assert.deepEqual(errors, []); assert.equal(controller, owner)
  assert.equal(exposed.getDeclarationDiagnostics().registeredRecords, diagnostics.registeredRecords - 1)
  enabled.value = true; await nextTick(); await nextTick()
  assert.deepEqual(errors, []); assert.equal(controller, owner)
  assert.equal(exposed.getDeclarationDiagnostics().registeredRecords, diagnostics.registeredRecords)
  app.unmount(); mounted = false
  assert.equal(exposed.getDeclarationDiagnostics().registeredRecords, 0)
  assert.ok(host.querySelector('button') === null, 'the application unmount owns the external button lifetime')
})

test('a chart can do what its components bring, also when they join later', async (t) => {
  const complete = shallowRef(false), errors = [], projections = []
  let controller
  const host = document.createElement('div'); document.body.append(host)
  const app = createApp({ render: () => h(ChartRoot, { dom: { renderer: mockRenderer(projections) }, onError: error => errors.push(error) }, {
    default: state => {
      controller = state.controller
      return [
        h(ChartCartesian, null, () => [
          h(ChartXAxis, { id: 'x', scale: 'temporal', field: 'month' }, () => complete.value ? h(ChartAxisView) : null),
          h(ChartYAxis, { id: 'y', scale: 'linear', field: 'revenue' }),
          h(ChartLine, { id: 'series', data: initial, xAxis: 'x', yAxis: 'y' }),
          complete.value ? h(ChartScatter, { id: 'points', data: [{ id: 3, month: 500, revenue: 15 }], xAxis: 'x', yAxis: 'y' }) : null,
        ]),
        complete.value ? [h(ChartExternalViewControls), h(ChartNavigation, { drag: 'pan' })] : null,
        h(ChartPlot, null, () => h(ChartSurface)),
      ]
    },
  }) })
  t.after(() => { app.unmount(); host.remove() })
  app.mount(host); await nextTick(); await nextTick()
  assert.deepEqual(errors, [])
  const canvas = host.querySelector('canvas')
  assert.equal(canvas.getAttribute('data-part'), 'renderer')
  assert.equal(host.querySelector('[data-chart-overlay]'), null, 'the axes belong to the renderer')
  const zoom = { type: 'zoom-axis-view', axisID: 'x', factor: 2, phase: 'settled' }
  assert.equal(controller.dispatch(zoom).ok, false)
  const owner = controller
  complete.value = true; await nextTick(); await nextTick()
  assert.deepEqual(errors, []); assert.equal(controller, owner)
  assert.deepEqual(owner.getDefinition().layers.map(({ kind }) => kind), ['line', 'scatter'])
  assert.equal(canvas.getAttribute('data-drag'), 'pan')
  const before = owner.getSnapshot().state.view
  assert.equal(owner.dispatch(zoom).ok, true)
  assert.notDeepEqual(owner.getSnapshot().state.view, before)
  complete.value = false; await nextTick(); await nextTick()
  assert.deepEqual(errors, [])
  assert.equal(canvas.hasAttribute('data-drag'), false)
  assert.equal(owner.getSnapshot().state.view, null)
})

test('a surface without a renderer of its own is reported', async (t) => {
  const errors = []
  const host = document.createElement('div'); document.body.append(host)
  const app = createApp({ render: () => h(ChartRoot, { onError: error => errors.push(error) }, () => [
    controlledChartDeclarations(), h(ChartPlot, null, () => h(ChartSurface)),
  ]) })
  t.after(() => { app.unmount(); host.remove() })
  app.mount(host); await nextTick(); await nextTick()
  assert.equal(errors.length, 1)
  assert.match(String(errors[0]), /requires a renderer/u)
})

test('ChartRoot surfaces later DOM projection failures through its existing onError contract', async () => {
  const data = shallowRef(Object.freeze([{ id: 1, x: 0, y: 0 }]))
  const projections = []
  const errors = []
  const host = document.createElement('div')
  document.body.append(host)
  const app = createApp({
    render: () => h(ChartRoot, {
      dom: {
        renderer: mockRenderer(projections),
        renderPolicy: { type: 'fixed', renderScale: 1, maximumRepresentatives: 1 },
      },
      onError: (error) => errors.push(error),
    }, () => [
      h(ChartCartesian, null, () => [
        h(ChartXAxis, { id: 'x', scale: 'linear' }),
        h(ChartYAxis, { id: 'y', scale: 'linear' }),
        h(ChartScatter, { id: 'series', data: data.value, xAxis: 'x', yAxis: 'y' }),
      ]),
      h(ChartPlot, null, () => h(ChartRenderer)),
    ]),
  })

  app.mount(host)
  await nextTick(); await nextTick()
  assert.equal(errors.length, 0)
  assert.equal(projections.length, 1)

  data.value = Object.freeze([{ id: 1, x: 0, y: 0 }, { id: 2, x: 1, y: 1 }])
  await nextTick(); await nextTick()
  await new Promise((resolve) => browserWindow.requestAnimationFrame(resolve))
  assert.equal(errors.length, 1)
  assert.equal(errors[0].code, 'chart-projection-ceiling-exceeded')
  assert.equal(projections.length, 1, 'the last successful visual projection is preserved')

  app.unmount()
  host.remove()
})

test('ChartRoot moves its marks with the motion planner of its DOM options', async (t) => {
  const data = shallowRef([{ id: 1, x: 0, y: 1 }, { id: 2, x: 10, y: 2 }])
  const frames = []
  const host = document.createElement('div')
  document.body.append(host)
  const dom = { renderer: mockRenderer(frames), motion: createChartMotionPlanner({ duration: 200 }) }
  const app = createApp({ render: () => h(ChartRoot, { dom }, () => [
    h(ChartCartesian, null, () => [
      h(ChartXAxis, { id: 'x', scale: 'linear' }),
      h(ChartYAxis, { id: 'y', scale: 'linear', domain: { kind: 'numeric', minimum: 0, maximum: 10 } }),
      h(ChartScatter, { id: 'series', data: data.value, xAxis: 'x', yAxis: 'y' }),
    ]),
    h(ChartPlot, null, () => h(ChartRenderer)),
  ]) })
  t.after(() => { app.unmount(); host.remove() })
  app.mount(host)
  await nextTick(); await nextTick()
  assert.equal(frames.length, 1)
  data.value = [{ id: 1, x: 0, y: 8 }, { id: 2, x: 10, y: 9 }]
  await nextTick(); await nextTick()
  const deadline = Date.now() + 2_000
  while ((frames.length < 2 || frames.at(-1).progress !== undefined) && Date.now() < deadline) {
    await new Promise(resolve => browserWindow.requestAnimationFrame(resolve))
  }
  assert.ok(frames[1].progress < 1, 'the marks pass between the two projections')
  assert.equal(frames.at(-1).progress, undefined)
})

test('granular provider selectors publish only their selected changes and release on unmount', async () => {
  const controller = createChartController({
    definition: {
      coordinate: { kind: 'cartesian', axes: [
        { id: 'x', orientation: 'x', scale: 'linear' },
        { id: 'y', orientation: 'y', scale: 'linear' },
      ] },
      layers: [{ id: 'series', kind: 'line', data: [{ id: 1, x: 0, y: 0 }], xAxis: 'x', yAxis: 'y' }],
    },
  })
  const renders = { cursor: 0, layer: 0, axis: 0 }
  const CursorProbe = { setup() { const value = useChartSelector((state) => state?.cursor); return () => { renders.cursor += 1; return String(value.value) } } }
  const LayerProbe = { setup() { const value = useChartLayerSelector('series', (layer) => layer?.kind); return () => { renders.layer += 1; return String(value.value) } } }
  const AxisProbe = { setup() { const value = useChartAxisSelector('x', (axis) => axis?.scale); return () => { renders.axis += 1; return String(value.value) } } }
  const host = document.createElement('div')
  document.body.append(host)
  const app = createApp({ render: () => h(ChartProvider, { controller }, () => [h(CursorProbe), h(LayerProbe), h(AxisProbe)]) })
  app.mount(host)
  await nextTick()
  assert.deepEqual(renders, { cursor: 1, layer: 1, axis: 1 })
  controller.dispatch({ type: 'set-cursor', id: 1 })
  await nextTick()
  assert.deepEqual(renders, { cursor: 2, layer: 1, axis: 1 })
  app.unmount()
  controller.dispatch({ type: 'set-cursor', id: null })
  await nextTick()
  assert.deepEqual(renders, { cursor: 2, layer: 1, axis: 1 })
  controller.dispose(); host.remove()
})

test('ChartRoot hydrates deterministic structure before creating renderer resources', async () => {
  const projections = []
  const renderer = mockRenderer(projections)
  let hydratedController = null
  const component = {
    render: () => h(ChartRoot, { dom: { renderer, accessibilityLabel: 'Signups' } }, {
      default: (slot) => {
        hydratedController = slot.controller
        return [
          h(ChartCartesian, null, () => [
            h(ChartXAxis, { id: 'x', scale: 'linear' }),
            h(ChartYAxis, { id: 'y', scale: 'linear' }),
            h(ChartLine, { id: 'series', data: [{ id: 1, x: 0, y: 0 }], xAxis: 'x', yAxis: 'y' }),
          ]),
          h(ChartPlot, null, () => h(ChartRenderer)),
        ]
      },
    }),
  }
  const html = await renderToString(createSSRApp(component))
  assert.equal(projections.length, 0)
  assert.match(html, /data-part="root"/)
  assert.match(html, /data-part="plot"/)
  assert.match(html, /data-part="renderer"/)
  // Assistive technology finds the named chart region before hydration.
  assert.match(html, /<div role="region" aria-label="Signups"[^>]*data-part="root"/)

  const host = document.createElement('div')
  host.innerHTML = html
  document.body.append(host)
  const app = createSSRApp(component)
  app.mount(host)
  await nextTick(); await nextTick()
  assert.ok(hydratedController)
  assert.ok(projections.length >= 1)
  const root = host.querySelector('[data-part="root"]')
  assert.equal(root.getAttribute('role'), 'region')
  assert.equal(root.getAttribute('aria-label'), 'Signups')
  assert.equal(root.getAttribute('tabindex'), '0')
  app.unmount(); host.remove()
})

test('two roots synchronize axis-domain views only through consumer-owned controlled state', async () => {
  const definition = {
    coordinate: { kind: 'cartesian', axes: [
      { id: 'x', orientation: 'x', scale: 'linear' },
      { id: 'y', orientation: 'y', scale: 'linear' },
    ] },
    layers: [{ id: 'series', kind: 'line', data: [{ id: 1, x: 0, y: 0 }, { id: 2, x: 10, y: 10 }], xAxis: 'x', yAxis: 'y' }],
  }
  const seed = createChartController({ definition, viewCapabilities: [{ axisID: 'x' }] })
  const view = shallowRef(seed.getSnapshot().state.view)
  seed.dispose()
  const controllers = []
  const chart = (index) => h(ChartRoot, {
    view: view.value,
    'onUpdate:view': (next) => { view.value = next },
  }, {
    default: (slot) => {
      controllers[index] = slot.controller
      return h(ChartCartesian, null, () => [
        h(ChartXAxis, { id: 'x', scale: 'linear' }, () => h(ChartAxisView)),
        h(ChartYAxis, { id: 'y', scale: 'linear' }),
        h(ChartLine, { id: 'series', data: definition.layers[0].data, xAxis: 'x', yAxis: 'y' }),
      ])
    },
  })
  const host = document.createElement('div')
  document.body.append(host)
  const app = createApp({ render: () => h('div', [chart(0), chart(1)]) })
  app.mount(host)
  await nextTick(); await nextTick()
  controllers[0].dispatch({ type: 'zoom-axis-view', axisID: 'x', factor: 2, phase: 'settled' })
  await nextTick(); await nextTick()
  assert.deepEqual(controllers[0].getSnapshot().state.view, view.value)
  assert.deepEqual(controllers[1].getSnapshot().state.view, view.value)
  assert.deepEqual(
    controllers[0].getSnapshot().state.view.axes[0].visible,
    controllers[1].getSnapshot().state.view.axes[0].visible,
  )
  app.unmount(); host.remove()
})
