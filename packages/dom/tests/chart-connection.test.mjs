import assert from 'node:assert/strict'
import test from 'node:test'
import { Window } from 'happy-dom'
import { createChartController } from '@sectile/chart/controller'
import {
  composeDOMChart, createChartRenderer, createDOMChart, domChartGuidesFeature, domChartNavigationFeature, domChartRendererFeature,
  tryComposeDOMChart, tryCreateDOMChart, tryNormalizeDOMChartNavigation,
} from '../.verification-dist/chart.js'

function fixture(profile = 'point', data = [
  { id: 1, x: 0, y: 0 }, { id: '1', x: 1, y: 1 },
]) {
  const window = new Window({ url: 'https://sectile.dev/chart' })
  const root = window.document.createElement('div')
  const canvas = window.document.createElement('canvas')
  root.append(canvas)
  window.document.body.append(root)
  root.getBoundingClientRect = () => ({ x: 0, y: 0, left: 0, top: 0, right: 100, bottom: 100, width: 100, height: 100, toJSON() {} })
  canvas.getBoundingClientRect = root.getBoundingClientRect
  const renders = []
  let disconnected = 0
  const renderer = {
    capabilities: { canvas2d: true, webgl2: false, asynchronousGPUTiming: false },
    render: (projection) => renders.push(projection),
    getDiagnostics: () => ({ mode: 'canvas2d', uploadedBytes: 0, drawCalls: 1, liveResources: 1 }),
    flush() {},
    disconnect: () => { disconnected += 1 },
  }
  const controller = createChartController({ model: { layers: [{ id: 'points', profile, data }] } })
  return { window, root, canvas, renderer, controller, renders, disconnected: () => disconnected }
}

test('the DOM axis writes temporal categories as dates and other categories as they are', () => {
  const written = (axis, values) => {
    const value = fixture()
    const controller = createChartController({ definition: {
      coordinate: { kind: 'cartesian', axes: [{ id: 'x', orientation: 'x', scale: 'categorical', ...axis }, { id: 'y', orientation: 'y', scale: 'linear' }] },
      layers: [{ id: 'l', kind: 'line', xAxis: 'x', yAxis: 'y', data: values.map((x, id) => ({ id, x, y: 1 })) }],
    } })
    const connection = createDOMChart({ root: value.root, canvas: value.canvas, controller, renderer: value.renderer })
    const labels = [...value.root.querySelectorAll('[data-chart-overlay="axis-value"]')].map((node) => node.textContent)
    connection.disconnect()
    controller.dispose()
    return labels.slice(0, values.length)
  }
  const friday = Date.UTC(2026, 8, 4)
  assert.deepEqual(written({ categories: 'temporal' }, [friday, friday + 3 * 86_400_000]), ['2026-09-04', '2026-09-07'])
  assert.deepEqual(written({}, [2, 10]), ['2', '10'])
})

test('DOM Chart projects synchronously and exposes a bounded mixed-ID accessibility view', () => {
  const value = fixture()
  const connection = createDOMChart({
    root: value.root,
    canvas: value.canvas,
    controller: value.controller,
    renderer: value.renderer,
    accessibilityLabel: 'Revenue chart',
  })
  assert.equal(value.renders.length, 1)
  assert.deepEqual(connection.getViewport(), { width: 100, height: 100, devicePixelRatio: 1 })
  assert.equal(value.root.getAttribute('role'), 'region')
  assert.equal(value.root.getAttribute('aria-label'), 'Revenue chart')
  const list = value.root.querySelector('[role="listbox"]')
  assert.equal(list.getAttribute('aria-label'), 'Revenue chart')
  connection.setAccessibilityLabel('Quarterly revenue chart')
  assert.equal(value.root.getAttribute('aria-label'), 'Quarterly revenue chart')
  assert.equal(list.getAttribute('aria-label'), 'Quarterly revenue chart')
  connection.setAccessibilityLabel()
  assert.equal(value.root.getAttribute('aria-label'), 'Chart')
  assert.equal(list.getAttribute('aria-label'), 'Chart')
  const options = [...value.root.querySelectorAll('[role="option"]')]
  assert.equal(options.length, 2)
  assert.notEqual(options[0].id, options[1].id)
  assert.deepEqual(options.map((option) => option.getAttribute('aria-selected')), ['false', 'false'])
  connection.disconnect()
  assert.equal(value.root.hasAttribute('role'), false)
  assert.equal(value.root.querySelector('[role="listbox"]'), null)
  assert.equal(value.disconnected(), 0, 'borrowed renderer remains caller-owned')
})

test('DOM Chart applies initial paint before the first owned or explicitly borrowed draw', () => {
  for (const borrowed of [false, true]) {
    const value = fixture(), context = { setTransform() {}, clearRect() {}, beginPath() {}, arc() {}, fill() {} }
    value.canvas.getContext = kind => kind === '2d' ? context : null
    const renderer = borrowed ? createChartRenderer(value.canvas, { mode: 'canvas2d' }) : 'canvas2d'
    const connection = createDOMChart({ root: value.root, canvas: value.canvas, controller: value.controller, renderer,
      renderStyle: { color: [1, 0, 0, 1] } })
    try { assert.equal(context.fillStyle, 'rgba(255, 0, 0, 1)') }
    finally { connection.disconnect(); if (borrowed) renderer.disconnect(); value.controller.dispose(); value.window.happyDOM.abort() }
    assert.equal(connection.getRendererDiagnostics().liveResources, 0)
  }
  const value = fixture()
  try {
    const result = tryCreateDOMChart({ root: value.root, canvas: value.canvas, controller: value.controller, renderer: value.renderer, renderStyle: {} })
    assert.equal(result.ok, false); assert.equal(value.renders.length, 0); assert.equal(value.disconnected(), 0)
    assert.equal(value.root.querySelector('[role="listbox"]'), null)
  } finally { value.controller.dispose(); value.window.happyDOM.abort() }
})

test('DOM Chart captures separate visual overlay owners and retains interaction', () => {
  for (const [initial, expected] of [
    [{ axes: 'renderer' }, ['grid', 'legend']],
    [{ grid: 'renderer', legend: 'renderer' }, ['axes']],
    [{ axes: 'renderer', grid: 'renderer', legend: 'renderer' }, []],
  ]) {
    const value = fixture()
    const options = { root: value.root, canvas: value.canvas, controller: value.controller, renderer: value.renderer }
    assert.equal(tryCreateDOMChart({ ...options, overlay: { grid: 'external' } }).ok, false)
    assert.equal(value.root.querySelector('svg'), null)
    const controller = createChartController({ definition: {
      coordinate: { kind: 'cartesian', axes: [
        { id: 'x', orientation: 'x', scale: 'linear', field: 'x' },
        { id: 'y', orientation: 'y', scale: 'linear', field: 'y' },
      ] },
      layers: [{ id: 'series', kind: 'scatter', xAxis: 'x', yAxis: 'y', data: [{ id: 1, x: 0, y: 0 }, { id: 2, x: 1, y: 1 }] }],
    } })
    const overlay = { ...initial }
    const connection = createDOMChart({ ...options, controller, overlay })
    try {
      Object.assign(overlay, { axes: 'dom', grid: 'dom', legend: 'dom' })
      controller.dispatch({ type: 'set-active', id: 1 })
      controller.dispatch({ type: 'set-cursor', id: 2 })
      controller.dispatch({ type: 'set-selection', selection: { type: 'points', ids: [2] } })
      connection.flush()
      const svg = value.root.querySelector('svg')
      assert.deepEqual([...svg.children].map((group) => group.getAttribute('data-chart-overlay')), [...expected, 'interaction'])
      assert.equal(value.root.querySelectorAll('[data-chart-overlay="interaction-active"]').length, 1)
      assert.equal(value.root.querySelectorAll('[data-chart-overlay="interaction-selection"]').length, 1)
      assert.equal(value.root.querySelectorAll('[role="option"]').length, 2)
      assert.equal(value.renders.at(-1).layout.axes.length, 2)
    } finally {
      connection.disconnect()
      controller.dispose()
      value.controller.dispose()
      value.window.happyDOM.abort()
    }
    assert.equal(value.disconnected(), 0)
    assert.equal(value.root.querySelector('svg'), null)
  }
})

test('a composed DOM Chart does what its features say, as a complete one does, and refuses what needs another', () => {
  const definition = {
    coordinate: { kind: 'cartesian', axes: [
      { id: 'x', orientation: 'x', scale: 'linear', field: 'x' }, { id: 'y', orientation: 'y', scale: 'linear', field: 'y' },
    ] },
    layers: [{ id: 'series', kind: 'scatter', xAxis: 'x', yAxis: 'y', data: [0, 0.5, 1].map((x, id) => ({ id, x, y: x })) }],
  }
  const navigation = { drag: 'pan', wheel: 'zoom', keyboard: true, controlAlternative: 'external' }
  const open = (connect, options = {}) => {
    const value = fixture()
    value.canvas.setPointerCapture = () => {}
    const controller = createChartController({ definition, viewCapabilities: [{ axisID: 'x', minimumSpan: 0.1 }] })
    const result = connect({ root: value.root, canvas: value.canvas, controller, renderer: value.renderer, ...options })
    return { ...value, controller, result, connection: result.value }
  }
  const drawn = ({ root }) => [...root.querySelector('svg').children].map((group) => [group.getAttribute('data-chart-overlay'), group.innerHTML])
  const drag = ({ canvas, window, controller }) => {
    const before = controller.getSnapshot().state.view
    for (const [type, clientX] of [['pointerdown', 40], ['pointermove', 60], ['pointerup', 60]]) {
      canvas.dispatchEvent(new window.PointerEvent(type, { pointerId: 1, button: 0, clientX, clientY: 50 }))
    }
    return controller.getSnapshot().state.view !== before
  }

  const whole = open(tryCreateDOMChart, { navigation })
  const composed = open(tryComposeDOMChart, { navigation, features: [domChartGuidesFeature, domChartNavigationFeature] })
  for (const chart of [whole, composed]) {
    chart.controller.dispatch({ type: 'zoom-axis-view', axisID: 'x', factor: 2, anchor: 0.5, phase: 'settled' })
    chart.controller.dispatch({ type: 'set-cursor', id: 1 })
    chart.connection.flush()
  }
  assert.deepEqual(drawn(composed).map(([name]) => name), ['grid', 'axes', 'legend', 'interaction'])
  assert.deepEqual(drawn(composed), drawn(whole))
  assert.deepEqual(composed.connection.getLifecycleDiagnostics(), whole.connection.getLifecycleDiagnostics())
  assert.deepEqual([drag(composed), drag(whole)], [true, true])
  whole.connection.disconnect(); composed.connection.disconnect()

  const bare = open(tryComposeDOMChart, { features: [], navigation: { controlAlternative: 'external' } })
  bare.controller.dispatch({ type: 'set-cursor', id: 2 })
  bare.connection.flush()
  assert.deepEqual(drawn(bare).map(([name]) => name), ['interaction'], 'guides belong to the renderer')
  assert.equal(bare.connection.getPointerNavigation(), null)
  assert.equal(bare.connection.getLifecycleDiagnostics().listeners, 4)
  assert.equal(drag(bare), false)
  assert.match(bare.connection.setNavigation(navigation).error.message, /domChartNavigationFeature/u)
  assert.equal(bare.connection.setNavigation({}).ok, true)
  assert.equal(bare.connection.setNavigation(navigation, { features: [null] }).ok, false)
  assert.equal(bare.connection.setNavigation(navigation, { features: [domChartNavigationFeature] }).ok, true, 'a chart learns to move later')
  assert.equal(bare.canvas.getAttribute('data-drag'), 'pan')
  bare.controller.dispatch({ type: 'zoom-axis-view', axisID: 'x', factor: 2, anchor: 0.5, phase: 'settled' })
  bare.connection.flush()
  assert.equal(drag(bare), true)
  bare.connection.disconnect()
  assert.equal(bare.canvas.hasAttribute('data-drag'), false)
  assert.equal(bare.connection.setNavigation(navigation, { features: [domChartNavigationFeature] }).ok, true)
  assert.equal(drag(bare), false, 'a disconnected chart stays disconnected')

  for (const [options, message] of [
    [{ features: [], navigation }, /domChartNavigationFeature/u],
    [{ features: [], overlay: { axes: 'dom' } }, /domChartGuidesFeature/u],
    [{ features: [domChartGuidesFeature], renderer: 'auto' }, /domChartRendererFeature/u],
    [{ features: [domChartGuidesFeature], renderer: undefined }, /domChartRendererFeature/u],
    [{}, /features/u], [{ features: ['guides'] }, /features/u],
  ]) {
    const refused = open(tryComposeDOMChart, options)
    assert.equal(refused.result.ok, false)
    assert.match(refused.result.error.message, message)
    assert.equal(refused.root.querySelector('svg'), null)
  }
  assert.equal(tryComposeDOMChart(null).ok, false)

  const own = open((options) => ({ value: composeDOMChart(options) }), {
    features: [domChartRendererFeature], renderer: 'canvas2d',
    canvas: Object.assign(fixture().canvas, { getContext: () => ({ setTransform() {}, clearRect() {}, beginPath() {}, arc() {}, fill() {} }) }),
  })
  assert.equal(own.connection.getRendererDiagnostics().mode, 'canvas2d')
  own.connection.disconnect()
})

test('DOM Chart paint updates reuse the canonical projection and recover failed draws without queries', () => {
  const value = fixture(); let queries = 0, measures = 0, publications = 0, draws = 0, fail = false
  const originalProject = value.controller.project.bind(value.controller)
  value.controller.project = input => { queries++; return originalProject(input) }
  const bounds = value.canvas.getBoundingClientRect
  value.canvas.getBoundingClientRect = () => { measures++; return bounds() }
  const context = { setTransform() {}, clearRect() {}, beginPath() {}, arc() {}, fill() {} }
  value.canvas.getContext = kind => kind === '2d' ? context : null
  const renderer = createChartRenderer(value.canvas, { mode: 'canvas2d' }), draw = renderer.render.bind(renderer)
  renderer.render = projection => { draws++; if (fail) throw Error('draw boundary'); draw(projection) }
  const connection = createDOMChart({ root: value.root, canvas: value.canvas, controller: value.controller, renderer,
    onProjectionChange: () => publications++ })
  try {
    const projection = connection.getProjection(), before = [queries, measures, publications], firstDraws = draws
    const style = { color: [1, 0, 0, 1] }
    assert.deepEqual(connection.setRenderStyle(style), { ok: true, value: true })
    assert.equal(context.fillStyle, 'rgba(255, 0, 0, 1)'); assert.equal(draws, firstDraws + 1)
    assert.ok(connection.getProjection() === projection); assert.deepEqual([queries, measures, publications], before)
    assert.deepEqual(connection.setRenderStyle(style), { ok: true, value: false }); assert.equal(draws, firstDraws + 1)
    assert.equal(connection.setRenderStyle({ color: [2, 0, 0, 1] }).ok, false); assert.equal(draws, firstDraws + 1)
    fail = true; assert.equal(connection.setRenderStyle({ color: [0, 1, 0, 1] }).ok, false)
    fail = false; assert.deepEqual(connection.setRenderStyle({ color: [0, 1, 0, 1] }), { ok: true, value: false })
    assert.equal(context.fillStyle, 'rgba(0, 255, 0, 1)'); assert.deepEqual([queries, measures, publications], before)
  } finally { connection.disconnect() }
  assert.equal(connection.setRenderStyle({}).ok, false)
  assert.equal(renderer.getDiagnostics().liveResources, 1, 'borrowed renderer remains caller-owned'); renderer.disconnect()
  assert.deepEqual(connection.getLifecycleDiagnostics(), { listeners: 0, observers: 0, frames: 0, timers: 0, subscriptions: 0, overlayNodes: 0 })
  value.controller.dispose(); value.window.happyDOM.abort()
})

test('DOM Chart reports unsupported or throwing borrowed paint updates without drawing or taking ownership', () => {
  const value = fixture(), connection = createDOMChart({ root: value.root, canvas: value.canvas, controller: value.controller, renderer: value.renderer })
  try {
    assert.equal(connection.setRenderStyle({ color: [1, 0, 0, 1] }).ok, false)
    Object.defineProperty(value.renderer, 'setStyle', { get() { throw Error('external capability getter') } })
    assert.equal(connection.setRenderStyle({}).ok, false); assert.equal(value.renders.length, 1)
  }
  finally { connection.disconnect(); value.controller.dispose(); value.window.happyDOM.abort() }
  assert.equal(value.disconnected(), 0)
})

test('DOM Chart projection and overlay use the canvas viewport inside a larger root', () => {
  const value = fixture()
  let rootReads = 0, canvasReads = 0, resize
  value.window.ResizeObserver = class {
    constructor(callback) { resize = callback }
    observe() {}
    disconnect() {}
  }
  value.root.getBoundingClientRect = () => (rootReads += 1, {
    x: 10, y: 20, left: 10, top: 20, right: 130, bottom: 200,
    width: 120, height: 180, toJSON() {},
  })
  let canvasRect = {
    x: 18, y: 64, left: 18, top: 64, right: 114, bottom: 176,
    width: 96, height: 112, toJSON() {},
  }
  value.canvas.getBoundingClientRect = () => (canvasReads += 1, canvasRect)
  const connection = createDOMChart({
    root: value.root,
    canvas: value.canvas,
    controller: value.controller,
    renderer: value.renderer,
  })
  assert.deepEqual(connection.getViewport(), { width: 96, height: 112, devicePixelRatio: 1 })
  assert.deepEqual(value.renders.at(-1)?.viewport, { width: 96, height: 112, devicePixelRatio: 1 })
  const overlay = value.root.querySelector('svg[aria-hidden="true"]')
  assert.equal(overlay?.style.left, '8px')
  assert.equal(overlay?.style.top, '44px')
  assert.equal(overlay?.style.width, '96px')
  assert.equal(overlay?.style.height, '112px')
  assert.equal(overlay?.style.maxInlineSize, 'var(--sectile-internal-chart-overlay-max-inline-size, none)')
  assert.equal(overlay?.getAttribute('viewBox'), '0 0 96 112')
  const projection = connection.getProjection(), renders = value.renders.length
  const children = [...overlay.childNodes]
  canvasRect = { x: 22, y: 72, left: 22, top: 72, right: 86, bottom: 152,
    width: 64, height: 80, toJSON() {} }
  const reads = [rootReads, canvasReads]
  resize([]); resize([])
  assert.deepEqual([rootReads, canvasReads], reads.map(count => count + 2))
  assert.equal(overlay.style.left, '12px')
  assert.equal(overlay.style.top, '52px')
  assert.equal(overlay.style.width, '64px')
  assert.equal(overlay.style.height, '80px')
  assert.equal(overlay.getAttribute('preserveAspectRatio'), 'none')
  assert.equal(overlay.getAttribute('viewBox'), '0 0 96 112')
  assert.equal(connection.getProjection(), projection, 'resize only synchronizes the physical overlay frame')
  assert.equal(value.renders.length, renders)
  assert.deepEqual([...overlay.childNodes], children)
  assert.equal(connection.getLifecycleDiagnostics().frames, 1)
  connection.flush()
  assert.equal(overlay.getAttribute('viewBox'), '0 0 64 80')
  assert.equal(connection.getLifecycleDiagnostics().frames, 0)
  connection.disconnect()
  const retiredReads = [rootReads, canvasReads], retiredStyle = overlay.getAttribute('style')
  resize([])
  assert.deepEqual([rootReads, canvasReads], retiredReads)
  assert.equal(overlay.getAttribute('style'), retiredStyle)
  assert.equal(connection.getLifecycleDiagnostics().frames, 0)
  value.controller.dispose(); value.window.happyDOM.abort()
})

test('DOM Chart accessibility IDs preserve exact stable identity and linkage', () => {
  const ids = ['%', '-25', '/', '-2F', 1, '1', 'a%b', 'a-25b', 'é', 'e\u0301']
  const value = fixture('point', ids.map((id, index) => ({ id, x: index, y: index })))
  const label = (id) => `${typeof id}:${String(id)}`
  const connection = createDOMChart({
    root: value.root,
    canvas: value.canvas,
    controller: value.controller,
    renderer: value.renderer,
    getAccessibleDatumLabel: label,
  })
  const options = [...value.root.querySelectorAll('[role="option"]')]
  assert.equal(options.length, ids.length)
  assert.equal(new Set(options.map((option) => option.id)).size, ids.length)
  const list = value.root.querySelector('[role="listbox"]')
  for (const id of ids) {
    value.controller.dispatch({ type: 'set-cursor', id })
    const activeID = list.getAttribute('aria-activedescendant')
    assert.notEqual(activeID, null)
    assert.equal(value.window.document.getElementById(activeID)?.textContent, label(id))
  }
  connection.disconnect()
})

test('a cursor description follows the cursor option and leaves other root descriptions intact', () => {
  const value = fixture()
  value.root.setAttribute('aria-describedby', 'note')
  const connection = createDOMChart({ root: value.root, canvas: value.canvas, controller: value.controller, renderer: value.renderer,
    cursorDescription: 'tip' })
  const option = (id) => [...value.root.querySelectorAll('[role="option"]')].find((node) => node.getAttribute('aria-posinset') === String(id))
  const described = () => [...value.root.querySelectorAll('[role="option"]')].filter((node) => node.getAttribute('aria-describedby')).length
  assert.equal(value.root.getAttribute('aria-describedby'), 'note tip')
  assert.equal(described(), 0)
  value.controller.dispatch({ type: 'set-cursor', id: 1 })
  assert.equal(option(1).getAttribute('aria-describedby'), 'tip')
  value.controller.dispatch({ type: 'set-cursor', id: '1' })
  assert.equal(option(1).getAttribute('aria-describedby'), null)
  assert.equal(option(2).getAttribute('aria-describedby'), 'tip')
  assert.deepEqual(connection.setCursorDescription('panel'), { ok: true, value: undefined })
  assert.equal(option(2).getAttribute('aria-describedby'), 'panel')
  assert.equal(value.root.getAttribute('aria-describedby'), 'note panel')
  assert.equal(connection.setCursorDescription('two ids').ok, false)
  assert.equal(value.root.getAttribute('aria-describedby'), 'note panel')
  connection.setCursorDescription()
  assert.equal(described(), 0)
  assert.equal(value.root.getAttribute('aria-describedby'), 'note')
  connection.setCursorDescription('tip')
  connection.disconnect()
  assert.equal(value.root.getAttribute('aria-describedby'), 'note')
  assert.throws(() => createDOMChart({ root: value.root, canvas: value.canvas, controller: value.controller, renderer: value.renderer,
    cursorDescription: '' }))
  assert.equal(value.root.getAttribute('aria-describedby'), 'note')
})

test('fixed Chart guides keep their nodes and attributes across mark updates', () => {
  const value = fixture()
  const definition = (y, label, maximum) => ({
    coordinate: { kind: 'cartesian', axes: [
      { id: 'x', orientation: 'x', scale: 'categorical' },
      { id: 'y', orientation: 'y', scale: 'linear', label, domain: { kind: 'numeric', minimum: 0, maximum } },
    ] },
    layers: [{ id: 'sales', kind: 'bar', xAxis: 'x', yAxis: 'y', data: [{ id: 1, x: 'Mon', y }] }],
  })
  const controller = createChartController({ definition: definition(2, 'Sales', 10) })
  const connection = createDOMChart({ root: value.root, canvas: value.canvas, controller, renderer: value.renderer })
  const svg = value.root.querySelector('svg')
  const grid = svg.querySelector('[data-chart-overlay="grid"]')
  const axes = svg.querySelector('[data-chart-overlay="axes"]')
  const legend = svg.querySelector('[data-chart-overlay="legend"]')
  const observer = new value.window.MutationObserver(() => {})
  let canvasReads = 0, rootReads = 0
  const rect = value.canvas.getBoundingClientRect
  value.canvas.getBoundingClientRect = () => { canvasReads++; return rect() }
  value.root.getBoundingClientRect = () => { rootReads++; return rect() }
  observer.observe(svg, { childList: true, subtree: true, attributes: true, characterData: true })
  try {
    const before = value.renders.at(-1)
    assert.equal(controller.replaceDefinition(definition(5, 'Sales', 10)).ok, true)
    connection.flush()
    assert.deepEqual([canvasReads, rootReads], [1, 1])
    assert.notDeepEqual(value.renders.at(-1).batches[0].rectangles, before.batches[0].rectangles)
    assert.deepEqual(observer.takeRecords(), [])

    controller.dispatch({ type: 'set-active', id: 1 })
    connection.flush()
    const active = svg.querySelector('[data-chart-overlay="interaction-active"]')
    observer.takeRecords()
    assert.equal(controller.replaceDefinition(definition(7, 'Sales', 10)).ok, true)
    connection.flush()
    const moved = svg.querySelector('[data-chart-overlay="interaction-active"]')
    assert.notEqual(moved.getAttribute('height'), active.getAttribute('height'))
    assert.ok(observer.takeRecords().every(({ target }) => target.getAttribute('data-chart-overlay') === 'interaction'))

    const firstGridLine = grid.firstChild
    assert.equal(controller.replaceDefinition(definition(7, 'Units', 10)).ok, true)
    connection.flush()
    assert.equal(grid.firstChild, firstGridLine)
    assert.equal(axes.querySelector('[data-chart-overlay="axis-label"]').textContent, 'Units')
    assert.ok(observer.takeRecords().some(({ target }) => target === axes))
    assert.equal(controller.replaceDefinition(definition(7, 'Units', 20)).ok, true)
    connection.flush()
    assert.equal(grid.firstChild, firstGridLine, 'the new tick labels retain the same grid positions')
    assert.ok([...axes.querySelectorAll('[data-chart-overlay="axis-value"]')].some((node) => node.textContent === '20'))
    assert.equal(svg.querySelector('[data-chart-overlay="grid"]'), grid)
    assert.equal(svg.querySelector('[data-chart-overlay="axes"]'), axes)
    assert.equal(svg.querySelector('[data-chart-overlay="legend"]'), legend)
  } finally {
    observer.disconnect()
    connection.disconnect()
    controller.dispose(); value.controller.dispose(); value.window.happyDOM.abort()
  }
})

test('datum indicators reuse the visible identity index on pointer-only frames', () => {
  const length = 2_000
  const data = Array.from({ length }, (_, id) => ({ id, x: id, y: id }))
  const value = fixture('point', data)
  const projection = value.controller.project({ viewport: { width: 100, height: 100, devicePixelRatio: 1 } }).value
  let identityReads = 0
  const identities = new Proxy(projection.identities, {
    get(target, key, receiver) {
      if (typeof key === 'string' && /^\d+$/u.test(key)) identityReads++
      return Reflect.get(target, key, receiver)
    },
  })
  value.controller.project = () => ({ ok: true, value: { ...projection, identities } })
  const connection = createDOMChart({ root: value.root, canvas: value.canvas, controller: value.controller,
    renderer: value.renderer, accessibilityLimit: 0 })
  try {
    assert.equal(identityReads, 0)
    value.controller.dispatch({ type: 'set-active', id: length - 1 })
    connection.flush()
    assert.equal(identityReads, length)
    assert.equal(value.root.querySelector('[data-chart-overlay="interaction-active"]').getAttribute('cx'), '100')
    value.controller.dispatch({ type: 'set-active', id: length - 2 })
    connection.flush()
    assert.equal(identityReads, length)
  } finally {
    connection.disconnect(); value.controller.dispose(); value.window.happyDOM.abort()
  }
})

test('Chart paints right-axis ticks and the unit at the right plot edge', () => {
  const value = fixture()
  const controller = createChartController({ definition: {
    coordinate: { kind: 'cartesian', axes: [
      { id: 'x', orientation: 'x', scale: 'linear' },
      { id: 'y', orientation: 'y', scale: 'linear', side: 'right', label: 'Rate', unit: 'percent' },
    ] },
    layers: [{ id: 'series', kind: 'scatter', data: [{ id: 1, x: 0, y: 0 }, { id: 2, x: 1, y: 1 }], xAxis: 'x', yAxis: 'y' }],
  } })
  value.canvas.getBoundingClientRect = () => ({ width: 300, height: 240, left: 0, top: 0 })
  const connection = createDOMChart({ root: value.root, canvas: value.canvas, controller, renderer: value.renderer })
  try {
    const lines = value.root.querySelectorAll('[data-chart-overlay="axis-baseline"]')
    assert.equal(lines[1].getAttribute('x1'), '252')
    assert.equal(lines[1].getAttribute('x2'), '252')
    const label = value.root.querySelector('[data-chart-overlay="axis-label"]')
    assert.equal(label.textContent, 'Rate (percent)')
    assert.match(label.getAttribute('transform'), /^rotate\(90 288 /u)
    assert.ok([...value.root.querySelectorAll('[data-chart-overlay="axis-value"]')].some((node) =>
      node.getAttribute('x') === '260' && node.getAttribute('text-anchor') === 'start'))
  } finally {
    connection.disconnect(); controller.dispose(); value.controller.dispose(); value.window.happyDOM.abort()
  }
})

test('DOM Chart completes required command effects before callback errors escape', () => {
  const value = fixture()
  const callbackErrors = {
    'render-requested': new Error('render callback failed'),
    'focus-datum': new Error('focus callback failed'),
    'announce-datum': new Error('announce callback failed'),
  }
  const observed = []
  let connection
  connection = createDOMChart({
    root: value.root,
    canvas: value.canvas,
    controller: value.controller,
    renderer: value.renderer,
    onCommand: (command) => {
      const list = value.root.querySelector('[role="listbox"]')
      const status = value.root.querySelector('[role="status"]')
      if (command.type === 'render-requested') {
        observed.push({ type: command.type, frames: connection.getLifecycleDiagnostics().frames })
      } else if (command.type === 'focus-datum') {
        observed.push({
          type: command.type,
          activeDescendant: list.getAttribute('aria-activedescendant'),
          focused: value.window.document.activeElement?.id,
        })
      } else if (command.type === 'announce-datum') {
        observed.push({ type: command.type, announcement: status.textContent })
      }
      const error = callbackErrors[command.type]
      if (error !== undefined) throw error
    },
  })

  assert.throws(
    () => value.controller.dispatch({ type: 'set-cursor', id: '1' }),
    (error) => error === callbackErrors['focus-datum'],
  )
  const activeID = value.root.querySelector('[role="listbox"]').getAttribute('aria-activedescendant')
  assert.deepEqual(observed, [
    { type: 'focus-datum', activeDescendant: activeID, focused: activeID },
    { type: 'announce-datum', announcement: 'Data point 2: 1' },
    { type: 'render-requested', frames: 1 },
  ])
  assert.equal(value.controller.getSnapshot().state.cursor, '1')
  connection.disconnect()
})

test('DOM Chart click completes selection and cursor before the first callback error escapes', () => {
  const value = fixture()
  const firstError = new Error('selection publication failed')
  const secondError = new Error('cursor publication failed')
  let clickListener
  let renderRequests = 0
  const addEventListener = value.canvas.addEventListener.bind(value.canvas)
  value.canvas.addEventListener = (type, listener, options) => {
    if (type === 'click') clickListener = listener
    addEventListener(type, listener, options)
  }
  const connection = createDOMChart({
    root: value.root,
    canvas: value.canvas,
    controller: value.controller,
    renderer: value.renderer,
    onCommand: (command) => {
      if (command.type === 'render-requested') {
        renderRequests += 1
        if (renderRequests === 1) throw firstError
      }
      if (command.type === 'focus-datum') throw secondError
    },
  })
  const point = connection.getProjection().batches.find((batch) => batch.type === 'point')
  const click = new value.window.MouseEvent('click', { clientX: point.positions[0], clientY: point.positions[1] })

  assert.equal(typeof clickListener, 'function')
  assert.throws(() => clickListener(click), (error) => error === firstError)
  assert.deepEqual(value.controller.getSnapshot().state.selection, { type: 'points', ids: [1] })
  assert.equal(value.controller.getSnapshot().state.cursor, 1)
  assert.equal(renderRequests, 2)
  connection.disconnect()
})

test('DOM Chart restores frame publication after a projection callback error', () => {
  const value = fixture()
  const callbackError = new Error('projection callback failed')
  let projectionCalls = 0
  const connection = createDOMChart({
    root: value.root,
    canvas: value.canvas,
    controller: value.controller,
    renderer: value.renderer,
    onProjectionChange: () => {
      projectionCalls += 1
      if (projectionCalls > 1) throw callbackError
    },
  })
  assert.equal(projectionCalls, 1)

  value.controller.replaceModel({ layers: [{
    id: 'points', profile: 'point', data: [
      { id: 1, x: 0, y: 0 },
      { id: '1', x: 1, y: 1 },
      { id: 2, x: 2, y: 2 },
    ],
  }] })
  assert.equal(connection.getLifecycleDiagnostics().frames, 1)
  assert.throws(() => connection.flush(), (error) => error === callbackError)
  assert.equal(value.root.querySelectorAll('[role="option"]').length, 3)
  assert.equal(connection.getLifecycleDiagnostics().frames, 0)

  value.controller.replaceModel({ layers: [{
    id: 'points', profile: 'point', data: [
      { id: 1, x: 0, y: 0 },
      { id: '1', x: 1, y: 1 },
      { id: 2, x: 2, y: 2 },
      { id: 3, x: 3, y: 3 },
    ],
  }] })
  assert.equal(connection.getLifecycleDiagnostics().frames, 1)
  connection.disconnect()
})

test('DOM Chart preserves the last successful projection and reports later projection failures', () => {
  const value = fixture()
  const projectionError = Object.freeze({
    class: 'resource-rejection',
    code: 'chart-projection-ceiling-exceeded',
    message: 'projection rejected for test',
  })
  let rejectProjection = false
  const source = value.controller
  const controller = new Proxy(source, {
    get(target, property) {
      if (property === 'project') return (input) => rejectProjection
        ? { ok: false, error: projectionError }
        : target.project(input)
      const member = Reflect.get(target, property, target)
      return typeof member === 'function' ? member.bind(target) : member
    },
  })
  const errors = []
  const connection = createDOMChart({
    root: value.root,
    canvas: value.canvas,
    controller,
    renderer: value.renderer,
    onProjectionError: (error) => errors.push(error),
  })
  const previous = connection.getProjection()
  const rendered = value.renders.length

  rejectProjection = true
  source.replaceModel({ layers: [{ id: 'points', profile: 'point', data: [
    { id: 1, x: 0, y: 0 }, { id: '1', x: 1, y: 1 }, { id: 2, x: 2, y: 2 },
  ] }] })
  assert.equal(connection.getLifecycleDiagnostics().frames, 1)
  connection.refresh()

  assert.equal(connection.getLifecycleDiagnostics().frames, 0)
  assert.equal(connection.getProjection(), previous)
  assert.equal(value.renders.length, rendered)
  assert.deepEqual(errors, [projectionError])
  connection.disconnect()
})

test('later DOM Chart projection failures throw when no error callback handles them', () => {
  const value = fixture()
  const source = value.controller
  let rejectProjection = false
  const controller = new Proxy(source, {
    get(target, property) {
      if (property === 'project') return (input) => rejectProjection
        ? { ok: false, error: { class: 'resource-rejection', code: 'chart-projection-ceiling-exceeded', message: 'projection rejected for test' } }
        : target.project(input)
      const member = Reflect.get(target, property, target)
      return typeof member === 'function' ? member.bind(target) : member
    },
  })
  const connection = createDOMChart({
    root: value.root, canvas: value.canvas, controller, renderer: value.renderer,
  })
  const previous = connection.getProjection()
  rejectProjection = true
  assert.throws(
    () => connection.refresh(),
    (error) => error?.code === 'chart-projection-ceiling-exceeded',
  )
  assert.equal(connection.getProjection(), previous)
  connection.disconnect()
})

test('fallible DOM Chart construction is total for malformed host and renderer shapes', () => {
  assert.doesNotThrow(() => {
    const malformed = tryCreateDOMChart({ root: {}, canvas: {}, controller: {} })
    assert.equal(malformed.ok, false)
    assert.equal(malformed.error.code, 'invalid-option')
  })

  const value = fixture()
  const invalidRenderer = tryCreateDOMChart({
    root: value.root,
    canvas: value.canvas,
    controller: value.controller,
    renderer: { capabilities: {} },
  })
  assert.equal(invalidRenderer.ok, false)
  assert.equal(invalidRenderer.error.code, 'invalid-option')
})

test('failed DOM Chart construction rolls back every acquired host resource', () => {
  const value = fixture()
  let listeners = 0
  for (const target of [value.root, value.canvas]) {
    const add = target.addEventListener.bind(target)
    const remove = target.removeEventListener.bind(target)
    target.addEventListener = (...args) => { listeners += 1; return add(...args) }
    target.removeEventListener = (...args) => { listeners -= 1; return remove(...args) }
  }
  const observed = new Set()
  value.window.ResizeObserver = class {
    observe(target) { observed.add(target) }
    disconnect() { observed.clear() }
  }
  let subscriptions = 0
  const controller = new Proxy(value.controller, {
    get(target, property) {
      if (property === 'subscribeCommands') return (listener) => {
        subscriptions += 1
        const unsubscribe = target.subscribeCommands(listener)
        return () => { subscriptions -= 1; unsubscribe() }
      }
      const member = Reflect.get(target, property, target)
      return typeof member === 'function' ? member.bind(target) : member
    },
  })
  const renderer = {
    ...value.renderer,
    render() { throw new Error('initial render failed') },
  }

  const result = tryCreateDOMChart({ root: value.root, canvas: value.canvas, controller, renderer, overlay: { axes: 'renderer' } })
  assert.equal(result.ok, false)
  assert.equal(result.error.code, 'invalid-option')
  assert.equal(listeners, 0)
  assert.equal(observed.size, 0)
  assert.equal(subscriptions, 0)
  assert.equal(value.root.hasAttribute('role'), false)
  assert.equal(value.canvas.hasAttribute('aria-hidden'), false)
  assert.equal(value.root.querySelector('[role="listbox"]'), null)
  assert.equal(value.root.querySelector('svg'), null)
  assert.equal(value.disconnected(), 0, 'borrowed renderer remains caller-owned')
})

test('a DOM Chart without a box waits for one, and keeps its drawing when it loses it', () => {
  const value = fixture()
  let resize
  value.window.ResizeObserver = class {
    constructor(callback) { resize = callback }
    observe() {}
    disconnect() {}
  }
  const frames = []
  value.window.requestAnimationFrame = (callback) => frames.push(callback)
  const settle = () => { resize([]); for (const frame of frames.splice(0)) frame(0) }
  let size = 0
  value.canvas.getBoundingClientRect = value.root.getBoundingClientRect = () => new value.window.DOMRect(0, 0, size, size)
  value.controller.replaceDefinition({
    coordinate: { kind: 'cartesian', axes: [
      { id: 'x', orientation: 'x', scale: 'linear', field: 'x' }, { id: 'y', orientation: 'y', scale: 'linear', field: 'y' },
    ] },
    layers: [{ id: 'points', kind: 'scatter', xAxis: 'x', yAxis: 'y', data: [{ id: 1, x: 0, y: 0 }, { id: 2, x: 1, y: 1 }] }],
  })
  const changes = []
  const connection = createDOMChart({
    root: value.root, canvas: value.canvas, controller: value.controller, renderer: value.renderer,
    onProjectionChange: ({ viewport }) => changes.push(viewport.width), onProjectionError: ({ message }) => changes.push(message),
  })
  assert.deepEqual([connection.getProjection(), value.renders.length], [null, 0])
  assert.equal(value.root.querySelectorAll('[role="option"]').length, 2, 'its data can be read already')
  settle()
  size = 200
  settle()
  assert.deepEqual([changes, value.renders.length], [[200], 1])
  size = 0
  settle()
  connection.refresh()
  assert.deepEqual([changes, connection.getProjection().viewport.width], [[200], 200])
  size = 300
  settle()
  assert.deepEqual(changes, [200, 300])
  connection.disconnect()
})

test('a DOM Chart that a transform scales keeps the size of its layout and finds the datum under the pointer', () => {
  const value = fixture('point', [{ id: 'a', x: 0, y: 0 }, { id: 'b', x: 1, y: 0 }, { id: 'c', x: 2, y: 0 }])
  for (const [element, left] of [[value.root, 20], [value.canvas, 24]]) {
    Object.defineProperties(element, { offsetWidth: { value: element === value.root ? 210 : 200 }, offsetHeight: { value: 100 } })
    element.getBoundingClientRect = () => new value.window.DOMRect(left, 10, element.offsetWidth * 2, 200)
  }
  const connection = createDOMChart({ root: value.root, canvas: value.canvas, controller: value.controller, renderer: value.renderer })
  assert.deepEqual([connection.getViewport().width, connection.getViewport().height], [200, 100])
  const { style } = value.root.querySelector('svg')
  assert.deepEqual([style.left, style.top, style.width, style.height], ['2px', '0px', '200px', '100px'])
  const { positions } = connection.getProjection().batches.find((batch) => batch.type === 'point')
  value.canvas.dispatchEvent(new value.window.MouseEvent('click', { clientX: 24 + positions[4] * 2, clientY: 10 + positions[5] * 2 }))
  assert.equal(value.controller.getSnapshot().state.cursor, 'c')
  connection.disconnect()
})

test('a DOM Chart tells the last pixel of an animation that scales from a size with a fraction', () => {
  const value = fixture(), { canvas, window } = value
  let resize
  window.ResizeObserver = class {
    constructor(callback) { resize = callback }
    observe() {}
    disconnect() {}
  }
  Object.defineProperties(canvas, { offsetWidth: { value: 320 }, offsetHeight: { value: 160 } })
  const connection = createDOMChart({ root: value.root, canvas, controller: value.controller, renderer: value.renderer })
  const viewport = (told, shown) => {
    canvas.getBoundingClientRect = () => new window.DOMRect(0, 0, ...shown)
    if (told !== null) resize([{ target: canvas, contentRect: new window.DOMRect(0, 0, ...told) }])
    connection.refresh()
    const { width, height } = connection.getViewport()
    return [width, height]
  }
  assert.deepEqual(viewport([320, 160], [319.4, 159.7]), [320, 160])
  assert.deepEqual(viewport(null, [320, 160]), [320, 160])
  assert.deepEqual(viewport([320.4, 159.75], [320.4, 159.75]), [320.4, 159.75])
  // What the observer told is from before the canvas had this size.
  assert.deepEqual(viewport([200, 100], [320.4, 159.75]), [320.4, 159.75])
  connection.disconnect()
})

test('initial DOM Chart projection failure stays typed and rolls back acquired host resources', () => {
  const value = fixture()
  let listeners = 0
  for (const target of [value.root, value.canvas]) {
    const add = target.addEventListener.bind(target)
    const remove = target.removeEventListener.bind(target)
    target.addEventListener = (...args) => { listeners += 1; return add(...args) }
    target.removeEventListener = (...args) => { listeners -= 1; return remove(...args) }
  }
  const observed = new Set()
  value.window.ResizeObserver = class {
    observe(target) { observed.add(target) }
    disconnect() { observed.clear() }
  }
  let subscriptions = 0
  const projectionError = Object.freeze({
    class: 'resource-rejection',
    code: 'chart-projection-ceiling-exceeded',
    message: 'initial projection rejected for test',
  })
  const controller = new Proxy(value.controller, {
    get(target, property) {
      if (property === 'project') return () => ({ ok: false, error: projectionError })
      if (property === 'subscribeCommands') return (listener) => {
        subscriptions += 1
        const unsubscribe = target.subscribeCommands(listener)
        return () => { subscriptions -= 1; unsubscribe() }
      }
      const member = Reflect.get(target, property, target)
      return typeof member === 'function' ? member.bind(target) : member
    },
  })

  const result = tryCreateDOMChart({
    root: value.root, canvas: value.canvas, controller, renderer: value.renderer,
  })
  assert.equal(result.ok, false)
  assert.deepEqual(result.error, projectionError)
  assert.equal(listeners, 0)
  assert.equal(observed.size, 0)
  assert.equal(subscriptions, 0)
  assert.equal(value.root.hasAttribute('role'), false)
  assert.equal(value.canvas.hasAttribute('aria-hidden'), false)
  assert.equal(value.root.querySelector('[role="listbox"]'), null)
  assert.equal(value.root.querySelector('svg'), null)
  assert.equal(value.disconnected(), 0, 'borrowed renderer remains caller-owned')
})

test('DOM Chart rollback removes a listener when host registration throws after applying it', () => {
  const value = fixture()
  const add = value.canvas.addEventListener.bind(value.canvas)
  const remove = value.canvas.removeEventListener.bind(value.canvas)
  let listeners = 0
  value.canvas.addEventListener = (...args) => {
    listeners += 1
    add(...args)
    if (args[0] === 'pointerleave') throw new Error('host registration failed')
  }
  value.canvas.removeEventListener = (...args) => {
    listeners -= 1
    remove(...args)
  }

  const result = tryCreateDOMChart({
    root: value.root, canvas: value.canvas, controller: value.controller, renderer: value.renderer,
  })
  assert.equal(result.ok, false)
  assert.equal(listeners, 0)
  assert.equal(value.root.querySelector('[role="listbox"]'), null)
  assert.equal(value.root.querySelector('svg'), null)
})

test('pointer and click use bounded nearest regions while ordinary wheel remains native', () => {
  const value = fixture()
  const commands = []
  const connection = createDOMChart({
    root: value.root,
    canvas: value.canvas,
    controller: value.controller,
    renderer: value.renderer,
    onCommand: (command) => commands.push(command.type),
  })
  value.canvas.dispatchEvent(new value.window.PointerEvent('pointermove', { clientX: 24, clientY: 100 }))
  connection.flush()
  assert.equal(value.controller.getSnapshot().state.activeDatum, 1)
  assert.equal(value.root.querySelectorAll('[role="option"]')[0].hasAttribute('data-active'), true)

  value.canvas.dispatchEvent(new value.window.MouseEvent('click', { clientX: 76, clientY: 0 }))
  connection.flush()
  assert.deepEqual(value.controller.getSnapshot().state.selection, { type: 'points', ids: ['1'] })
  assert.equal(value.controller.getSnapshot().state.cursor, '1')
  assert.equal(value.root.querySelectorAll('[role="option"]')[1].getAttribute('aria-selected'), 'true')
  assert.equal(value.root.querySelector('[role="listbox"]').hasAttribute('aria-activedescendant'), true)

  value.root.dispatchEvent(new value.window.KeyboardEvent('keydown', { key: 'Home', cancelable: true }))
  assert.equal(value.controller.getSnapshot().state.cursor, 1)
  const beforeWheel = value.controller.getSnapshot()
  const wheel = new value.window.WheelEvent('wheel', { deltaX: 5, deltaY: 10, cancelable: true })
  value.canvas.dispatchEvent(wheel)
  assert.equal(wheel.defaultPrevented, false)
  assert.equal(value.controller.getSnapshot(), beforeWheel)
  assert.equal(commands.includes('render-requested'), true)
  connection.disconnect(); connection.disconnect()
})

test('DOM Chart hit testing synchronizes resized canvas geometry only on viewport mismatch', () => {
  const value = fixture('point', [{ id: 'a', x: 0, y: 0 }, { id: 'b', x: 1, y: 1 }])
  let width = 100
  const rect = () => ({ x: 0, y: 0, left: 0, top: 0, right: width, bottom: 100, width, height: 100, toJSON() {} })
  value.root.getBoundingClientRect = rect
  value.canvas.getBoundingClientRect = rect
  let resize
  value.window.ResizeObserver = class {
    constructor(callback) { resize = callback }
    observe() {}
    disconnect() {}
  }
  let projectCalls = 0
  const controller = new Proxy(value.controller, {
    get(target, property) {
      const result = Reflect.get(target, property, target)
      if (property === 'project') return (...args) => { projectCalls += 1; return Reflect.apply(result, target, args) }
      return typeof result === 'function' ? result.bind(target) : result
    },
  })
  const connection = createDOMChart({ root: value.root, canvas: value.canvas, controller, renderer: value.renderer })
  const pointAt = (projection, index) => {
    const points = projection.batches.find((batch) => batch.type === 'point').positions
    return { x: points[index * 2], y: points[index * 2 + 1] }
  }

  const stable = pointAt(connection.getProjection(), 1)
  value.canvas.dispatchEvent(new value.window.PointerEvent('pointermove', { clientX: stable.x, clientY: stable.y }))
  connection.flush()
  assert.equal(value.controller.getSnapshot().state.activeDatum, 'b')
  assert.equal(projectCalls, 2, 'stable pointer frame keeps the existing single projection refresh')

  width = 200
  resize([])
  const grown = pointAt(value.controller.project({ viewport: { width: 200, height: 100, devicePixelRatio: 1 } }).value, 1)
  value.canvas.dispatchEvent(new value.window.PointerEvent('pointermove', { clientX: grown.x, clientY: grown.y }))
  assert.equal(connection.getLifecycleDiagnostics().frames, 1, 'resize and pointer share one queued frame')
  connection.flush()
  assert.equal(value.controller.getSnapshot().state.activeDatum, 'b')
  assert.equal(connection.getProjection().viewport.width, 200)
  assert.equal(projectCalls, 3, 'resizing and pointer hit testing share one projection')

  width = 300
  const clicked = pointAt(value.controller.project({ viewport: { width: 300, height: 100, devicePixelRatio: 1 } }).value, 1)
  const beforeClick = projectCalls
  value.canvas.dispatchEvent(new value.window.MouseEvent('click', { clientX: clicked.x, clientY: clicked.y }))
  assert.deepEqual(value.controller.getSnapshot().state.selection, { type: 'points', ids: ['b'] })
  assert.equal(value.controller.getSnapshot().state.cursor, 'b')
  assert.equal(projectCalls, beforeClick + 1, 'click synchronizes stale geometry before querying')
  connection.flush()
  assert.equal(projectCalls, beforeClick + 2, 'click publication retains the existing queued render refresh')
  connection.disconnect()
})

test('DOM Chart shrink coherence cannot resolve a neighboring datum from the stale projection', () => {
  const value = fixture('point', [
    { id: 'a', x: 0, y: 0 }, { id: 'b', x: 1, y: 0 }, { id: 'c', x: 2, y: 0 },
  ])
  let width = 200
  const rect = () => ({ x: 0, y: 0, left: 0, top: 0, right: width, bottom: 100, width, height: 100, toJSON() {} })
  value.root.getBoundingClientRect = rect
  value.canvas.getBoundingClientRect = rect
  const connection = createDOMChart({ root: value.root, canvas: value.canvas, controller: value.controller, renderer: value.renderer })
  const stale = connection.getProjection().batches.find((batch) => batch.type === 'point').positions
  const currentProjection = value.controller.project({ viewport: { width: 100, height: 100, devicePixelRatio: 1 } }).value
  const current = currentProjection.batches.find((batch) => batch.type === 'point').positions
  assert.deepEqual([stale[2], stale[3]], [current[4], current[5]], 'stale middle datum occupies the resized final-datum coordinate')

  width = 100
  value.canvas.dispatchEvent(new value.window.PointerEvent('pointermove', { clientX: current[4], clientY: current[5] }))
  connection.flush()
  assert.equal(value.controller.getSnapshot().state.activeDatum, 'c')
  connection.disconnect()
})

test('DOM Chart never queries a retained stale projection after a handled resize projection failure', () => {
  const value = fixture('point', [
    { id: 'a', x: 0, y: 0 }, { id: 'b', x: 1, y: 0 }, { id: 'c', x: 2, y: 0 },
  ])
  let width = 200
  const rect = () => ({ x: 0, y: 0, left: 0, top: 0, right: width, bottom: 100, width, height: 100, toJSON() {} })
  value.root.getBoundingClientRect = rect
  value.canvas.getBoundingClientRect = rect
  const currentProjection = value.controller.project({ viewport: { width: 100, height: 100, devicePixelRatio: 1 } }).value
  const current = currentProjection.batches.find((batch) => batch.type === 'point').positions
  let failProjection = false
  const controller = new Proxy(value.controller, {
    get(target, property) {
      const result = Reflect.get(target, property, target)
      if (property === 'project') return (...args) => failProjection
        ? { ok: false, error: { class: 'transition-rejection', code: 'forced-projection-failure', message: 'forced projection failure' } }
        : Reflect.apply(result, target, args)
      return typeof result === 'function' ? result.bind(target) : result
    },
  })
  const errors = []
  const connection = createDOMChart({
    root: value.root, canvas: value.canvas, controller, renderer: value.renderer,
    onProjectionError: (error) => errors.push(error),
  })

  width = 100
  failProjection = true
  value.canvas.dispatchEvent(new value.window.MouseEvent('click', { clientX: current[4], clientY: current[5] }))
  assert.equal(errors.length, 1)
  assert.equal(connection.getViewport().width, 100)
  assert.equal(connection.getProjection().viewport.width, 200, 'last successful projection remains retained')
  assert.deepEqual(value.controller.getSnapshot().state.selection, { type: 'points', ids: [] })
  assert.equal(value.controller.getSnapshot().state.cursor, null)

  failProjection = false
  value.canvas.dispatchEvent(new value.window.MouseEvent('click', { clientX: current[4], clientY: current[5] }))
  assert.deepEqual(value.controller.getSnapshot().state.selection, { type: 'points', ids: ['c'] })
  assert.equal(value.controller.getSnapshot().state.cursor, 'c')
  connection.disconnect()
})

test('line pointer and click interaction use nearest X regions across the plot height', () => {
  const value = fixture('ordered-series')
  const connection = createDOMChart({
    root: value.root,
    canvas: value.canvas,
    controller: value.controller,
    renderer: value.renderer,
  })
  value.canvas.dispatchEvent(new value.window.PointerEvent('pointermove', { clientX: 25, clientY: 0 }))
  connection.flush()
  assert.equal(value.controller.getSnapshot().state.activeDatum, 1)

  value.canvas.dispatchEvent(new value.window.MouseEvent('click', { clientX: 75, clientY: 100 }))
  connection.flush()
  assert.deepEqual(value.controller.getSnapshot().state.selection, { type: 'points', ids: ['1'] })
  connection.disconnect()
})

test('connection-owned overlay renders bounded axes, grid, values, labels, units, and legend', () => {
  const value = fixture()
  value.controller.dispatch({ type: 'set-active', id: 1 })
  value.controller.dispatch({ type: 'set-cursor', id: '1' })
  value.controller.dispatch({ type: 'set-selection', selection: { type: 'points', ids: ['1'] } })
  const january = Date.UTC(2026, 0, 1)
  const february = Date.UTC(2026, 1, 1)
  const xScale = { normalize: (datum) => 40 + ((datum - january) / (february - january)) * 50 }
  const yScale = { normalize: (datum) => 70 - (datum - 48) * 60 }
  const semanticProjection = {
    generation: 0,
    profile: 'point',
    coordinate: 'cartesian',
    viewport: { width: 100, height: 100, devicePixelRatio: 1 },
    identities: [1, '1'],
    diagnostics: { sourceDatums: 2, representedDatums: 2, emittedPrimitives: 2 },
    batches: [{ type: 'point', layerIndex: 0, positions: new Float32Array([40, 70, 44, 65]), identityIndices: new Uint32Array([0, 1]), colors: new Uint8Array([255, 0, 0, 255, 255, 0, 0, 255]) }],
    dataBatches: [],
    layerRevisions: [{ layerID: 'revenue', identity: 0, order: 0, value: 0, geometry: 0, aggregate: 0, style: 0, level: 0 }],
    layout: {
      viewport: { width: 100, height: 100, devicePixelRatio: 1 },
      insets: { top: 10, right: 10, bottom: 30, left: 40 },
      plot: { x: 40, y: 10, width: 50, height: 60 },
      axes: [
        { axis: { id: 'month', orientation: 'x', scale: 'temporal', domain: { kind: 'temporal', minimum: january, maximum: february }, ticks: 2, label: 'Month' }, descriptor: { axisID: 'month', orientation: 'x', kind: 'temporal', domain: { kind: 'temporal', minimum: january, maximum: february }, geometryDomain: { minimum: january, maximum: february }, range: { start: 40, end: 90 } }, scale: xScale, geometryScale: xScale, ticks: [{ value: january, position: 40 }, { value: february, position: 90 }] },
        { axis: { id: 'revenue', orientation: 'y', scale: 'linear', domain: { kind: 'linear', minimum: 48, maximum: 49 }, ticks: 4, label: 'Revenue', unit: 'USD' }, descriptor: { axisID: 'revenue', orientation: 'y', kind: 'linear', domain: { kind: 'linear', minimum: 48, maximum: 49 }, geometryDomain: { minimum: 48, maximum: 49 }, range: { start: 70, end: 10 } }, scale: yScale, geometryScale: yScale, ticks: [{ value: 48, position: 70 }, { value: 48 + 1 / 3, position: 50 }, { value: 48 + 2 / 3, position: 30 }, { value: 49, position: 10 }] },
      ],
    },
  }
  const controller = new Proxy(value.controller, {
    get(target, property) {
      if (property === 'project') return () => ({ ok: true, value: semanticProjection })
      const result = Reflect.get(target, property, target)
      return typeof result === 'function' ? result.bind(target) : result
    },
  })
  const connection = createDOMChart({ root: value.root, canvas: value.canvas, controller, renderer: value.renderer })
  assert.equal(value.root.querySelectorAll('[data-chart-overlay="grid-line"]').length, 6)
  assert.deepEqual([...value.root.querySelectorAll('[data-chart-overlay="axis-value"]')].map((node) => node.textContent), ['2026-01-01', '2026-02-01', '48', '48.33', '48.67', '49'])
  assert.deepEqual([...value.root.querySelectorAll('[data-chart-overlay="axis-value"]')].map((node) => node.getAttribute('text-anchor')), ['start', 'end', 'end', 'end', 'end', 'end'])
  assert.deepEqual([...value.root.querySelectorAll('[data-chart-overlay="axis-label"]')].map((node) => node.textContent), ['Month', 'Revenue (USD)'])
  assert.equal(value.root.querySelector('[data-chart-overlay="legend-label"]').textContent, 'revenue')
  const active = value.root.querySelector('[data-chart-overlay="interaction-active"]')
  const selected = value.root.querySelector('[data-chart-overlay="interaction-selection"]')
  assert.equal(active?.tagName, 'circle')
  assert.equal(active?.getAttribute('r'), '3.5')
  assert.equal(active?.getAttribute('fill'), 'rgba(255, 0, 0, 1)')
  assert.equal(active?.getAttribute('stroke'), 'rgba(255, 0, 0, 1)')
  assert.equal(selected?.tagName, 'circle')
  assert.equal(selected?.getAttribute('r'), '5.5')
  assert.equal(selected?.getAttribute('fill'), 'rgba(255, 0, 0, 1)')
  assert.equal(selected?.getAttribute('stroke'), 'currentColor')
  assert.equal(selected?.getAttribute('stroke-width'), '2.5')
  assert.equal(value.root.querySelectorAll('[data-chart-overlay="interaction-cursor"]').length, 0)
  connection.disconnect()
  assert.equal(value.root.querySelector('svg'), null)
})

test('interaction overlay follows primitive geometry and projected colors', () => {
  const value = fixture()
  const green = new Uint8Array([0, 180, 90, 255])
  const semanticProjection = {
    generation: 0,
    profile: 'layered',
    coordinate: 'cartesian',
    viewport: { width: 100, height: 100, devicePixelRatio: 1 },
    identities: ['bar', 'cell', 'slice'],
    diagnostics: { sourceDatums: 3, representedDatums: 3, emittedPrimitives: 3 },
    batches: [
      { type: 'rectangle', layerIndex: 0, rectangles: new Float32Array([10, 20, 30, 40]), identityIndices: new Uint32Array([0]) },
      { type: 'cell', layerIndex: 1, cells: new Float32Array([50, 10, 20, 20, 7]), identityIndices: new Uint32Array([1]) },
      { type: 'arc', layerIndex: 2, arcs: new Float32Array([50, 50, 10, 30, 0, Math.PI / 2]), identityIndices: new Uint32Array([2]) },
    ],
    dataBatches: [
      { layerIndex: 0, colors: new Uint8Array([255, 0, 0, 255]) },
      { layerIndex: 1, colors: new Uint8Array([0, 0, 255, 255]) },
      { layerIndex: 2, colors: green },
    ],
  }
  const snapshot = value.controller.getSnapshot()
  const controller = new Proxy(value.controller, {
    get(target, property) {
      if (property === 'project') return () => ({ ok: true, value: semanticProjection })
      if (property === 'getSnapshot') return () => ({
        ...snapshot,
        state: {
          ...snapshot.state,
          activeDatum: 'bar',
          cursor: 'cell',
          selection: { type: 'points', ids: ['bar', 'cell', 'slice'] },
        },
      })
      const result = Reflect.get(target, property, target)
      return typeof result === 'function' ? result.bind(target) : result
    },
  })
  const connection = createDOMChart({ root: value.root, canvas: value.canvas, controller, renderer: value.renderer })
  const selected = [...value.root.querySelectorAll('[data-chart-overlay="interaction-selection"]')]
  assert.equal(selected.length, 3)
  assert.equal(selected[0]?.tagName, 'rect')
  assert.deepEqual(['x', 'y', 'width', 'height'].map((name) => selected[0]?.getAttribute(name)), ['10', '20', '30', '40'])
  assert.equal(selected[1]?.tagName, 'rect')
  assert.deepEqual(['x', 'y', 'width', 'height'].map((name) => selected[1]?.getAttribute(name)), ['50', '10', '20', '20'])
  assert.equal(selected[2]?.tagName, 'path')
  assert.match(selected[2]?.getAttribute('d') ?? '', /A 30 30/u)
  for (const marker of selected) {
    assert.equal(marker.getAttribute('stroke'), 'currentColor')
    assert.equal(marker.getAttribute('stroke-width'), '3')
  }
  assert.equal(value.root.querySelectorAll('[data-chart-overlay="interaction-active"]').length, 0)
  assert.equal(value.root.querySelectorAll('[data-chart-overlay="interaction-cursor"]').length, 0)
  connection.disconnect()
})

test('model generations update retained accessibility options within the declared ceiling', () => {
  const value = fixture()
  const connection = createDOMChart({
    root: value.root, canvas: value.canvas, controller: value.controller,
    renderer: value.renderer, accessibilityLimit: 1,
  })
  assert.equal(value.root.querySelectorAll('[role="option"]').length, 1)
  const retained = value.root.querySelector('[role="option"]')
  value.controller.applyPatch({ operations: [{
    type: 'insert', layerID: 'points', index: 2, data: [{ id: 2, x: 2, y: 2 }],
  }] })
  connection.flush()
  assert.equal(value.root.querySelectorAll('[role="option"]').length, 1)
  assert.equal(value.root.querySelector('[role="option"]'), retained)
  assert.equal(value.root.querySelector('[role="listbox"]').getAttribute('aria-label'), 'Chart')
  assert.equal(value.root.querySelector('[role="listbox"]').hasAttribute('aria-setsize'), false)
  assert.equal(value.root.querySelector('[role="option"]').getAttribute('aria-setsize'), '3')
  connection.disconnect()
})

test('accessibility labels refresh atomically and preserve focused options by stable ID', () => {
  const rows = [{ id: 'a', x: 0, y: 1 }, { id: 'b', x: 1, y: 1 }, { id: 'c', x: 2, y: 1 }]
  const value = fixture('point', rows)
  const label = new Map(rows.map(({ id }) => [id, id.toUpperCase()]))
  let failing = false, reads = 0
  const connection = createDOMChart({ root: value.root, canvas: value.canvas, controller: value.controller, renderer: value.renderer,
    getAccessibleDatumLabel(id) {
      reads++
      if (failing && id === 'b') throw Error('unavailable label')
      return label.get(id)
    } })
  const list = value.root.querySelector('[role="listbox"]')
  const [a, b, c] = [...list.children]
  const observer = new value.window.MutationObserver(() => {})
  observer.observe(list, { subtree: true, childList: true, attributes: true, characterData: true })
  try {
    assert.equal(reads, 3)
    assert.equal(value.controller.applyPatch({ operations: [
      { type: 'replace', layerID: 'points', index: 0, data: [{ id: 'a', x: 0, y: 9 }] },
    ] }).ok, true)
    connection.flush()
    assert.deepEqual(observer.takeRecords(), [])
    assert.deepEqual([...list.children], [a, b, c])
    label.set('a', 'New A')
    failing = true
    assert.throws(() => connection.refresh(), /unavailable label/)
    assert.equal(a.textContent, 'A')
    assert.deepEqual(observer.takeRecords(), [])
    failing = false
    connection.flush()
    assert.equal(a.textContent, 'New A')
    const changes = observer.takeRecords()
    assert.ok(changes.length > 0 && changes.every(({ target }) => target === a || target.parentNode === a))
    value.controller.dispatch({ type: 'set-cursor', id: 'b' })
    connection.flush()
    assert.equal(value.window.document.activeElement, b)
    value.controller.replaceModel({ layers: [{ id: 'points', profile: 'point', data: [rows[1], rows[0], rows[2]] }] })
    connection.flush()
    assert.deepEqual([...list.children], [b, a, c])
    assert.equal(value.window.document.activeElement, b)
    assert.equal(list.getAttribute('aria-activedescendant'), b.id)
    value.controller.replaceModel({ layers: [{ id: 'points', profile: 'point', data: [rows[0], rows[2]] }] })
    connection.flush()
    const current = list.querySelector('[aria-current="true"]')
    assert.equal(value.window.document.activeElement, current ?? value.root)
    assert.equal(list.getAttribute('aria-activedescendant'), current?.id ?? null)
    assert.deepEqual([...list.children], [a, c])
  } finally {
    observer.disconnect(); connection.disconnect(); value.controller.dispose(); value.window.happyDOM.abort()
  }
})

test('large accessibility windows retain the cursor with global positions at every boundary', () => {
  const value = fixture()
  const data = Array.from({ length: 10_001 }, (_, id) => ({ id, x: id, y: id }))
  const controller = createChartController({ model: { layers: [{ id: 'points', profile: 'point', data }] } })
  const connection = createDOMChart({
    root: value.root, canvas: value.canvas, controller,
    renderer: value.renderer, accessibilityLimit: 5,
  })
  const list = value.root.querySelector('[role="listbox"]')

  for (const [id, position] of [[0, '1'], [5_000, '5001'], [10_000, '10001']]) {
    controller.dispatch({ type: 'set-cursor', id })
    const options = [...value.root.querySelectorAll('[role="option"]')]
    const current = value.root.querySelector('[aria-current="true"]')
    assert.equal(options.length, 5)
    assert.equal(current?.getAttribute('aria-posinset'), position)
    assert.equal(current?.getAttribute('aria-setsize'), '10001')
    assert.equal(list.getAttribute('aria-activedescendant'), current?.id)
    assert.equal(value.window.document.activeElement, current)
  }

  connection.disconnect()
})

test('zero accessibility limit disables built-in datum keyboard and focus projection', () => {
  const value = fixture()
  const connection = createDOMChart({
    root: value.root, canvas: value.canvas, controller: value.controller,
    renderer: value.renderer, accessibilityLimit: 0,
  })
  const keydown = new value.window.KeyboardEvent('keydown', { key: 'ArrowRight', cancelable: true })
  value.root.dispatchEvent(keydown)
  assert.equal(value.controller.getSnapshot().state.cursor, null)
  assert.equal(keydown.defaultPrevented, false)
  assert.equal(value.root.querySelectorAll('[role="option"]').length, 0)
  assert.equal(value.root.querySelector('[role="listbox"]').hasAttribute('aria-activedescendant'), false)
  connection.disconnect()
})

function navigableFixture(controlled = false, dualAxes = false) {
  const value = fixture()
  const axisView = (axisID, orientation) => Object.freeze({
    axisID, orientation, scale: 'linear',
    base: Object.freeze({ kind: 'continuous', minimum: 0, maximum: 100 }),
    initial: Object.freeze({ kind: 'continuous', minimum: 20, maximum: 80 }),
    visible: Object.freeze({ kind: 'continuous', minimum: 20, maximum: 80 }),
    update: 'preserve', followingEnd: false, revision: 0,
  })
  const view = Object.freeze({
    revision: 0,
    axes: Object.freeze([axisView('x', 'x'), ...(dualAxes ? [axisView('y', 'y')] : [])]),
  })
  const source = createChartController({
    model: value.controller.getModel().toModel(),
    ...(controlled ? { controlled: { view } } : { initialValues: { view } }),
  })
  const scale = {
    normalize: (datum) => datum,
    invert: (pixel) => pixel,
  }
  const axisLayout = (axisID, orientation, label) => ({
    axis: { id: axisID, orientation, scale: 'linear', domain: { kind: 'linear', minimum: 20, maximum: 80 }, ticks: 2, label },
    descriptor: {
      axisID, orientation, kind: 'linear', domain: { kind: 'linear', minimum: 20, maximum: 80 },
      geometryDomain: { minimum: 20, maximum: 80 }, range: orientation === 'x' ? { start: 0, end: 100 } : { start: 100, end: 0 },
    },
    scale, geometryScale: scale, ticks: [{ value: 20, position: 0 }, { value: 80, position: 100 }],
  })
  const projection = {
    generation: 0, profile: 'point', coordinate: 'cartesian',
    viewport: { width: 100, height: 100, devicePixelRatio: 1 },
    identities: [1, '1'], batches: [], dataBatches: [],
    diagnostics: { sourceDatums: 2, representedDatums: 0, emittedPrimitives: 0 },
    layout: {
      viewport: { width: 100, height: 100 },
      insets: { top: 0, right: 0, bottom: 0, left: 0 },
      plot: { x: 0, y: 0, width: 100, height: 100 },
      axes: [axisLayout('x', 'x', 'Timeline'), ...(dualAxes ? [axisLayout('y', 'y', 'Value')] : [])],
    },
  }
  const controller = new Proxy(source, {
    get(target, property) {
      if (property === 'project') return () => ({ ok: true, value: projection })
      const result = Reflect.get(target, property, target)
      return typeof result === 'function' ? result.bind(target) : result
    },
  })
  return { ...value, controller, source, initialView: view }
}

test('navigation normalization, construction and reconfiguration share rejection and capture semantics', (t) => {
  const value = navigableFixture()
  const options = { root: value.root, canvas: value.canvas, controller: value.controller, renderer: value.renderer }
  const connection = createDOMChart(options)
  t.after(() => connection.disconnect())
  const before = connection.getLifecycleDiagnostics()
  const projection = connection.getProjection()
  for (const navigation of [null, { drag: 'pan' }, { wheel: 'invalid' }, { pinch: 'yes' }, { axes: [NaN] }]) {
    const expected = tryNormalizeDOMChartNavigation(navigation)
    assert.equal(expected.ok, false)
    assert.deepEqual(tryCreateDOMChart({ ...options, navigation }), expected)
    assert.deepEqual(connection.setNavigation(navigation), expected)
    assert.deepEqual(connection.getLifecycleDiagnostics(), before)
    assert.equal(connection.getProjection(), projection)
  }
  const axes = ['x']
  const navigation = { axes, drag: 'pan', controlAlternative: 'external' }
  const normalized = tryNormalizeDOMChartNavigation(navigation)
  assert.equal(normalized.ok, true)
  assert.equal(connection.setNavigation(navigation).ok, true)
  axes[0] = 'other'
  assert.deepEqual(normalized.value.axes, ['x'])
  assert.ok(Object.isFrozen(normalized.value.axes))
  assert.equal(value.canvas.style.touchAction, 'pan-y')
  assert.equal(connection.setNavigation().ok, true)
  assert.deepEqual(connection.getLifecycleDiagnostics(), before)
})

test('the renderer names its drag mode only while a declared drag can move an axis', () => {
  const value = navigableFixture()
  value.canvas.setPointerCapture = () => {}
  const connection = createDOMChart({ root: value.root, canvas: value.canvas, controller: value.controller, renderer: value.renderer })
  assert.equal(value.canvas.hasAttribute('data-drag'), false)
  assert.equal(connection.setNavigation({ axes: ['x'], wheel: 'zoom', keyboard: true }).ok, true)
  assert.equal(value.canvas.hasAttribute('data-drag'), false)
  assert.equal(connection.setNavigation({ axes: ['x'], drag: 'pan', controlAlternative: 'external' }).ok, true)
  assert.equal(value.canvas.getAttribute('data-drag'), 'pan')
  assert.equal(connection.setNavigation({ axes: ['absent'], drag: 'pan', controlAlternative: 'external' }).ok, true)
  assert.equal(value.canvas.hasAttribute('data-drag'), false)
  assert.equal(connection.setNavigation({ axes: ['x'], drag: 'zoom-region', controlAlternative: 'external' }).ok, true)
  assert.equal(value.canvas.getAttribute('data-drag'), 'zoom-region')
  assert.equal(connection.setNavigation({ axes: ['x'], drag: 'pan', controlAlternative: 'external' }).ok, true)
  value.canvas.dispatchEvent(new value.window.PointerEvent('pointerdown', { pointerId: 1, button: 0, clientX: 40, clientY: 50 }))
  value.canvas.dispatchEvent(new value.window.PointerEvent('pointermove', { pointerId: 1, clientX: 60, clientY: 50 }))
  assert.equal(value.canvas.getAttribute('data-drag'), 'pan')
  value.canvas.dispatchEvent(new value.window.PointerEvent('pointerup', { pointerId: 1, button: 0, clientX: 60, clientY: 50 }))
  connection.disconnect()
  assert.equal(value.canvas.hasAttribute('data-drag'), false)
})

test('direct gestures require a declared single-pointer control alternative', () => {
  const value = navigableFixture()
  const result = tryCreateDOMChart({
    root: value.root, canvas: value.canvas, controller: value.controller, renderer: value.renderer,
    navigation: { drag: 'pan', axes: ['x'] },
  })
  assert.equal(result.ok, false)
  assert.match(result.error.message, /control alternative/)
})

test('opt-in axis navigation derives touch action, conditionally cancels wheel, coalesces settlement, and reconfigures cleanly', async () => {
  const value = navigableFixture()
  const connection = createDOMChart({
    root: value.root, canvas: value.canvas, controller: value.controller, renderer: value.renderer,
    navigation: {
      axes: ['x'], drag: 'pan', wheel: 'zoom', keyboard: true,
      controlAlternative: 'external',
    },
  })
  assert.equal(value.canvas.style.touchAction, 'pan-y')
  assert.equal(connection.getLifecycleDiagnostics().listeners, 10)

  const wheel = new value.window.WheelEvent('wheel', { clientX: 50, clientY: 50, deltaY: -100, cancelable: true })
  Object.defineProperties(wheel, {
    clientX: { value: 50 },
    clientY: { value: 50 },
  })
  value.canvas.dispatchEvent(wheel)
  assert.equal(wheel.defaultPrevented, true)
  assert.equal(connection.getLifecycleDiagnostics().timers, 1)
  const afterWheel = value.controller.getSnapshot().state.view.axes[0].visible
  assert.equal(afterWheel.maximum - afterWheel.minimum < 60, true)

  const browserZoom = new value.window.WheelEvent('wheel', { clientX: 50, clientY: 50, deltaY: -100, ctrlKey: true, cancelable: true })
  Object.defineProperties(browserZoom, {
    clientX: { value: 50 },
    clientY: { value: 50 },
    ctrlKey: { value: true },
  })
  value.canvas.dispatchEvent(browserZoom)
  assert.equal(browserZoom.defaultPrevented, false)

  const beforeKeyboard = value.controller.getSnapshot().state.view
  value.root.dispatchEvent(new value.window.KeyboardEvent('keydown', { key: 'ArrowRight', shiftKey: true, cancelable: true }))
  assert.notEqual(value.controller.getSnapshot().state.view, beforeKeyboard)

  await new Promise((resolve) => value.window.setTimeout(resolve, 140))
  assert.equal(connection.getLifecycleDiagnostics().timers, 0)
  assert.match(value.root.querySelector('[role="status"]').textContent, /Timeline range/)

  assert.equal(connection.setNavigation().ok, true)
  assert.equal(connection.getLifecycleDiagnostics().listeners, 4)
  assert.equal(value.canvas.style.touchAction, '')
  connection.disconnect()
  assert.deepEqual(connection.getLifecycleDiagnostics(), { listeners: 0, observers: 0, frames: 0, timers: 0, subscriptions: 0, overlayNodes: 0 })
})

test('multi-axis navigation completes every axis before the first callback error escapes', () => {
  const value = navigableFixture(false, true)
  const firstError = new Error('first axis publication failed')
  const secondError = new Error('second axis publication failed')
  const errors = [firstError, secondError]
  let changedPhases = 0
  let keydownListener
  const addEventListener = value.root.addEventListener.bind(value.root)
  value.root.addEventListener = (type, listener, options) => {
    if (type === 'keydown') keydownListener = listener
    addEventListener(type, listener, options)
  }
  const connection = createDOMChart({
    root: value.root,
    canvas: value.canvas,
    controller: value.controller,
    renderer: value.renderer,
    navigation: { axes: ['x', 'y'], keyboard: true, controlAlternative: 'external' },
    onCommand: (command) => {
      if (command.type !== 'view-phase' || !command.changed) return
      const error = errors[changedPhases]
      changedPhases += 1
      if (error !== undefined) throw error
    },
  })
  const keydown = new value.window.KeyboardEvent('keydown', { key: '+', cancelable: true })

  assert.equal(typeof keydownListener, 'function')
  assert.throws(() => keydownListener(keydown), (error) => error === firstError)
  assert.equal(changedPhases, 2)
  const [x, y] = value.source.getSnapshot().state.view.axes
  assert.ok(x.visible.maximum - x.visible.minimum < 60)
  assert.ok(y.visible.maximum - y.visible.minimum < 60)
  connection.disconnect()
})

test('controlled view settlement is announced only after owner synchronization', () => {
  const value = navigableFixture(true)
  const connection = createDOMChart({
    root: value.root, canvas: value.canvas, controller: value.controller, renderer: value.renderer,
  })
  const status = value.root.querySelector('[role="status"]')
  const requested = value.source.dispatch({
    type: 'zoom-axis-view', axisID: 'x', factor: 2, phase: 'settled',
  }).value
  const proposal = requested.commands.find((command) => command.type === 'view-change-requested').view

  assert.equal(status.textContent, '')
  const accepted = value.source.syncControlledValues({ view: proposal })
  assert.equal(accepted.ok, true)
  assert.equal(status.textContent, 'Timeline range 35 to 65')
  connection.disconnect()
})

test('ISSUE-181: pinch retains its pair through extra pointers and capture failures', () => {
  for (const drag of ['none', 'pan']) {
    const value = navigableFixture()
    const captures = new Set()
    value.canvas.setPointerCapture = (id) => {
      if (id === 9) throw new Error('capture failed')
      captures.add(id)
    }
    value.canvas.releasePointerCapture = (id) => {
      captures.delete(id)
      if (id === 2) throw new Error('capture already lost')
    }
    const connection = createDOMChart({
      root: value.root, canvas: value.canvas, controller: value.controller, renderer: value.renderer,
      navigation: { axes: ['x'], drag, pinch: true, controlAlternative: 'external' },
    })
    const pointer = (type, id, x) => value.canvas.dispatchEvent(new value.window.PointerEvent(type, {
      pointerId: id, button: 0, clientX: x, clientY: 50,
    }))
    pointer('pointerdown', 9, 10)
    assert.equal(captures.size, 0)
    pointer('pointerdown', 1, 40)
    pointer('pointerdown', 2, 60)
    pointer('pointerdown', 3, 90)
    assert.deepEqual([...captures], [1, 2])
    const before = value.controller.getSnapshot().state.view
    pointer('pointermove', 3, 99)
    pointer('pointerup', 3, 99)
    assert.equal(value.controller.getSnapshot().state.view, before)
    assert.deepEqual([...captures], [1, 2])
    pointer('pointermove', 2, 80)
    const zoomed = value.controller.getSnapshot().state.view.axes[0].visible
    assert.equal(zoomed.maximum - zoomed.minimum, 30)
    pointer('pointerup', 2, 80)
    assert.equal(captures.size, 0)
    pointer('pointermove', 1, 0)
    assert.equal(value.controller.getSnapshot().state.view.axes[0].visible, zoomed)
    connection.disconnect()
    assert.equal(connection.getLifecycleDiagnostics().listeners, 0)
  }
})

test('pan and emulated pinch own one pointer mode, capture pointers, and release at settlement', () => {
  const value = navigableFixture()
  const captures = new Set()
  value.canvas.setPointerCapture = (id) => captures.add(id)
  value.canvas.hasPointerCapture = (id) => captures.has(id)
  value.canvas.releasePointerCapture = (id) => captures.delete(id)
  const connection = createDOMChart({
    root: value.root, canvas: value.canvas, controller: value.controller, renderer: value.renderer,
    navigation: { axes: ['x'], drag: 'pan', pinch: true, controlAlternative: 'external' },
  })
  assert.equal(value.canvas.style.touchAction, 'none')
  value.canvas.dispatchEvent(new value.window.PointerEvent('pointerdown', { pointerId: 1, button: 0, clientX: 40, clientY: 50 }))
  value.canvas.dispatchEvent(new value.window.PointerEvent('pointerdown', { pointerId: 2, button: 0, clientX: 60, clientY: 50 }))
  assert.deepEqual([...captures], [1, 2])
  const owned = connection.getLifecycleDiagnostics()
  assert.equal(connection.setNavigation({ axes: ['x'], drag: 'pan', pinch: true, controlAlternative: 'external' }).ok, true)
  assert.equal(connection.setNavigation({}).error.code, 'interaction-disabled')
  assert.deepEqual([...captures], [1, 2])
  assert.deepEqual(connection.getLifecycleDiagnostics(), owned)
  value.canvas.dispatchEvent(new value.window.PointerEvent('pointermove', { pointerId: 2, clientX: 80, clientY: 50 }))
  const zoomed = value.controller.getSnapshot().state.view.axes[0].visible
  assert.equal(zoomed.maximum - zoomed.minimum, 30)
  value.canvas.dispatchEvent(new value.window.PointerEvent('pointerup', { pointerId: 2, button: 0, clientX: 80, clientY: 50 }))
  assert.equal(captures.size, 0)
  connection.disconnect()
})

test('pointer navigation reports consumed input transitions and owns opposing view inputs', (t) => {
  const value = navigableFixture()
  const changes = []
  value.canvas.setPointerCapture = () => {}
  const connection = createDOMChart({
    root: value.root, canvas: value.canvas, controller: value.controller, renderer: value.renderer,
    navigation: { axes: ['x'], drag: 'pan', pinch: true, wheel: 'zoom', keyboard: true, controlAlternative: 'external' },
    onPointerNavigationChange: (change) => changes.push(change),
  })
  t.after(() => connection.disconnect())
  const pointer = (type, pointerId, clientX) => value.canvas.dispatchEvent(new value.window.PointerEvent(type, {
    button: 0, pointerId, clientX, clientY: 50,
  }))
  pointer('pointerdown', 1, 40)
  pointer('pointerup', 1, 40)
  assert.deepEqual(changes, [])
  pointer('pointerdown', 1, 40)
  pointer('pointermove', 1, 50)
  assert.deepEqual(connection.getPointerNavigation(), { mode: 'pan', axes: ['x'] })
  const accepted = value.controller.getSnapshot().state.view
  const wheel = new value.window.WheelEvent('wheel', { deltaY: -100, cancelable: true })
  value.canvas.dispatchEvent(wheel)
  value.root.dispatchEvent(new value.window.KeyboardEvent('keydown', { key: '+' }))
  assert.equal(wheel.defaultPrevented, false)
  assert.equal(value.controller.getSnapshot().state.view, accepted)
  pointer('pointerdown', 2, 65)
  pointer('lostpointercapture', 2, 65)
  assert.deepEqual(changes, [{ mode: 'pan', axes: ['x'] }, { mode: 'pinch', axes: ['x'] }, null])
  assert.equal(connection.getPointerNavigation(), null)
})

test('keys held with Ctrl, Alt or the command key stay with the browser', (t) => {
  const value = navigableFixture()
  const connection = createDOMChart({
    root: value.root, canvas: value.canvas, controller: value.controller, renderer: value.renderer,
    navigation: { axes: ['x'], keyboard: true, controlAlternative: 'external' },
  })
  t.after(() => connection.disconnect())
  const before = value.controller.getSnapshot().state
  for (const modifier of ['ctrlKey', 'metaKey', 'altKey']) {
    for (const key of ['+', '=', '-', '0', 'ArrowLeft', 'ArrowRight', 'Home', 'End']) {
      const event = new value.window.KeyboardEvent('keydown', { key, [modifier]: true, cancelable: true })
      value.root.dispatchEvent(event)
      assert.equal(event.defaultPrevented, false, `${modifier} ${key}`)
    }
  }
  assert.equal(value.controller.getSnapshot().state, before)
  const plain = new value.window.KeyboardEvent('keydown', { key: '+', cancelable: true })
  value.root.dispatchEvent(plain)
  assert.equal(plain.defaultPrevented, true)
})

test('region drag modes translate pixels into axis-domain zoom or selection without leaking a click', () => {
  for (const mode of ['zoom-region', 'select']) {
    const value = navigableFixture()
    const captures = new Set()
    value.canvas.setPointerCapture = (id) => captures.add(id)
    value.canvas.hasPointerCapture = (id) => captures.has(id)
    value.canvas.releasePointerCapture = (id) => captures.delete(id)
    const changes = []
    const connection = createDOMChart({
      root: value.root, canvas: value.canvas, controller: value.controller, renderer: value.renderer,
      navigation: { axes: ['x'], drag: mode, controlAlternative: 'external' },
      onPointerNavigationChange: (change) => changes.push(change),
    })
    const plot = connection.getProjection().layout.plot
    value.canvas.dispatchEvent(new value.window.PointerEvent('pointerdown', { pointerId: 1, button: 0, clientX: 30, clientY: 50 }))
    value.canvas.dispatchEvent(new value.window.PointerEvent('pointermove', { pointerId: 1, clientX: 32, clientY: 50 }))
    assert.deepEqual(changes, [])
    value.canvas.dispatchEvent(new value.window.PointerEvent('pointermove', { pointerId: 1, clientX: 70, clientY: 50 }))
    // Without a dragged Y axis the region spans the plot height.
    assert.deepEqual(connection.getPointerNavigation(), { mode, axes: ['x'], region: { x: 30, y: plot.y, width: 40, height: plot.height } })
    value.canvas.dispatchEvent(new value.window.PointerEvent('pointermove', { pointerId: 1, clientX: -500, clientY: 50 }))
    assert.deepEqual(connection.getPointerNavigation().region, { x: plot.x, y: plot.y, width: 30 - plot.x, height: plot.height })
    value.canvas.dispatchEvent(new value.window.PointerEvent('pointermove', { pointerId: 1, clientX: 70, clientY: 50 }))
    assert.equal(changes.length, 3)
    value.canvas.dispatchEvent(new value.window.PointerEvent('pointerup', { pointerId: 1, button: 0, clientX: 70, clientY: 50 }))
    assert.equal(changes.at(-1), null)
    value.canvas.dispatchEvent(new value.window.MouseEvent('click', { clientX: 70, clientY: 50, detail: 1 }))
    if (mode === 'zoom-region') assert.deepEqual(value.controller.getSnapshot().state.view.axes[0].visible, { kind: 'continuous', minimum: 30, maximum: 70 })
    else assert.deepEqual(value.controller.getSnapshot().state.selection, { type: 'axis-interval', axisID: 'x', start: 30, end: 70 })
    connection.disconnect()
  }
})

test('a region dragged past the plot commits the range that was shown', () => {
  const rows = (values) => values.map((x, index) => ({ id: index, x, y: index }))
  const cases = [
    { scale: 'linear', data: rows([0, 50, 100]), whole: { kind: 'continuous', minimum: 0, maximum: 100 } },
    { scale: 'categorical', data: rows(['a', 'b', 'c', 'd', 'e']), whole: { kind: 'categorical', start: 0, end: 5 } },
  ]
  for (const { scale, data } of cases) for (const mode of ['zoom-region', 'select']) for (const end of [0.9, 1.05, 1.6, -0.3]) {
    const value = fixture()
    value.canvas.setPointerCapture = () => {}
    const controller = createChartController({ definition: {
      coordinate: { kind: 'cartesian', axes: [{ id: 'x', orientation: 'x', scale }, { id: 'y', orientation: 'y', scale: 'linear' }] },
      layers: [{ id: 'series', kind: scale === 'linear' ? 'line' : 'bar', data, xAxis: 'x', yAxis: 'y' }],
    }, viewCapabilities: [{ axisID: 'x' }] })
    const connection = createDOMChart({ root: value.root, canvas: value.canvas, controller, renderer: value.renderer,
      navigation: { axes: ['x'], drag: mode, controlAlternative: 'external' } })
    const { plot } = connection.getProjection().layout
    const at = (share) => plot.x + plot.width * share
    const pointer = (type, share) => value.canvas.dispatchEvent(new value.window.PointerEvent(type,
      { pointerId: 1, button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: at(share), clientY: plot.y + 5 }))
    pointer('pointerdown', 0.5)
    pointer('pointermove', end)
    const { region } = connection.getPointerNavigation()
    pointer('pointerup', end)
    const { state } = controller.getSnapshot()
    const { visible } = state.view.axes[0]
    const range = mode === 'select' ? [state.selection.start, state.selection.end]
      : visible.kind === 'categorical' ? [visible.start, visible.end] : [visible.minimum, visible.maximum]
    const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-6, `${scale} ${mode} ${end}: ${range}`)
    const expected = scale === 'categorical' ? (end < 0 ? [0, 3] : [2, 5]) : end < 0 ? [0, 50] : [50, Math.min(100, end * 100)]
    near(range[0], expected[0])
    near(range[1], expected[1])
    const size = scale === 'categorical' ? 5 : 100
    near((region.x - plot.x) / plot.width * size, expected[0])
    near((region.x + region.width - plot.x) / plot.width * size, expected[1])
    connection.disconnect(); controller.dispose(); value.controller.dispose(); value.window.happyDOM.abort()
  }
})

test('the ticks of a temporal axis never read the same', () => {
  const start = Date.UTC(2026, 11, 25, 9)
  const cases = [
    [400, /^\d\d:\d\d:\d\d\.\d{3}$/u],
    [30_000, /^\d\d:\d\d:\d\d$/u],
    [600_000, /^\d\d:\d\d$/u],
    [36 * 3_600_000, /^12-2\d \d\d:\d\d$/u],
    [60 * 86_400_000, /^202\d-\d\d-\d\d$/u],
  ]
  for (const [span, pattern] of cases) {
    const value = fixture()
    const controller = createChartController({ definition: {
      coordinate: { kind: 'cartesian', axes: [
        { id: 'x', orientation: 'x', scale: 'temporal', ticks: 6 }, { id: 'y', orientation: 'y', scale: 'linear' },
      ] },
      layers: [{ id: 'series', kind: 'line', data: [{ id: 1, x: start, y: 0 }, { id: 2, x: start + span, y: 1 }], xAxis: 'x', yAxis: 'y' }],
    } })
    const connection = createDOMChart({ root: value.root, canvas: value.canvas, controller, renderer: value.renderer })
    const count = connection.getProjection().layout.axes[0].ticks.length
    const labels = [...value.root.querySelectorAll('[data-chart-overlay="axis-value"]')].slice(0, count).map((node) => node.textContent)
    assert.ok(labels.length > 1 && labels.every((label) => pattern.test(label)), labels.join(' | '))
    assert.equal(new Set(labels).size, labels.length, labels.join(' | '))
    connection.disconnect(); controller.dispose(); value.controller.dispose(); value.window.happyDOM.abort()
  }
})

test('disconnect cancels the single pending frame and stale callbacks cannot render or retain resources', () => {
  const value = fixture()
  let callback
  let cancelled = 0
  value.window.requestAnimationFrame = (next) => { callback = next; return 17 }
  value.window.cancelAnimationFrame = (id) => { if (id === 17) cancelled += 1 }
  const connection = createDOMChart({ root: value.root, canvas: value.canvas, controller: value.controller, renderer: value.renderer })
  value.controller.applyPatch({ operations: [{ type: 'insert', layerID: 'points', index: 2, data: [{ id: 2, x: 2, y: 2 }] }] })
  assert.equal(connection.getLifecycleDiagnostics().frames, 1)
  assert.equal(value.renders.length, 1)
  connection.disconnect()
  assert.equal(cancelled, 1)
  callback(0)
  assert.equal(value.renders.length, 1)
  assert.deepEqual(connection.getLifecycleDiagnostics(), { listeners: 0, observers: 0, frames: 0, timers: 0, subscriptions: 0, overlayNodes: 0 })
})
