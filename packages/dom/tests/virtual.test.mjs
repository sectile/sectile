import assert from 'node:assert/strict'
import test from 'node:test'
import { createSequence } from '@sectile/core/sequence'
import { createExtentIndex, createUniformExtentIndex } from '@sectile/virtual/extent-index'
import { createLinearLayout, linearLayoutStrategy } from '@sectile/virtual/linear-layout'
import {
  createAxisMeasurementResolver,
  createVirtualizer,
  readLayoutSize,
  virtualSurfaceStyle,
} from '../.verification-dist/virtual.js'
import { connectVirtualScrollPaint } from '../.verification-dist/virtual/scroll-host.js'

test('ISSUE-191: nested frame mutation publishes the latest coherent state and plan', () => {
  const fixture = createFixture()
  const notifications = []
  let connection
  connection = createVirtualizer({
    ...fixture.options,
    onStateChange: (state) => {
      assert.equal(connection.getPlan().generation, state.generation)
      if (state.generation === 1) connection.setState(Object.freeze({ generation: 2 }))
    },
    onPlanChange: (next) => notifications.push(next.generation),
  })
  notifications.length = 0
  const accepted = connection.setState(Object.freeze({ generation: 1 }))
  assert.equal(accepted.ok, true)
  assert.equal(accepted.value.generation, 1, 'outer call reports its accepted frame')
  assert.equal(connection.getState().generation, 2)
  assert.equal(connection.getPlan().generation, 2)
  assert.deepEqual(notifications, [2])
  connection.disconnect()
})

test('ISSUE-119: quirks document viewport belongs to body while ordinary scroll stays scalar', () => {
  const fixture = createDocumentFixture()
  fixture.document.compatMode = 'BackCompat'
  fixture.document.body = { clientWidth: 120, clientHeight: 90 }
  fixture.document.documentElement = { clientWidth: 120, clientHeight: 5000 }
  const connection = createVirtualizer(fixture.options)
  assert.equal(connection.getPlan().viewport.height, 90)
  fixture.resetEvidence()
  fixture.setPageScroll(0, 30)
  fixture.document.dispatch('scroll')
  fixture.runFrame()
  assert.equal(connection.getPlan().viewport.height, 90)
  assert.equal(fixture.surface.geometryReads, 0)
  assert.equal(fixture.scrollingElement.rangeReads, 0)
  connection.disconnect()
})

test('DOM virtualizer projects the physical scrollport through the explicit surface frame', () => {
  let observedViewport
  const fixture = createFixture({
    originY: 120,
    scrollTop: 40,
    clientWidth: 200,
    clientHeight: 100,
    tryQuery: (state, input) => {
      observedViewport = input.viewport
      return success(plan(state, input.viewport))
    },
  })
  const connection = createVirtualizer({
    ...fixture.options,
    viewportInsets: { top: 10, right: 5, bottom: 20, left: 15 },
  })

  assert.deepEqual(observedViewport, {
    x: 15,
    y: -70,
    width: 180,
    height: 70,
  })
  assert.equal(fixture.scrollport.geometryReads, 1)
  assert.equal(fixture.surface.geometryReads, 1)
  assert.deepEqual(
    fixture.geometryObserver().observed,
    [fixture.scrollport, fixture.surface],
  )
  assert.equal(fixture.scrollport.listenerOptions.get('scroll')?.passive, true)
  connection.disconnect()
})

test('ordinary scroll reuses the cached surface frame without element geometry reads', () => {
  const counters = { query: 0, plan: 0 }
  const fixture = createFixture({
    originY: 100,
    scrollTop: 100,
    tryQuery: (state, input) => {
      counters.query += 1
      return success(plan(state, input.viewport))
    },
  })
  const connection = createVirtualizer({
    ...fixture.options,
    onPlanChange: () => { counters.plan += 1 },
  })
  fixture.resetEvidence()
  counters.query = 0
  counters.plan = 0

  fixture.scrollport.scrollTop = 140
  fixture.scrollport.dispatch('scroll')
  assert.equal(fixture.pendingFrames(), 1)
  fixture.runFrame()

  assert.equal(fixture.scrollport.geometryReads, 0)
  assert.equal(fixture.surface.geometryReads, 0)
  assert.equal(fixture.scrollport.writes.length, 0)
  assert.equal(counters.query, 1)
  assert.equal(counters.plan, 1)
  assert.equal(connection.getPlan().viewport.y, 40)
  connection.disconnect()
})

test('continuous native scroll reserves the leading edge and a large jump publishes only its destination', () => {
  const count = 50_000
  const state = createLinearLayout(createSequence(Array.from({ length: count }, (_, index) => index)),
    createUniformExtentIndex(count, { kind: 'exact', value: 48 }), { crossExtent: 100 })
  const fixture = createFixture({ clientHeight: 286, scrollHeight: 2_400_000 })
  let queries = 0
  const strategy = { ...linearLayoutStrategy, tryQuery(value, input) {
    queries++
    return linearLayoutStrategy.tryQuery(value, input)
  } }
  const connection = createVirtualizer({ ...fixture.options, strategy, state, overscan: 84 })
  try {
    const step = (offset) => {
      fixture.resetEvidence()
      const previousQueries = queries
      fixture.scrollport.scrollTop = offset
      fixture.scrollport.dispatch('scroll')
      fixture.scrollport.dispatch('scroll')
      assert.equal(fixture.pendingFrames(), 1)
      fixture.runFrame()
      assert.equal(queries - previousQueries, 1)
      assert.equal(fixture.surface.geometryReads, 0)
      assert.deepEqual(fixture.scrollport.writes, [])
      return connection.getPlan()
    }
    const down = step(950)
    assert.equal(down.viewport.y, 950)
    assert.equal(down.renderBounds.y, 950 - 84)
    assert.ok(down.renderBounds.y + down.renderBounds.height >= 1900 + 286)
    step(1900)
    const up = step(950)
    assert.equal(up.renderBounds.y, 0)
    assert.equal(up.renderBounds.y + up.renderBounds.height, 950 + 286 + 84)
    const jump = step(90_950)
    assert.equal(jump.viewport.y, 90_950)
    assert.ok(jump.placements.length <= 11)
    assert.equal(jump.anchor.id, Math.floor(90_950 / 48))
    fixture.scrollport.dispatch('scroll')
    const previousQueries = queries
    fixture.runFrame()
    assert.equal(queries, previousQueries, 'an acknowledged physical position should not republish')
  } finally {
    connection.disconnect()
  }
  assert.equal(fixture.pendingFrames(), 0)
})

test('scrollbar paint starts on the gutter and restores the shared scrollport after release or disconnect', () => {
  const { scrollport } = createFixture({ clientWidth: 84, clientHeight: 100, scrollHeight: 200_000 })
  scrollport.rect.width = 100
  scrollport.rect.height = 100
  scrollport.offsetWidth = 100
  scrollport.offsetHeight = 100
  const css = new Map([['background-image', 'none']])
  scrollport.style = {
    getPropertyValue: (property) => css.get(property) ?? '',
    getPropertyPriority: () => '',
    setProperty: (property, value) => css.set(property, value),
    removeProperty: (property) => css.delete(property),
  }
  const view = new EventTarget()
  let nextTimer = 0
  let reads = 0
  let authoredImage
  const timers = new Map()
  Object.assign(view, {
    getComputedStyle: () => {
      reads++
      return { backgroundImage: authoredImage ?? css.get('background-image'), backgroundAttachment: 'scroll' }
    },
    setTimeout: (callback) => { timers.set(++nextTimer, callback); return nextTimer },
    clearTimeout: (id) => timers.delete(id),
  })
  scrollport.ownerDocument.defaultView = view
  const first = connectVirtualScrollPaint(scrollport)
  const second = connectVirtualScrollPaint(scrollport)
  const pointerDown = (x) => scrollport.dispatch('pointerdown', {
    target: scrollport, button: 0, pointerType: 'mouse', clientX: x, clientY: 30, pointerId: 7,
  })
  const release = (id) => view.dispatchEvent(Object.assign(new Event('pointerup'), { pointerId: id }))
  try {
    pointerDown(40)
    assert.equal(css.get('background-image'), 'none')
    pointerDown(95)
    assert.match(css.get('background-image'), /^linear-gradient/)
    assert.equal(reads, 2)
    assert.equal(timers.size, 0)
    release(8)
    assert.equal(timers.size, 0, 'another pointer does not release an active drag')
    release(7)
    assert.equal(timers.size, 1)
    const oldTimeout = timers.values().next().value
    first.disconnect()
    first.disconnect()
    assert.ok(scrollport.listeners.has('pointerdown'))
    second.jump()
    assert.equal(timers.size, 1)
    oldTimeout()
    assert.match(css.get('background-image'), /^linear-gradient/)
    timers.values().next().value()
    assert.equal(css.get('background-image'), 'none')
    assert.equal(timers.size, 0)

    scrollport.clientLeft = 16
    pointerDown(5)
    assert.match(css.get('background-image'), /^linear-gradient/)
    release(7)
    timers.values().next().value()
    assert.equal(css.get('background-image'), 'none')

    authoredImage = 'linear-gradient(red, blue)'
    second.jump()
    assert.equal(css.get('background-image'), 'none')
    assert.equal(timers.size, 0)
    authoredImage = undefined
    second.jump()
    css.set('background-image', 'url("new.png")')
  } finally {
    first.disconnect()
    second.disconnect()
  }
  assert.equal(css.get('background-image'), 'url("new.png")')
  assert.equal(timers.size, 0)
  assert.equal(scrollport.listeners.has('pointerdown'), false)
})

test('measurement anchors the current viewport and applies consecutive corrections after surface growth', () => {
  const state = createLinearLayout(createSequence(Array.from({ length: 10 }, (_, index) => index + 1)),
    createUniformExtentIndex(10, { kind: 'exact', value: 100 }), { crossExtent: 100 })
  const first = { index: 0, extent: { kind: 'exact', value: 160 } }
  const second = { index: 1, extent: { kind: 'exact', value: 120 } }
  const setup = (scrollTop) => {
    const fixture = createFixture({ scrollTop, scrollHeight: 1_000, clientHeight: 300 })
    const notifications = []
    const connection = createVirtualizer({
      ...fixture.options, state, strategy: linearLayoutStrategy,
      onStateChange: (value) => notifications.push(value.generation),
    })
    return { fixture, connection, notifications }
  }

  const moved = setup(0)
  moved.fixture.scrollport.scrollTop = 250
  moved.fixture.scrollport.dispatch('scroll')
  assert.equal(moved.connection.measure([first]).ok, true)
  assert.deepEqual(moved.fixture.scrollport.writes, [])
  moved.fixture.scrollport.scrollHeight = 1_060
  moved.fixture.runFrame()
  assert.equal(moved.connection.getPlan().anchor.viewportOffset.y, -50)
  assert.deepEqual(moved.fixture.scrollport.writes, [{ x: 0, y: 310 }])
  moved.connection.disconnect()

  const end = setup(700)
  assert.equal(end.connection.measure([first]).ok, true)
  assert.equal(end.connection.measure([second]).ok, true)
  assert.equal(end.fixture.pendingFrames(), 1)
  assert.deepEqual(end.fixture.scrollport.writes, [])
  end.fixture.scrollport.scrollHeight = 1_080
  end.fixture.runFrame()
  assert.deepEqual(end.fixture.scrollport.writes, [{ x: 0, y: 780 }])
  assert.deepEqual(end.notifications, [1, 2])
  assert.equal(end.connection.getPlan().viewport.y, 780)
  end.connection.disconnect()

  const interrupted = setup(700)
  assert.equal(interrupted.connection.measure([first]).ok, true)
  interrupted.fixture.scrollport.scrollTop = 650
  interrupted.fixture.scrollport.dispatch('scroll')
  interrupted.fixture.scrollport.scrollHeight = 1_060
  interrupted.fixture.runFrame()
  assert.deepEqual(interrupted.fixture.scrollport.writes, [])
  assert.equal(interrupted.connection.getPlan().viewport.y, 650)
  interrupted.connection.disconnect()
})

test('rows that replace the unloaded range under the viewport keep the first row where the viewport starts', () => {
  const rowExtent = 40
  const estimated = (value) => ({ kind: 'estimated', value })
  const tail = ['row-1000', 'row-1001', 'row-1002', 'row-1003']
  const state = createLinearLayout(createSequence(['gap:0:1000', ...tail]),
    createExtentIndex([estimated(1_000 * rowExtent), ...tail.map(() => estimated(rowExtent))]), { crossExtent: 100 })
  // A window block replaces the gap with the loaded rows, two open details and the shorter gap, in one
  // replacement of the whole layout, in one splice of the gap, or patch by patch.
  const entries = [
    ['row-0', rowExtent], ['row-1', rowExtent], ['detail:row-1', 96], ['row-2', rowExtent], ['row-3', rowExtent],
    ['detail:row-3', 96], ['row-4', rowExtent], ['row-5', rowExtent], ['gap:6:994', 994 * rowExtent],
    ...tail.map((id) => [id, rowExtent]),
  ]
  for (const [mode, scrollTop] of [['whole', 0], ['whole', 20], ['run', 0], ['run', 20], ['sparse', 0], ['sparse', 20]]) {
    const sparse = mode === 'sparse'
    const fixture = createFixture({ scrollTop, clientHeight: 300 })
    const { scrollport } = fixture
    let connection
    Object.defineProperty(scrollport, 'scrollHeight', { get: () => connection.getPlan().contentSize.height })
    scrollport.scrollTo = ({ left, top }) => {
      scrollport.scrollLeft = left
      scrollport.scrollTop = Math.min(Math.max(0, top), scrollport.scrollHeight - scrollport.clientHeight)
      scrollport.writes.push({ x: left, y: scrollport.scrollTop })
    }
    connection = createVirtualizer({ ...fixture.options, state, strategy: linearLayoutStrategy })
    assert.equal(connection.getPlan().anchor.id, 'gap:0:1000')
    fixture.resetEvidence()
    if (sparse) {
      // Patch by patch the connection keeps following the first surviving entry (row-1000) through the removal
      // and the insertions, so it ends up where the entries that were added beyond the gap's own extent put it.
      assert.equal(connection.mutate({ patch: { type: 'splice', index: 0, deleteCount: 1, inserted: [] } }).ok, true)
      entries.slice(0, entries.length - tail.length).forEach(([id, extent], index) => {
        assert.equal(connection.mutate({
          patch: { type: 'splice', index, deleteCount: 0, inserted: [id] }, insertedExtents: [estimated(extent)],
        }).ok, true)
      })
    } else {
      // 'run' is what the Tabular adapter emits for a block: the gap is replaced in one splice and the loaded rows stay.
      const replaced = mode === 'run' ? entries.slice(0, entries.length - tail.length) : entries
      assert.equal(connection.mutate({
        patch: { type: 'splice', index: 0, deleteCount: mode === 'run' ? 1 : 1 + tail.length, inserted: replaced.map(([id]) => id) },
        insertedExtents: replaced.map(([, extent]) => estimated(extent)),
      }).ok, true)
    }
    while (fixture.pendingFrames() > 0) fixture.runFrame()
    const expected = sparse ? scrollTop + 2 * 96 : scrollTop
    assert.equal(scrollport.scrollTop, expected, `the viewport at ${scrollTop} ends at ${expected}${sparse ? ' (sparse patches)' : ''}`)
    assert.equal(connection.getPlan().viewport.y, expected)
    connection.disconnect()
  }
})

test('a removed anchor does not drop the correction of the patches that follow it', () => {
  const ids = Array.from({ length: 10 }, (_, index) => `r${index}`)
  const state = createLinearLayout(createSequence(ids), createExtentIndex(ids.map(() => ({ kind: 'exact', value: 10 }))), { crossExtent: 100 })
  // The row under the top of the viewport (r5) goes and a row of 30 comes in above it: r6 moves down by 20.
  const target = ['new', 'r0', 'r1', 'r2', 'r3', 'r4', 'r6', 'r7', 'r8', 'r9']
  const patches = {
    'one replacement': [{
      patch: { type: 'splice', index: 0, deleteCount: 10, inserted: target },
      insertedExtents: target.map((id) => ({ kind: 'exact', value: id === 'new' ? 30 : 10 })),
    }],
    'removal first': [
      { patch: { type: 'splice', index: 5, deleteCount: 1, inserted: [] } },
      { patch: { type: 'splice', index: 0, deleteCount: 0, inserted: ['new'] }, insertedExtents: [{ kind: 'exact', value: 30 }] },
    ],
    'insertion first': [
      { patch: { type: 'splice', index: 0, deleteCount: 0, inserted: ['new'] }, insertedExtents: [{ kind: 'exact', value: 30 }] },
      { patch: { type: 'splice', index: 6, deleteCount: 1, inserted: [] } },
    ],
  }
  for (const [name, list] of Object.entries(patches)) {
    const fixture = createFixture({ scrollTop: 50, clientHeight: 30 })
    const { scrollport } = fixture
    let connection
    Object.defineProperty(scrollport, 'scrollHeight', { get: () => connection.getPlan().contentSize.height })
    scrollport.scrollTo = ({ left, top }) => {
      scrollport.scrollLeft = left
      scrollport.scrollTop = Math.min(Math.max(0, top), scrollport.scrollHeight - scrollport.clientHeight)
    }
    connection = createVirtualizer({ ...fixture.options, state, strategy: linearLayoutStrategy })
    assert.equal(connection.getPlan().anchor.id, 'r5')
    for (const mutation of list) assert.equal(connection.mutate(mutation).ok, true)
    while (fixture.pendingFrames() > 0) fixture.runFrame()
    assert.equal(scrollport.scrollTop, 70, `${name}: r6 stays where it was on the screen`)
    connection.disconnect()
  }
})

// A connection over a layout whose scroll extent follows the layout, as a browser's does, with scrolling clamped to it.
function connectFollowing(state, options) {
  const fixture = createFixture(options)
  const { scrollport } = fixture
  let connection
  Object.defineProperty(scrollport, 'scrollHeight', { get: () => connection.getPlan().contentSize.height })
  Object.defineProperty(scrollport, 'scrollWidth', { get: () => connection.getPlan().contentSize.width })
  scrollport.scrollTo = ({ left, top }) => {
    scrollport.scrollLeft = Math.min(Math.max(0, left), scrollport.scrollWidth - scrollport.clientWidth)
    scrollport.scrollTop = Math.min(Math.max(0, top), scrollport.scrollHeight - scrollport.clientHeight)
  }
  connection = createVirtualizer({ ...fixture.options, state, strategy: linearLayoutStrategy })
  const settle = () => { while (fixture.pendingFrames() > 0) fixture.runFrame() }
  return { scrollport, connection, settle }
}

const exactExtents = (ids, extent = 10) => ids.map(() => ({ kind: 'exact', value: extent }))
const splice = (index, deleteCount, inserted, extent) => ({
  patch: { type: 'splice', index, deleteCount, inserted },
  ...(extent === undefined ? {} : { insertedExtents: inserted.map(() => ({ kind: 'exact', value: extent })) }),
})

test('a mutation that leaves no entry to follow ends the pending correction like one replacement of the layout', () => {
  const ids = Array.from({ length: 100 }, (_, index) => `r${index}`)
  const state = createLinearLayout(createSequence(ids), createExtentIndex(exactExtents(ids)), { crossExtent: 100 })
  const steps = [
    splice(0, 0, ['new'], 30), // r5 stays the anchor and moves 30 down: the correction waits for the surface
    splice(0, 7, ['x'], 10), // the new row and r0..r5 give way to one row: nothing above the slot survives
    splice(7, 0, ['y'], 20), // a row above r12 and below r10, the entry the physical viewport starts at
  ]
  const stepped = connectFollowing(state, { scrollTop: 50, clientHeight: 30 })
  assert.equal(stepped.connection.getPlan().anchor.id, 'r5')
  for (const step of steps) assert.equal(stepped.connection.mutate(step).ok, true)
  stepped.settle()
  const target = ['x', ...ids.slice(6, 12), 'y', ...ids.slice(12)]
  const whole = connectFollowing(state, { scrollTop: 50, clientHeight: 30 })
  assert.equal(whole.connection.mutate({
    patch: { type: 'splice', index: 0, deleteCount: 100, inserted: target },
    insertedExtents: target.map((id) => ({ kind: 'exact', value: id === 'y' ? 20 : 10 })),
  }).ok, true)
  whole.settle()
  assert.equal(whole.scrollport.scrollTop, 50, 'one replacement does not correct at the physical top end')
  assert.equal(stepped.scrollport.scrollTop, 50, 'the same change in three patches gives the same position')
  stepped.connection.disconnect()
  whole.connection.disconnect()
})

test('with no entry to follow, the next mutation of the unsettled viewport keeps following none, above or below the entry it starts at', () => {
  const ids = Array.from({ length: 100 }, (_, index) => `r${index}`)
  const cases = [
    // The row lands above r10, which the physical viewport starts at once r0..r5 are replaced by one row.
    ['above', { index: 3, id: 'd', extent: 96 }, [['x', ...ids.slice(6, 8), 'd', ...ids.slice(8)], (id) => id === 'd' ? 96 : 10]],
    ['below', { index: 8, id: 'd', extent: 96 }, [['x', ...ids.slice(6, 13), 'd', ...ids.slice(13)], (id) => id === 'd' ? 96 : 10]],
  ]
  for (const [name, second, [target, extentOf]] of cases) {
    const make = () => connectFollowing(
      createLinearLayout(createSequence(ids), createExtentIndex(exactExtents(ids)), { crossExtent: 100 }),
      { scrollTop: 50, clientHeight: 30 })
    const run = make()
    assert.equal(run.connection.getPlan().anchor.id, 'r5')
    assert.equal(run.connection.mutate(splice(0, 6, ['x'], 10)).ok, true)
    assert.equal(run.connection.mutate(splice(second.index, 0, [second.id], second.extent)).ok, true)
    run.settle()
    const whole = make()
    assert.equal(whole.connection.mutate({
      patch: { type: 'splice', index: 0, deleteCount: 100, inserted: target },
      insertedExtents: target.map((id) => ({ kind: 'exact', value: extentOf(id) })),
    }).ok, true)
    whole.settle()
    assert.equal(whole.scrollport.scrollTop, 50, `${name}: one replacement does not correct at the physical top end`)
    assert.equal(run.scrollport.scrollTop, 50, `${name}: the two patches of the run end where the replacement does`)
    run.connection.disconnect()
    whole.connection.disconnect()
  }
})

test('a replaced anchor keeps the viewport in a reverse flow, a horizontal layout and a second replacement of the same frame', () => {
  const ids = Array.from({ length: 10 }, (_, index) => `r${index}`)
  const reverse = connectFollowing(
    createLinearLayout(createSequence(ids), createExtentIndex(exactExtents(ids)), { crossExtent: 100, flow: 'reverse' }),
    { scrollTop: 50, clientHeight: 30 })
  assert.equal(reverse.connection.getPlan().anchor.id, 'r4', 'the topmost entry of a reverse flow has the lowest visible index')
  assert.equal(reverse.connection.mutate(splice(4, 1, ['a', 'b'], 15)).ok, true)
  reverse.settle()
  assert.equal(reverse.scrollport.scrollTop, 50, 'the entry above the slot has the higher index and stays')
  reverse.connection.disconnect()

  const sideways = connectFollowing(
    createLinearLayout(createSequence(ids), createExtentIndex(exactExtents(ids)), { crossExtent: 100, axis: 'horizontal' }),
    { scrollLeft: 50, clientWidth: 30, clientHeight: 100 })
  assert.equal(sideways.connection.getPlan().anchor.id, 'r5')
  assert.equal(sideways.connection.mutate(splice(5, 1, ['a', 'b'], 15)).ok, true)
  sideways.settle()
  assert.equal(sideways.scrollport.scrollLeft, 50)
  sideways.connection.disconnect()

  const twice = connectFollowing(createLinearLayout(createSequence(ids), createExtentIndex(exactExtents(ids)), { crossExtent: 100 }), { scrollTop: 50, clientHeight: 30 })
  assert.equal(twice.connection.mutate(splice(5, 1, ['a'], 20)).ok, true)
  assert.equal(twice.connection.getPlan().anchor.id, 'a')
  assert.equal(twice.connection.mutate(splice(5, 1, ['c'], 25)).ok, true)
  twice.settle()
  assert.equal(twice.scrollport.scrollTop, 50, 'the second replacement follows the entry above again')
  twice.connection.disconnect()
})

test('signed scroll direction changes rebase the surface once without overriding native scroll', () => {
  const fixture = createFixture()
  let direction = 'ltr', styleReads = 0
  fixture.scrollport.ownerDocument.defaultView = { getComputedStyle: () => { styleReads++; return { direction } } }
  const connection = createVirtualizer(fixture.options)
  try {
    fixture.resetEvidence()
    styleReads = 0
    direction = 'rtl'
    fixture.surface.originX = -600
    fixture.scrollport.scrollLeft = -100
    fixture.scrollport.dispatch('scroll')
    fixture.runFrame()
    assert.equal(connection.getPlan().viewport.x, 500)
    assert.equal(styleReads, 1)
    assert.equal(fixture.surface.geometryReads, 1)
    assert.deepEqual(fixture.scrollport.writes, [])
    fixture.scrollport.scrollLeft = -120
    fixture.scrollport.dispatch('scroll')
    fixture.runFrame()
    assert.equal(connection.getPlan().viewport.x, 480)
    assert.equal(styleReads, 1)
    assert.equal(fixture.surface.geometryReads, 1)
  } finally { connection.disconnect() }
})

test('document scrollport projects restored fractional page scroll through its own realm', () => {
  let observedViewport
  const fixture = createDocumentFixture({
    pageX: 10.5,
    pageY: 40.25,
    surfaceX: 30.75,
    surfaceY: 180.5,
    width: 240.5,
    height: 120.25,
    tryQuery: (state, input) => {
      observedViewport = input.viewport
      return success(plan(state, input.viewport))
    },
  })
  const connection = createVirtualizer({
    ...fixture.options,
    viewportInsets: { top: 5.5, left: 2.25 },
  })

  assert.deepEqual(observedViewport, {
    x: -18,
    y: -134.75,
    width: 238.25,
    height: 114.75,
  })
  assert.equal(fixture.surface.geometryReads, 1)
  assert.equal(fixture.document.listenerCount('scroll'), 1)
  assert.equal(fixture.view.listenerCount('resize'), 1)
  assert.equal(fixture.document.listenerOptions.get('scroll')?.passive, true)
  assert.deepEqual(fixture.geometryObserver().observed, [fixture.surface])
  connection.disconnect()
})

test('document scrollport normalizes transient negative viewport offsets without shifting the surface origin', () => {
  let observedViewport
  const fixture = createDocumentFixture({
    pageX: -12.5,
    pageY: -20.25,
    surfaceX: 50,
    surfaceY: 100,
    tryQuery: (state, input) => {
      observedViewport = input.viewport
      return success(plan(state, input.viewport))
    },
  })
  const connection = createVirtualizer(fixture.options)

  assert.deepEqual(observedViewport, {
    x: -50,
    y: -100,
    width: 100,
    height: 80,
  })
  assert.equal(fixture.surface.geometryReads, 1)
  connection.disconnect()
})

test('ordinary document scroll reuses the cached frame without geometry or range reads', () => {
  const counters = { query: 0, plan: 0 }
  const fixture = createDocumentFixture({
    pageY: 100,
    surfaceY: 100,
    tryQuery: (state, input) => {
      counters.query += 1
      return success(plan(state, input.viewport))
    },
  })
  const connection = createVirtualizer({
    ...fixture.options,
    onPlanChange: () => { counters.plan += 1 },
  })
  fixture.resetEvidence()
  counters.query = 0
  counters.plan = 0

  fixture.setPageScroll(0, 140)
  fixture.document.dispatch('scroll')
  fixture.document.dispatch('scroll')
  assert.equal(fixture.pendingFrames(), 1)
  fixture.runFrame()

  assert.equal(fixture.surface.geometryReads, 0)
  assert.equal(fixture.scrollingElement.rangeReads, 0)
  assert.equal(fixture.view.writes.length, 0)
  assert.equal(counters.query, 1)
  assert.equal(counters.plan, 1)
  assert.equal(connection.getPlan().viewport.y, 40)
  connection.disconnect()
})

test('document viewport resize coalesces with page scroll and refreshes the surface frame once', () => {
  const counters = { query: 0, plan: 0 }
  const fixture = createDocumentFixture({
    pageY: 100,
    surfaceY: 100,
    tryQuery: (state, input) => {
      counters.query += 1
      return success(plan(state, input.viewport))
    },
  })
  const connection = createVirtualizer({
    ...fixture.options,
    onPlanChange: () => { counters.plan += 1 },
  })
  fixture.resetEvidence()
  counters.query = 0
  counters.plan = 0

  fixture.document.documentElement.clientHeight = 64.5
  fixture.setPageScroll(0, 120.25)
  fixture.view.dispatch('resize')
  fixture.document.dispatch('scroll')
  assert.equal(fixture.pendingFrames(), 1)
  fixture.runFrame()

  assert.equal(fixture.surface.geometryReads, 1)
  assert.equal(fixture.scrollingElement.rangeReads, 0)
  assert.equal(counters.query, 1)
  assert.equal(counters.plan, 1)
  assert.equal(connection.getPlan().viewport.height, 64.5)
  connection.disconnect()
})

test('measured target alignment follows geometry until independent native movement', () => {
  let targetCalls = 0
  const fixture = createFixture({
    scrollHeight: 2000,
    tryScrollTarget: (state) => {
      targetCalls += 1
      return success({ x: 0, y: state.targetY ?? 200 })
    },
    tryMeasure: (state, input) => input.measurements.length === 0 ? mutation(state)
      : mutation({ generation: state.generation + 1, targetY: input.measurements[0] }, { x: 0, y: 10 }),
  })
  const connection = createVirtualizer({ ...fixture.options, measure: () => null })
  assert.deepEqual(connection.scrollTo('item', 'end').value, { x: 0, y: 200 })
  assert.equal(fixture.pendingFrames(), 0, 'a target does not start a polling loop')
  fixture.resetEvidence()
  assert.equal(connection.measure([320]).ok, true)
  assert.equal(fixture.scrollport.scrollTop, 320, 'keep the requested item alignment, not the old window anchor')
  assert.equal(targetCalls, 2, 'one strategy lookup per active correction')
  assert.equal(fixture.scrollport.geometryReads + fixture.surface.geometryReads, 0)

  fixture.scrollport.scrollTop = 270
  fixture.scrollport.dispatch('scroll')
  fixture.runFrame()
  assert.equal(targetCalls, 2, 'independent movement releases target ownership')
  assert.equal(connection.measure([500]).ok, true)
  assert.equal(fixture.scrollport.scrollTop, 280, 'ordinary canonical measurement correction resumes')
  assert.equal(targetCalls, 2)
  assert.equal(fixture.pendingFrames(), 0)
  connection.disconnect()
  assert.equal(fixture.scrollport.listeners.size, 0)
  assert.equal(fixture.geometryObserver().observed.length + fixture.itemObserver().observed.length, 0)
})

test('measured target preserves immediate clamping and releases on authoritative replacement', () => {
  let calls = 0
  const fixture = createFixture({ tryScrollTarget: () => { calls += 1; return success({ x: 0, y: 900 }) } })
  const connection = createVirtualizer({ ...fixture.options, measure: () => null })
  assert.deepEqual(connection.scrollTo('item', 'end').value, { x: 0, y: 420 })
  assert.equal(fixture.pendingFrames(), 0)
  fixture.scrollport.scrollHeight = 1200
  fixture.geometryObserver().emit([{ target: fixture.surface }])
  assert.equal(fixture.pendingFrames(), 1)
  fixture.runFrame()
  assert.equal(fixture.scrollport.scrollTop, 900, 'newly published physical extent admits the original target')
  assert.equal(calls, 2)
  assert.equal(connection.setState({ generation: 1 }).ok, true)
  connection.refresh()
  const stale = fixture.peekFrame()
  connection.disconnect()
  stale(0)
  assert.equal(fixture.pendingFrames(), 0)
  assert.equal(calls, 2, 'replacement and retired work cannot resume the old target')
})

test('rejected state or target removal preserves the last accepted measured target', () => {
  const fixture = createFixture({
    scrollHeight: 2000,
    tryQuery: (state, input) => state.reject ? failure('virtual-layout-window-mismatch') : success(plan(state, input.viewport)),
    tryScrollTarget: (state) => state.removed ? failure('virtual-layout-scroll-target-invalid')
      : success({ x: 0, y: state.targetY ?? 200 }),
    tryMeasure: (state, input) => input.measurements.length === 0 ? mutation(state)
      : mutation({ generation: state.generation + 1, targetY: input.measurements[0] }),
    tryMutate: (state) => mutation({ ...state, generation: state.generation + 1, removed: true, reject: true }),
  })
  const connection = createVirtualizer({ ...fixture.options, measure: () => null })
  assert.equal(connection.scrollTo('item').ok, true)
  assert.equal(connection.setState({ generation: 1, reject: true }).ok, false)
  assert.equal(connection.measure([300]).ok, true)
  assert.equal(fixture.scrollport.scrollTop, 300)
  assert.equal(connection.mutate({ type: 'remove' }).ok, false)
  assert.equal(connection.measure([400]).ok, true)
  assert.equal(fixture.scrollport.scrollTop, 400, 'a rejected frame cannot retire the accepted target')
  connection.disconnect()
})

test('measured target replacement survives nested publication and retires removed identities', () => {
  const errors = []
  let connection, nested = false
  const fixture = createFixture({
    scrollHeight: 2000,
    tryScrollTarget: (state, id) => state.removed ? failure('virtual-layout-scroll-target-invalid')
      : success({ x: 0, y: (state.targetY ?? 200) + (id === 'other' ? 100 : 0) }),
    tryMeasure: (state, input) => input.measurements.length === 0 ? mutation(state)
      : mutation({ generation: state.generation + 1, targetY: input.measurements[0] }),
    tryMutate: (state) => mutation({ ...state, generation: state.generation + 1, removed: true }),
  })
  connection = createVirtualizer({ ...fixture.options, measure: () => null,
    onError: error => errors.push(error),
    onPlanChange: () => {
      if (!nested) return
      nested = false
      assert.equal(connection.scrollTo('other', 'start').ok, true)
    },
  })
  nested = true
  assert.deepEqual(connection.scrollTo('item', 'end').value, { x: 0, y: 200 })
  assert.equal(fixture.scrollport.scrollTop, 300)
  assert.equal(connection.measure([500]).ok, true)
  assert.equal(fixture.scrollport.scrollTop, 600, 'nested accepted target remains authoritative')
  assert.equal(connection.mutate({ type: 'remove' }).ok, true)
  assert.equal(connection.measure([700]).ok, true)
  assert.equal(fixture.scrollport.scrollTop, 600, 'removed target no longer drives native scrolling')
  assert.deepEqual(errors, [], 'ordinary target removal is not a failed mutation')
  connection.disconnect()
})

test('document target scrolling delegates maximum clamping to the browser and reads settled page coordinates', () => {
  const fixture = createDocumentFixture({
    pageY: 100,
    surfaceY: 200,
    maximumY: 600,
    tryScrollTarget: () => success({ x: 0, y: 500 }),
  })
  const connection = createVirtualizer(fixture.options)
  fixture.resetEvidence()

  const result = connection.scrollTo('item', 'start')

  assert.equal(result.ok, true)
  assert.deepEqual(fixture.view.writes, [{ left: 0, top: 700, behavior: 'instant' }])
  assert.equal(fixture.view.scrollY, 600)
  assert.deepEqual(result.value, { x: 0, y: 600 })
  assert.equal(connection.getPlan().viewport.y, 400)
  assert.equal(fixture.scrollingElement.rangeReads, 0)
  assert.equal(fixture.surface.geometryReads, 0)
  connection.disconnect()
})

test('document measurement correction and rejected settlement share one rollback coordinate owner', () => {
  let reject = false
  const fixture = createDocumentFixture({
    pageY: 200,
    surfaceY: 200,
    placementIDs: ['item'],
    tryQuery: (state, input) => reject && fixture.view.scrollY !== 205
      ? failure('virtual-layout-window-mismatch')
      : success(plan(state, input.viewport, ['item'])),
    tryMeasure: (state, batch) => {
      assert.deepEqual(batch.measurements, [5])
      return mutation(Object.freeze({ generation: state.generation + 1 }), { x: 0, y: 5 })
    },
  })
  const connection = createVirtualizer({
    ...fixture.options,
    measure: ({ entry }) => entry.measurement,
  })
  const item = new FakeElement()
  item.ownerDocument = fixture.document
  connection.registerItem(item, 'item')
  fixture.resetEvidence()

  fixture.itemObserver().emit([{ target: item, measurement: 5 }])
  fixture.runFrame()
  assert.deepEqual(fixture.view.writes, [{ left: 0, top: 205, behavior: 'instant' }])
  assert.equal(fixture.view.scrollY, 205)

  fixture.resetEvidence()
  reject = true
  fixture.itemObserver().emit([{ target: item, measurement: 5 }])
  fixture.runFrame()
  assert.deepEqual(fixture.view.writes, [
    { left: 0, top: 210, behavior: 'instant' },
    { left: 0, top: 205, behavior: 'instant' },
  ])
  assert.equal(fixture.view.scrollY, 205)
  assert.equal(connection.getState().generation, 1)
  connection.disconnect()
})

test('document refresh remeasures external page-flow movement without scroll polling', () => {
  const fixture = createDocumentFixture({ pageY: 0, surfaceY: 300 })
  const connection = createVirtualizer(fixture.options)
  assert.equal(connection.getPlan().anchor, null)
  fixture.resetEvidence()

  fixture.surface.pageY = 350.5
  connection.refresh()
  fixture.runFrame()

  assert.equal(fixture.surface.geometryReads, 1)
  assert.equal(connection.getPlan().viewport.y, -350.5)
  assert.equal(fixture.view.writes.length, 0)
  connection.disconnect()
})

test('document measurement settles once when native rectangle precision changes the reconstructed origin', () => {
  let placementY = 1320
  const fixture = createDocumentFixture({
    pageY: 1115.0361022949219,
    surfaceY: 1115.0361022949219,
    maximumY: 5000,
    tryQuery: (state, input) => {
      const queried = plan(state, input.viewport)
      return success(Object.freeze({
        ...queried,
        anchor: Object.freeze({ id: 'item', viewportOffset: Object.freeze({
          x: 0, y: placementY - input.viewport.y,
        }) }),
      }))
    },
    tryMeasure: (state, batch) => {
      const delta = batch.measurements[0]
      placementY += delta
      return mutation(Object.freeze({ generation: state.generation + 1 }), { x: 0, y: delta })
    },
  })
  const nativeRect = fixture.surface.getBoundingClientRect.bind(fixture.surface)
  fixture.surface.getBoundingClientRect = () => {
    const rect = nativeRect()
    return { ...rect, left: Math.fround(rect.left), top: Math.fround(rect.top) }
  }
  const nativeScroll = fixture.view.scrollTo.bind(fixture.view)
  fixture.view.scrollTo = (options) => {
    nativeScroll(options)
    fixture.view.scrollY = Math.fround(Math.floor(fixture.view.scrollY * 1.3) / 1.3)
    fixture.scrollingElement.scrollTop = fixture.view.scrollY
  }
  const connection = createVirtualizer(fixture.options)
  fixture.setPageScroll(0, 2386.923095703125)
  fixture.document.dispatch('scroll')
  fixture.runFrame()
  fixture.resetEvidence()
  const measured = connection.measure([47.9927978515625])
  assert.equal(measured.ok, true)
  assert.equal(fixture.view.writes.length, 1)
  const settledY = fixture.view.scrollY
  fixture.geometryObserver().emit([{ target: fixture.surface }])
  fixture.runFrame()
  assert.equal(fixture.view.scrollY, settledY)
  assert.equal(fixture.view.writes.length, 1, 'geometry rounding does not issue another native scroll')

  // Actual page-flow movement still translates the same entered anchor.
  fixture.surface.pageY += 0.25
  fixture.geometryObserver().emit([{ target: fixture.surface }])
  fixture.runFrame()
  assert.equal(fixture.view.writes.length, 2)
  assert.ok(Math.abs(fixture.view.writes[1].top - (settledY + 0.25)) < 0.001)
  connection.disconnect()
})

test('document origin stability keeps real flow shifts at large page coordinates', () => {
  const fixture = createDocumentFixture({ pageY: 1_000_000_000,
    surfaceY: 1_000_000_000, maximumY: 2_000_000_000 })
  const connection = createVirtualizer(fixture.options)
  fixture.resetEvidence()
  fixture.surface.pageY += 0.25
  fixture.geometryObserver().emit([{ target: fixture.surface }])
  fixture.runFrame()
  assert.deepEqual(fixture.view.writes, [
    { left: 0, top: 1_000_000_000.25, behavior: 'instant' },
  ])
  connection.disconnect()
})

test('document host rejects unusable and cross-document owners before retaining resources', () => {
  const missingView = createDocumentFixture()
  missingView.document.defaultView = null
  assert.throws(() => createVirtualizer(missingView.options), /browser view and scrolling element/u)
  assert.equal(missingView.observerCount(), 0)
  assert.equal(missingView.document.listenerCount('scroll'), 0)

  const missingScroller = createDocumentFixture()
  missingScroller.document.scrollingElement = null
  assert.throws(() => createVirtualizer(missingScroller.options), /browser view and scrolling element/u)
  assert.equal(missingScroller.observerCount(), 0)

  const crossDocument = createDocumentFixture()
  crossDocument.surface.ownerDocument = new FakeDocument()
  assert.throws(() => createVirtualizer(crossDocument.options), /scrollport document/u)
  assert.equal(crossDocument.observerCount(), 0)

  const collapsed = createDocumentFixture()
  collapsed.options.surface = collapsed.document.documentElement
  assert.throws(() => createVirtualizer(collapsed.options), /distinct physical owners/u)
  assert.equal(collapsed.observerCount(), 0)
})

test('document disconnect removes host listeners and makes queued callbacks inert', () => {
  const counters = { query: 0, plan: 0 }
  const fixture = createDocumentFixture({
    tryQuery: (state, input) => {
      counters.query += 1
      return success(plan(state, input.viewport))
    },
  })
  const connection = createVirtualizer({
    ...fixture.options,
    onPlanChange: () => { counters.plan += 1 },
  })
  const staleFrame = fixture.peekFrame()
  fixture.document.dispatch('scroll')
  const queued = fixture.peekFrame()
  fixture.resetEvidence()
  counters.query = 0
  counters.plan = 0

  connection.disconnect()
  connection.disconnect()
  staleFrame?.(0)
  queued?.(0)
  fixture.document.dispatch('scroll')
  fixture.view.dispatch('resize')

  assert.equal(fixture.document.listenerCount('scroll'), 0)
  assert.equal(fixture.view.listenerCount('resize'), 0)
  assert.equal(fixture.geometryObserver().disconnected, true)
  assert.equal(fixture.itemObserver().disconnected, true)
  assert.equal(fixture.pendingFrames(), 0)
  assert.deepEqual(counters, { query: 0, plan: 0 })
})

test('same-document document hosts scale with one constant listener pair per connection', () => {
  for (const count of [1, 8, 32]) {
    const shared = createDocumentHostSharedFixture()
    const connections = []
    let queries = 0
    for (let index = 0; index < count; index += 1) {
      const surface = shared.surface(100 + index * 600)
      connections.push(createVirtualizer({
        scrollport: shared.document,
        surface,
        state: Object.freeze({ generation: 0 }),
        strategy: Object.freeze({
          kind: 'test',
          tryQuery: (state, input) => {
            queries += 1
            return success(plan(state, input.viewport))
          },
          tryMeasure: (state) => mutation(state),
          tryMutate: (state) => mutation(state),
          tryScrollTarget: () => success({ x: 0, y: 0 }),
        }),
        environment: shared.environment,
      }))
    }
    queries = 0
    shared.document.scrollingElement.scrollTop = 30
    shared.document.dispatch('scroll')
    shared.document.dispatch('scroll')
    assert.equal(shared.document.listenerCount('scroll'), count)
    assert.equal(shared.view.listenerCount('resize'), count)
    assert.equal(shared.pendingFrames(), count)
    shared.runFrames()
    assert.equal(queries, count)
    for (const connection of connections) connection.disconnect()
    assert.equal(shared.document.listenerCount('scroll'), 0)
    assert.equal(shared.view.listenerCount('resize'), 0)
    assert.equal(shared.pendingFrames(), 0)
  }
})

test('frame movement before surface entry preserves the physical scroll position', () => {
  const counters = { state: 0, plan: 0 }
  const fixture = createFixture({ originY: 100, scrollTop: 10 })
  const connection = createVirtualizer({
    ...fixture.options,
    onStateChange: () => { counters.state += 1 },
    onPlanChange: () => { counters.plan += 1 },
  })
  assert.equal(connection.getPlan().anchor, null)
  fixture.resetEvidence()
  counters.plan = 0

  fixture.surface.originY = 130
  fixture.geometryObserver().emit([{ target: fixture.surface }])
  fixture.runFrame()

  assert.equal(fixture.scrollport.scrollTop, 10)
  assert.equal(fixture.scrollport.writes.length, 0)
  assert.equal(connection.getPlan().viewport.y, -120)
  assert.equal(connection.getPlan().generation, 0)
  assert.deepEqual(counters, { state: 0, plan: 1 })
  connection.disconnect()
})

// Existing WI-040 evidence: one mutation and publication.
test('frame and item invalidation compose into one write and publication after preflight', () => {
  const counters = {
    resolve: 0,
    measure: 0,
    query: 0,
    state: 0,
    plan: 0,
  }
  const fixture = createFixture({
    originY: 100,
    scrollTop: 100,
    placementIDs: ['item'],
    tryQuery: (state, input) => {
      counters.query += 1
      return success(plan(state, input.viewport, ['item']))
    },
    tryMeasure: (state, batch) => {
      counters.measure += 1
      assert.deepEqual(batch.measurements, [5])
      assert.equal(batch.anchor?.id, 'item')
      return mutation(
        Object.freeze({ generation: state.generation + 1 }),
        { x: 0, y: 5 },
      )
    },
  })
  const connection = createVirtualizer({
    ...fixture.options,
    measure: ({ entry }) => {
      counters.resolve += 1
      return entry.measurement
    },
    onStateChange: () => { counters.state += 1 },
    onPlanChange: () => { counters.plan += 1 },
  })
  const item = new FakeElement()
  connection.registerItem(item, 'item')
  fixture.resetEvidence()
  counters.query = 0
  counters.plan = 0

  fixture.surface.originY = 120
  fixture.geometryObserver().emit([{ target: fixture.surface }])
  fixture.itemObserver().emit([{ target: item, measurement: 5 }])
  assert.equal(fixture.pendingFrames(), 1)
  fixture.runFrame()

  assert.equal(fixture.scrollport.scrollTop, 125)
  assert.deepEqual(fixture.scrollport.writes, [{ x: 0, y: 125 }])
  assert.equal(connection.getPlan().viewport.y, 5)
  assert.equal(connection.getState().generation, 1)
  assert.deepEqual(counters, {
    resolve: 1,
    measure: 1,
    query: 2,
    state: 1,
    plan: 1,
  })
  connection.disconnect()
})

test('registered footer invalidation re-queries without mutating state or scrolling', () => {
  const counters = { query: 0, state: 0, plan: 0 }
  const fixture = createFixture({
    originY: 100,
    scrollTop: 100,
    tryQuery: (state, input) => {
      counters.query += 1
      return success(plan(state, input.viewport))
    },
  })
  const connection = createVirtualizer({
    ...fixture.options,
    onStateChange: () => { counters.state += 1 },
    onPlanChange: () => { counters.plan += 1 },
  })
  const footer = new FakeElement()
  const unregister = connection.registerFrame(footer)
  connection.flush()
  fixture.resetEvidence()
  counters.query = 0
  counters.plan = 0

  fixture.geometryObserver().emit([{ target: footer }])
  fixture.runFrame()

  assert.equal(connection.getState().generation, 0)
  assert.equal(fixture.scrollport.writes.length, 0)
  assert.deepEqual(counters, { query: 1, state: 0, plan: 1 })
  unregister()
  connection.disconnect()
})

test('viewport inset changes preserve an entered anchor through one physical write', () => {
  const fixture = createFixture({ originY: 100, scrollTop: 100 })
  const connection = createVirtualizer(fixture.options)
  assert.equal(connection.getPlan().anchor?.id, 'item')
  fixture.resetEvidence()

  const result = connection.setViewportInsets({ top: 20 })

  assert.equal(result.ok, true)
  assert.deepEqual(fixture.scrollport.writes, [{ x: 0, y: 80 }])
  assert.equal(fixture.scrollport.scrollTop, 80)
  assert.equal(connection.getPlan().viewport.y, 0)
  connection.disconnect()
})

test('target scrolling converts surface coordinates and clamps only at the physical boundary', () => {
  let targetViewport
  const fixture = createFixture({
    originY: 100,
    scrollTop: 100,
    scrollHeight: 500,
    clientHeight: 80,
    tryScrollTarget: (_state, _id, viewport) => {
      targetViewport = viewport
      return success({ x: 0, y: 450 })
    },
  })
  const connection = createVirtualizer({
    ...fixture.options,
    viewportInsets: { top: 20 },
  })
  fixture.resetEvidence()

  const result = connection.scrollTo('item', 'start')

  assert.equal(result.ok, true)
  assert.deepEqual(targetViewport, {
    x: 0,
    y: 20,
    width: 100,
    height: 60,
  })
  assert.deepEqual(fixture.scrollport.writes, [{ x: 0, y: 420 }])
  assert.deepEqual(result.value, { x: 0, y: 420 })
  assert.equal(connection.getPlan().viewport.y, 340)
  assert.equal(fixture.scrollport.geometryReads, 0)
  assert.equal(fixture.surface.geometryReads, 0)
  connection.disconnect()
})

test('a state of the owner keeps the sizes that were observed and not read yet', () => {
  const measured = []
  const fixture = createFixture({
    placementIDs: ['kept', 'gone'],
    tryMeasure: (state, input) => {
      measured.push(...input.measurements)
      return mutation(state)
    },
  })
  const connection = createVirtualizer({ ...fixture.options, measure: ({ entry }) => entry.measurement })
  const kept = new FakeElement()
  const gone = new FakeElement()
  connection.registerItem(kept, 'kept')
  const unregister = connection.registerItem(gone, 'gone')
  fixture.itemObserver().emit([{ target: kept, measurement: 'kept-size' }, { target: gone, measurement: 'gone-size' }])

  assert.equal(connection.setState(Object.freeze({ generation: 1 })).ok, true)
  unregister()
  assert.equal(fixture.pendingFrames(), 1, 'the observer tells a size once, so it is still to be read')
  fixture.runFrame()
  assert.deepEqual(measured, ['kept-size'])
  connection.disconnect()
})

test('recycled item registrations discard stale entries and stale disposers', () => {
  let measurementCalls = 0
  const fixture = createFixture({
    placementIDs: ['old', 'new'],
    tryMeasure: (state) => {
      measurementCalls += 1
      return mutation(state)
    },
  })
  const connection = createVirtualizer({
    ...fixture.options,
    measure: ({ entry }) => entry.measurement,
  })
  const item = new FakeElement()
  const unregisterOld = connection.registerItem(item, 'old')
  fixture.itemObserver().emit([{ target: item, measurement: 'old-size' }])

  const unregisterNew = connection.registerItem(item, 'new')
  unregisterOld()
  connection.flush()
  assert.equal(measurementCalls, 0)

  fixture.itemObserver().emit([{ target: item, measurement: 'new-size' }])
  fixture.runFrame()
  assert.equal(measurementCalls, 1)
  assert.equal(fixture.itemObserver().unobserved.includes(item), true)
  unregisterNew()
  connection.disconnect()
})

test('a measurement mode change updates one observer only after the frame is accepted', () => {
  const fixture = createFixture({
    tryMutate: (state, input) => input.mutation === 'reject'
      ? failure('virtual-layout-mutation-invalid') : mutation(state),
  })
  const reads = []
  const connection = createVirtualizer({
    ...fixture.options,
    measureItems: false,
    measure: ({ entry }) => { reads.push(entry.measurement); return entry.measurement },
  })
  const item = new FakeElement()
  connection.registerItem(item, 'item')
  const observer = fixture.itemObserver()
  assert.equal(observer.observed.includes(item), false)
  assert.equal(connection.mutate('accept', { measureItems: true }).ok, true)
  assert.deepEqual(observer.observed, [item])

  observer.emit([{ target: item, measurement: 5 }])
  const state = connection.getState()
  const plan = connection.getPlan()
  assert.equal(connection.mutate('reject', { measureItems: false }).ok, false)
  assert.equal(connection.getState(), state)
  assert.equal(connection.getPlan(), plan)
  assert.deepEqual(observer.unobserved, [])
  assert.equal(fixture.pendingFrames(), 1)
  fixture.runFrame()
  assert.deepEqual(reads, [5])

  observer.emit([{ target: item, measurement: 15 }])
  assert.equal(connection.mutate('accept', { measureItems: false }).ok, true)
  assert.deepEqual(observer.unobserved, [item])
  observer.emit([{ target: item, measurement: 25 }])
  assert.equal(fixture.pendingFrames(), 0)
  assert.equal(connection.flush().ok, true)
  assert.deepEqual(reads, [5])
  connection.disconnect()
})

test('automatic measurement failures remain observable from manual flush', () => {
  const fixture = createFixture({
    placementIDs: ['item'],
    tryMeasure: () => failure('measurement-generation-stale'),
  })
  const errors = []
  const connection = createVirtualizer({
    ...fixture.options,
    measure: ({ entry }) => entry.measurement,
    onError: (error) => errors.push(error.code),
  })
  const item = new FakeElement()
  connection.registerItem(item, 'item')
  fixture.itemObserver().emit([{ target: item, measurement: 42 }])

  const result = connection.flush()

  assert.equal(result.ok, false)
  assert.equal(result.error.code, 'measurement-generation-stale')
  assert.deepEqual(errors, ['measurement-generation-stale'])
  connection.disconnect()
})

test('disconnect releases every owned resource and rejects stale callbacks', () => {
  const counters = { query: 0, plan: 0 }
  const fixture = createFixture({
    placementIDs: ['item'],
    tryQuery: (state, input) => {
      counters.query += 1
      return success(plan(state, input.viewport, ['item']))
    },
  })
  const connection = createVirtualizer({
    ...fixture.options,
    measure: ({ entry }) => entry.measurement,
    onPlanChange: () => { counters.plan += 1 },
  })
  const frameRegion = new FakeElement()
  const item = new FakeElement()
  const unregisterFrame = connection.registerFrame(frameRegion)
  const unregisterItem = connection.registerItem(item, 'item')
  const staleFrame = fixture.peekFrame()
  fixture.resetEvidence()
  counters.query = 0
  counters.plan = 0

  connection.disconnect()
  connection.disconnect()
  staleFrame?.(0)
  fixture.geometryObserver().emit([{ target: frameRegion }])
  fixture.itemObserver().emit([{ target: item, measurement: 1 }])
  unregisterFrame()
  unregisterItem()

  assert.equal(fixture.scrollport.listeners.size, 0)
  assert.equal(fixture.geometryObserver().disconnected, true)
  assert.equal(fixture.itemObserver().disconnected, true)
  assert.equal(fixture.pendingFrames(), 0)
  assert.equal(fixture.scrollport.writes.length, 0)
  assert.deepEqual(counters, { query: 0, plan: 0 })
})

test('observer construction failure disconnects the previously created observer', () => {
  const fixture = createFixture({ failObserverAt: 2 })

  assert.throws(
    () => createVirtualizer(fixture.options),
    /observer construction failure/u,
  )
  assert.equal(fixture.geometryObserver().disconnected, true)
  assert.equal(fixture.scrollport.listeners.size, 0)
  assert.equal(fixture.pendingFrames(), 0)
})

test('axis measurement and surface style use physical item and plan geometry', () => {
  const element = new FakeElement({ width: 120, height: 48 })
  const entry = {
    contentRect: { width: 100, height: 32 },
    target: element,
  }
  const placement = placementFor('item', 3, 120)

  assert.deepEqual(
    createAxisMeasurementResolver('vertical')({
      element,
      entry,
      placement,
      state: {},
    }),
    { index: 3, extent: { kind: 'exact', value: 48 } },
  )
  assert.deepEqual(
    createAxisMeasurementResolver('horizontal')({
      element,
      entry,
      placement,
      state: {},
    }),
    { index: 3, extent: { kind: 'exact', value: 120 } },
  )
  const hidden = new FakeElement({ width: 0, height: 0 })
  for (const axis of ['vertical', 'horizontal']) {
    assert.equal(createAxisMeasurementResolver(axis)({ element: hidden, entry, placement, state: {} }), null, 'a hidden item has no size to tell')
  }
  assert.deepEqual(
    virtualSurfaceStyle(plan({ generation: 0 }, viewport(0))),
    { position: 'relative', width: '100px', height: '500px' },
  )
})

test('an item has its size in the layout while a transform shows it smaller', () => {
  let styleReads = 0
  const shown = (rect, style) => Object.assign(new FakeElement(rect), {
    ownerDocument: { defaultView: { getComputedStyle: () => { styleReads += 1; return style } } },
  })
  const box = { boxSizing: 'border-box', width: '120px', height: '48.5px', paddingTop: '4px', borderTopWidth: '1px' }
  const told = (inlineSize, blockSize) => ({ borderBoxSize: [{ inlineSize, blockSize }] })

  const scaled = shown({ width: 60, height: 24.25 }, box)
  assert.deepEqual(readLayoutSize(scaled, told(120, 48.5)), { width: 120, height: 48.5 })
  assert.deepEqual(readLayoutSize(scaled), { width: 120, height: 48.5 })
  assert.deepEqual(
    createAxisMeasurementResolver('vertical')({ element: scaled, entry: told(120, 48.5), placement: placementFor('item', 0, 0), state: {} }),
    { index: 0, extent: { kind: 'exact', value: 48.5 } },
  )
  const content = { boxSizing: 'content-box', width: '100px', height: '40px', paddingLeft: '8px', paddingRight: '8px', borderLeftWidth: '2px', borderRightWidth: '2px', paddingTop: '3px', paddingBottom: '3px', borderTopWidth: '1px', borderBottomWidth: '1px' }
  assert.deepEqual(readLayoutSize(shown({ width: 60, height: 24 }, content)), { width: 120, height: 48 })

  // Nothing transforms the element, so its style is not read. A vertical writing mode swaps the sizes of the entry.
  styleReads = 0
  for (const entry of [told(120, 48.5), told(48.5, 120)]) {
    const { width, height } = readLayoutSize(shown({ width: 120, height: 48.5 }, box), entry)
    assert.deepEqual([width, height], [120, 48.5])
  }
  assert.equal(styleReads, 0)
  // An inline element has no size of its own in the style.
  const { width, height } = readLayoutSize(shown({ width: 30, height: 12 }, { boxSizing: 'content-box', width: 'auto', height: 'auto' }))
  assert.deepEqual([width, height], [30, 12])
})

/** A scrollport at 120 pixels that an application can hide, as a closed dialog hides its content. */
function createHideableFixture(options) {
  const fixture = createFixture({ scrollTop: 120, placementIDs: ['item'], ...options })
  const { scrollport, surface } = fixture
  let hidden = false
  scrollport.ownerDocument.documentElement = { getClientRects: () => [{}] }
  surface.getClientRects = () => hidden ? [] : [{}]
  const { clientWidth, clientHeight } = scrollport
  return {
    ...fixture,
    /** What the page reads without a box: no size and no scroll position. */
    hide() { hidden = true; Object.assign(scrollport, { clientWidth: 0, clientHeight: 0, scrollTop: 0 }) },
    show() { hidden = false; Object.assign(scrollport, { clientWidth, clientHeight, scrollTop: 120 }) },
    tellGeometry: () => fixture.geometryObserver().emit([{ target: surface }]),
  }
}

test('a surface without a box keeps its viewport and its sizes, and measures again when it has one', () => {
  const measured = []
  const fixture = createHideableFixture({
    tryMeasure: (state, { measurements }) => { measured.push(...measurements); return mutation(state) },
  })
  const connection = createVirtualizer({ ...fixture.options, measure: ({ entry }) => entry.measurement })
  const item = new FakeElement()
  connection.registerItem(item, 'item')
  const { viewport: kept } = connection.getPlan()
  assert.equal(kept.y, 120)

  fixture.hide()
  // The owner can set a state in the update that hides the list, before an observer tells.
  assert.deepEqual(connection.setState(Object.freeze({ generation: 1 })).value.viewport, kept)
  fixture.tellGeometry()
  fixture.itemObserver().emit([{ target: item, measurement: 'nothing' }])
  fixture.runFrame()
  assert.deepEqual(connection.getPlan().viewport, kept)
  assert.deepEqual([measured, fixture.scrollport.writes], [[], []])

  fixture.show()
  fixture.tellGeometry()
  fixture.itemObserver().emit([{ target: item, measurement: 'of the hidden list' }])
  fixture.itemObserver().unobserved.length = 0
  fixture.runFrame()
  assert.deepEqual(connection.getPlan().viewport, kept)
  assert.deepEqual([measured, fixture.scrollport.writes], [[], []])
  assert.deepEqual([fixture.itemObserver().unobserved, fixture.itemObserver().observed], [[item], [item]], 'the observer tells the size again')
  fixture.itemObserver().emit([{ target: item, measurement: 'shown' }])
  fixture.runFrame()
  assert.deepEqual(measured, ['shown'])
  connection.disconnect()
})

test('a surface without a box scrolls to a target when it has one', () => {
  const fixture = createHideableFixture({ tryScrollTarget: () => success({ x: 0, y: 200 }) })
  const connection = createVirtualizer(fixture.options)
  fixture.hide()
  assert.deepEqual(connection.scrollTo('item'), { ok: true, value: { x: 0, y: 200 } })
  assert.equal(connection.getPlan().viewport.y, 200)
  assert.deepEqual(fixture.scrollport.writes, [])
  fixture.show()
  fixture.tellGeometry()
  fixture.runFrame()
  assert.deepEqual(fixture.scrollport.writes, [{ x: 0, y: 200 }])
  assert.equal(connection.getPlan().viewport.y, 200)
  connection.disconnect()
})

test('a surface tells that its items were rearranged, and neither that they appear nor that they are measured', () => {
  const fixture = createHideableFixture()
  let rearranged = false
  fixture.surface.toggleAttribute = (name, on) => { assert.equal(name, 'data-virtual-rearranged'); rearranged = on }
  const connection = createVirtualizer({ ...fixture.options, measure: ({ entry }) => entry.measurement })
  const item = new FakeElement()
  connection.registerItem(item, 'item')
  let generation = 0
  const change = () => { connection.setState(Object.freeze({ generation: ++generation })); return rearranged }
  const measure = () => { fixture.itemObserver().emit([{ target: item, measurement: 'size' }]); fixture.runFrame(); return rearranged }

  assert.equal(change(), false, 'the items still stand on estimates')
  assert.equal(measure(), false)
  assert.equal(change(), true)
  assert.equal(measure(), true, 'the sizes of the new places belong to the change')
  fixture.scrollport.scrollTop = 140
  fixture.scrollport.dispatch('scroll')
  fixture.runFrame()
  assert.equal(rearranged, false)
  assert.equal(measure(), false)

  assert.equal(connection.mutate('move').ok, true)
  assert.equal(rearranged, true)
  fixture.hide()
  assert.equal(change(), false)
  fixture.show()
  fixture.tellGeometry()
  fixture.runFrame()
  assert.equal(change(), false, 'the items appear again')
  assert.equal(measure(), false)
  assert.equal(change(), true)
  connection.disconnect()
  assert.equal(rearranged, false)
})

for (const [operation, target, stateChanged] of [
  ['mutate', { x: 35, y: 140 }, true],
  ['measure', { x: 15, y: 120 }, true],
  ['setState', { x: 10, y: 130 }, true],
  ['setOverscan', { x: 15, y: 120 }, true],
  ['setViewportInsets', { x: 10, y: 90 }, false],
  ['flush', { x: 15, y: 120 }, true],
  ['scheduled measurement', { x: 15, y: 120 }, true],
  ['scheduled geometry', { x: 10, y: 130 }, false],
  ['scrollTo', { x: 35, y: 140 }, false],
]) {
  test(`virtual ${operation} restores rejected scroll settlement before reporting and can retry`, () => {
    const rejected = failure('virtual-layout-window-mismatch')
    const nextState = Object.freeze({ generation: 1 })
    let reject = false
    let queries = 0
    const fixture = createFixture({
      originY: 100, scrollLeft: 10, scrollTop: 110,
      tryQuery: (state, input) => {
        queries += 1
        return reject && fixture.scrollport.scrollTop !== 110
          ? rejected : success(plan(state, input.viewport))
      },
      tryMutate: () => mutation(nextState, { x: 25, y: 30 }),
      tryMeasure: (_state, batch) => {
        assert.deepEqual(batch.measurements, [5])
        return mutation(nextState, { x: 5, y: 10 })
      },
      tryScrollTarget: () => success({ x: 35, y: 40 }),
    })
    const trace = []
    const connection = createVirtualizer({
      ...fixture.options,
      measure: ({ entry }) => entry.measurement,
      onStateChange: () => trace.push('state'),
      onPlanChange: () => trace.push('plan'),
      onError: (error) => {
        assert.equal(error, rejected.error)
        assert.equal(connection.getState(), beforeState)
        assert.equal(connection.getPlan(), beforePlan)
        assert.deepEqual([fixture.scrollport.scrollLeft, fixture.scrollport.scrollTop], [10, 110])
        trace.push('error')
      },
    })
    const beforeState = connection.getState()
    const beforePlan = connection.getPlan()
    const item = new FakeElement()
    connection.registerItem(item, 'item')
    const queueMeasurement = () => fixture.itemObserver().emit([{ target: item, measurement: 5 }])
    const actions = {
      mutate: () => connection.mutate({ type: 'change' }),
      measure: () => connection.measure([5]),
      setState: () => {
        fixture.surface.originY = 120
        connection.refresh()
        return connection.setState(nextState)
      },
      setOverscan: () => { queueMeasurement(); return connection.setOverscan(10) },
      setViewportInsets: () => connection.setViewportInsets({ top: 20 }),
      flush: () => { queueMeasurement(); return connection.flush() },
      'scheduled measurement': () => { queueMeasurement(); fixture.runFrame() },
      'scheduled geometry': () => {
        fixture.surface.originY = 120
        fixture.geometryObserver().emit([{ target: fixture.surface }])
        fixture.runFrame()
      },
      scrollTo: () => connection.scrollTo('item', 'start'),
    }

    reject = true
    for (let attempt = 0; attempt < 2; attempt += 1) {
      trace.length = 0
      queries = 0
      fixture.resetEvidence()
      const result = actions[operation]()
      if (!operation.startsWith('scheduled')) {
        assert.equal(result.ok, false)
        assert.equal(result.error, rejected.error)
      }
      assert.equal(connection.getState(), beforeState)
      assert.equal(connection.getPlan(), beforePlan)
      assert.deepEqual(fixture.scrollport.writes, [target, { x: 10, y: 110 }])
      assert.deepEqual(trace, ['error'])
      assert.equal(queries, stateChanged ? 2 : 1)
      assert.equal(fixture.pendingFrames(), 0)
    }

    reject = false
    trace.length = 0
    queries = 0
    fixture.resetEvidence()
    const accepted = actions[operation]()
    if (!operation.startsWith('scheduled')) assert.equal(accepted.ok, true)
    assert.deepEqual(fixture.scrollport.writes, [target])
    assert.deepEqual([fixture.scrollport.scrollLeft, fixture.scrollport.scrollTop], [target.x, target.y])
    assert.equal(connection.getState(), stateChanged ? nextState : beforeState)
    assert.notEqual(connection.getPlan(), beforePlan)
    assert.equal(connection.getPlan().generation, stateChanged ? 1 : 0)
    assert.deepEqual(trace, stateChanged ? ['state', 'plan'] : ['plan'])
    assert.equal(queries, stateChanged ? 2 : 1)
    connection.disconnect()
    assert.equal(fixture.pendingFrames(), 0)
    assert.equal(fixture.scrollport.listeners.size, 0)
    assert.deepEqual(fixture.geometryObserver().observed, [])
    assert.deepEqual(fixture.itemObserver().observed, [])
  })
}

for (const phase of ['query rejection', 'invalid viewport', 'query throw', 'reader throw', 'writer throw']) {
  test(`virtual scroll rollback uses custom coordinates after ${phase}, even when onError throws`, () => {
    for (const operation of ['mutate', 'scrollTo']) {
      let broken = false
      const original = new Error(phase)
      const errorCallback = new Error('onError failed')
      const writes = []
      const reported = []
      const fixture = createFixture({
        originY: 100, scrollLeft: -10, scrollTop: 110,
        scrollWidth: 45, clientWidth: 20,
        tryQuery: (state, input) => {
          if (broken && fixture.scrollport.scrollLeft !== -10 && phase === 'query throw') throw original
          if (broken && fixture.scrollport.scrollLeft !== -10 && phase === 'query rejection') return failure('virtual-layout-window-mismatch')
          return success(plan(state, input.viewport))
        },
        tryMutate: () => mutation(Object.freeze({ generation: 1 }), { x: 25, y: 30 }),
        tryScrollTarget: () => success({ x: 35, y: 40 }),
      })
      // Reuse one viewport object to exercise snapshot isolation at the host boundary.
      const viewport = {}
      const connection = createVirtualizer({
        ...fixture.options,
        readViewport: (scrollport) => {
          if (broken && scrollport.scrollLeft !== -10 && phase === 'reader throw') throw original
          return Object.assign(viewport, {
            x: -scrollport.scrollLeft, y: scrollport.scrollTop,
            width: broken && scrollport.scrollLeft !== -10 && phase === 'invalid viewport' ? -1 : 20,
            height: 80,
          })
        },
        writeScroll: (scrollport, point) => {
          writes.push({ ...point })
          // Model normalized RTL coordinates and host-side scroll snapping.
          scrollport.scrollTo({ left: -Math.floor(point.x / 10) * 10, top: point.y })
          if (broken && point.x !== 10 && phase === 'writer throw') throw original
        },
        onError: (error) => {
          reported.push(error.code)
          assert.deepEqual([fixture.scrollport.scrollLeft, fixture.scrollport.scrollTop], [-10, 110])
          assert.equal(connection.getPlan(), beforePlan)
          assert.equal(connection.getState(), beforeState)
          throw errorCallback
        },
      })
      const beforePlan = connection.getPlan()
      const beforeState = connection.getState()
      const run = () => operation === 'mutate'
        ? connection.mutate({ type: 'change' }) : connection.scrollTo('item')
      broken = true
      const reportedFailure = phase === 'query rejection' || phase === 'invalid viewport'
      assert.throws(run, (error) => error === (reportedFailure ? errorCallback : original))
      assert.deepEqual(writes, [{ x: 25, y: 140 }, { x: 10, y: 110 }])
      assert.deepEqual([fixture.scrollport.scrollLeft, fixture.scrollport.scrollTop], [-10, 110])
      assert.equal(connection.getPlan(), beforePlan)
      assert.equal(connection.getState(), beforeState)
      assert.deepEqual(reported, reportedFailure
        ? [phase === 'query rejection' ? 'virtual-layout-window-mismatch' : 'virtual-layout-geometry-invalid']
        : [])

      broken = false
      writes.length = 0
      assert.equal(run().ok, true)
      assert.deepEqual(writes, [{ x: 25, y: 140 }])
      assert.deepEqual(connection.getPlan().viewport, { x: 20, y: 40, width: 20, height: 80 })
      connection.disconnect()
    }
  })
}

test('accepted virtual scroll settlement stays committed when plan publication throws', () => {
  let failPublication = false
  const error = new Error('plan callback failed')
  const nextState = Object.freeze({ generation: 1 })
  const fixture = createFixture({
    tryMutate: () => mutation(nextState, { x: 25, y: 30 }),
  })
  const connection = createVirtualizer({
    ...fixture.options,
    onPlanChange: () => { if (failPublication) throw error },
  })
  failPublication = true
  assert.throws(() => connection.mutate({ type: 'change' }), (thrown) => thrown === error)
  assert.equal(connection.getState(), nextState)
  assert.deepEqual(fixture.scrollport.writes, [{ x: 25, y: 30 }])
  assert.deepEqual(connection.getPlan().viewport, { x: 25, y: 30, width: 100, height: 80 })
  connection.disconnect()
})

function createFixture(options = {}) {
  const scrollport = new FakeScrollport({
    width: options.clientWidth ?? 100,
    height: options.clientHeight ?? 80,
    scrollWidth: options.scrollWidth ?? 500,
    scrollHeight: options.scrollHeight ?? 500,
    scrollLeft: options.scrollLeft ?? 0,
    scrollTop: options.scrollTop ?? 0,
  })
  const surface = new FakeSurface(scrollport, {
    x: options.originX ?? 0,
    y: options.originY ?? 0,
    width: options.surfaceWidth ?? 100,
    height: options.surfaceHeight ?? 500,
  })
  const observers = []
  const frames = new Map()
  let nextFrame = 0
  const state = Object.freeze({ generation: 0 })
  const placementIDs = options.placementIDs ?? ['item']
  const strategy = Object.freeze({
    kind: 'test',
    tryQuery: options.tryQuery ?? ((value, input) =>
      success(plan(value, input.viewport, placementIDs))),
    tryMeasure: options.tryMeasure ?? ((value) => mutation(value)),
    tryMutate: options.tryMutate ?? ((value) => mutation(value)),
    tryScrollTarget: options.tryScrollTarget ?? (() => success({ x: 0, y: 0 })),
  })
  return {
    scrollport,
    surface,
    options: {
      scrollport,
      surface,
      state,
      strategy,
      environment: {
        requestFrame: (callback) => {
          const id = ++nextFrame
          frames.set(id, callback)
          return id
        },
        cancelFrame: (id) => {
          frames.delete(id)
        },
        createResizeObserver: (callback) => {
          const ordinal = observers.length + 1
          if (options.failObserverAt === ordinal) {
            throw new Error('observer construction failure')
          }
          const observer = new FakeResizeObserver(callback)
          observers.push(observer)
          return observer
        },
      },
    },
    geometryObserver: () => observers[0],
    itemObserver: () => observers[1],
    pendingFrames: () => frames.size,
    peekFrame: () => frames.values().next().value ?? null,
    runFrame: () => {
      const first = frames.entries().next().value
      assert.notEqual(first, undefined, 'expected a scheduled frame')
      const [id, callback] = first
      frames.delete(id)
      callback(0)
    },
    resetEvidence: () => {
      scrollport.geometryReads = 0
      surface.geometryReads = 0
      scrollport.writes.length = 0
    },
  }
}

function createDocumentFixture(options = {}) {
  const document = new FakeDocument({
    width: options.width ?? 100,
    height: options.height ?? 80,
    pageX: options.pageX ?? 0,
    pageY: options.pageY ?? 0,
    maximumX: options.maximumX ?? 1_000,
    maximumY: options.maximumY ?? 1_000,
  })
  const surface = new FakeDocumentSurface(document, {
    x: options.surfaceX ?? 0,
    y: options.surfaceY ?? 0,
    width: options.surfaceWidth ?? 100,
    height: options.surfaceHeight ?? 500,
  })
  const observers = []
  const frames = new Map()
  let nextFrame = 0
  const state = Object.freeze({ generation: 0 })
  const placementIDs = options.placementIDs ?? ['item']
  const strategy = Object.freeze({
    kind: 'test',
    tryQuery: options.tryQuery ?? ((value, input) =>
      success(plan(value, input.viewport, placementIDs))),
    tryMeasure: options.tryMeasure ?? ((value) => mutation(value)),
    tryMutate: options.tryMutate ?? ((value) => mutation(value)),
    tryScrollTarget: options.tryScrollTarget ?? (() => success({ x: 0, y: 0 })),
  })
  const environment = {
    requestFrame: (callback) => {
      const id = ++nextFrame
      frames.set(id, callback)
      return id
    },
    cancelFrame: (id) => {
      frames.delete(id)
    },
    createResizeObserver: (callback) => {
      const observer = new FakeResizeObserver(callback)
      observers.push(observer)
      return observer
    },
  }
  return {
    document,
    view: document.defaultView,
    scrollingElement: document.scrollingElement,
    surface,
    options: { scrollport: document, surface, state, strategy, environment },
    geometryObserver: () => observers[0],
    itemObserver: () => observers[1],
    observerCount: () => observers.length,
    pendingFrames: () => frames.size,
    peekFrame: () => frames.values().next().value ?? null,
    runFrame: () => {
      const first = frames.entries().next().value
      assert.notEqual(first, undefined, 'expected a scheduled frame')
      const [id, callback] = first
      frames.delete(id)
      callback(0)
    },
    setPageScroll: (x, y) => {
      document.defaultView.scrollX = x
      document.defaultView.scrollY = y
      document.scrollingElement.scrollLeft = x
      document.scrollingElement.scrollTop = y
    },
    resetEvidence: () => {
      surface.geometryReads = 0
      document.defaultView.writes.length = 0
      document.scrollingElement.rangeReads = 0
    },
  }
}

function createDocumentHostSharedFixture() {
  const document = new FakeDocument({ width: 100, height: 80, maximumY: 100_000 })
  const observers = []
  const frames = new Map()
  let nextFrame = 0
  return {
    document,
    view: document.defaultView,
    surface: (pageY) => new FakeDocumentSurface(document, {
      x: 0, y: pageY, width: 100, height: 500,
    }),
    environment: {
      requestFrame: (callback) => {
        const id = ++nextFrame
        frames.set(id, callback)
        return id
      },
      cancelFrame: (id) => { frames.delete(id) },
      createResizeObserver: (callback) => {
        const observer = new FakeResizeObserver(callback)
        observers.push(observer)
        return observer
      },
    },
    pendingFrames: () => frames.size,
    runFrames: () => {
      const pending = [...frames.values()]
      frames.clear()
      for (const callback of pending) callback(0)
    },
  }
}

function plan(state, localViewport, ids = ['item']) {
  const placements = ids.map((id, index) => {
    const placement = placementFor(id, index, index * 40)
    return Object.freeze({
      ...placement,
      visible: rectanglesIntersect(placement.rect, localViewport),
    })
  })
  const anchorPlacement = placements.find(({ visible }) => visible) ?? null
  return Object.freeze({
    generation: state.generation,
    contentSize: Object.freeze({ width: 100, height: 500 }),
    viewport: Object.freeze({ ...localViewport }),
    renderBounds: Object.freeze({
      x: Math.max(0, localViewport.x),
      y: Math.max(0, localViewport.y),
      width: Math.max(0, localViewport.width),
      height: Math.max(0, localViewport.height),
    }),
    placements: Object.freeze(placements),
    anchor: anchorPlacement === null
      ? null
      : Object.freeze({
          id: anchorPlacement.id,
          viewportOffset: Object.freeze({
            x: anchorPlacement.rect.x - localViewport.x,
            y: anchorPlacement.rect.y - localViewport.y,
          }),
        }),
  })
}

function placementFor(id, index, y) {
  return Object.freeze({
    id,
    index,
    rect: Object.freeze({ x: 0, y, width: 100, height: 40 }),
    visible: true,
  })
}

function viewport(y) {
  return Object.freeze({ x: 0, y, width: 100, height: 80 })
}

function rectanglesIntersect(left, right) {
  return left.x < right.x + right.width
    && right.x < left.x + left.width
    && left.y < right.y + right.height
    && right.y < left.y + left.height
}

function mutation(state, scrollDelta = { x: 0, y: 0 }) {
  return success(Object.freeze({
    state,
    scrollDelta: Object.freeze(scrollDelta),
  }))
}

function success(value) {
  return { ok: true, value }
}

function failure(code) {
  return {
    ok: false,
    error: {
      class: 'transition-rejection',
      code,
      message: code,
    },
  }
}

class FakeEventSource {
  listeners = new Map()
  listenerOptions = new Map()

  addEventListener(type, listener, options) {
    let listeners = this.listeners.get(type)
    if (listeners === undefined) {
      listeners = new Set()
      this.listeners.set(type, listeners)
    }
    listeners.add(listener)
    this.listenerOptions.set(type, options)
  }

  removeEventListener(type, listener) {
    const listeners = this.listeners.get(type)
    listeners?.delete(listener)
    if (listeners?.size === 0) this.listeners.delete(type)
    if (!this.listeners.has(type)) this.listenerOptions.delete(type)
  }

  listenerCount(type) {
    return this.listeners.get(type)?.size ?? 0
  }

  dispatch(type) {
    for (const listener of [...(this.listeners.get(type) ?? [])]) listener()
  }
}

class FakeScrollingElement {
  rangeReads = 0
  scrollLeft = 0
  scrollTop = 0

  constructor(maximumX, maximumY, width, height) {
    this.maximumX = maximumX
    this.maximumY = maximumY
    this.width = width
    this.height = height
  }

  get scrollWidth() {
    this.rangeReads += 1
    return this.maximumX + this.width
  }

  get scrollHeight() {
    this.rangeReads += 1
    return this.maximumY + this.height
  }
}

class FakeWindow extends FakeEventSource {
  writes = []
  scrollX = 0
  scrollY = 0

  constructor(scrollingElement, options) {
    super()
    this.scrollingElement = scrollingElement
    this.innerWidth = options.width
    this.innerHeight = options.height
    this.maximumX = options.maximumX
    this.maximumY = options.maximumY
    this.scrollX = options.pageX
    this.scrollY = options.pageY
    scrollingElement.scrollLeft = options.pageX
    scrollingElement.scrollTop = options.pageY
  }

  scrollTo({ left = this.scrollX, top = this.scrollY, behavior }) {
    this.writes.push({ left, top, behavior })
    this.scrollX = Math.min(Math.max(0, left), this.maximumX)
    this.scrollY = Math.min(Math.max(0, top), this.maximumY)
    this.scrollingElement.scrollLeft = this.scrollX
    this.scrollingElement.scrollTop = this.scrollY
  }
}

class FakeDocument extends FakeEventSource {
  nodeType = 9

  constructor(options = {}) {
    super()
    const width = options.width ?? 100
    const height = options.height ?? 80
    const maximumX = options.maximumX ?? 1_000
    const maximumY = options.maximumY ?? 1_000
    this.documentElement = { clientWidth: width, clientHeight: height }
    this.body = {}
    this.scrollingElement = new FakeScrollingElement(maximumX, maximumY, width, height)
    this.defaultView = new FakeWindow(this.scrollingElement, {
      width,
      height,
      maximumX,
      maximumY,
      pageX: options.pageX ?? 0,
      pageY: options.pageY ?? 0,
    })
  }
}

class FakeDocumentSurface {
  geometryReads = 0

  constructor(document, rect) {
    this.ownerDocument = document
    this.pageX = rect.x
    this.pageY = rect.y
    this.rect = { width: rect.width, height: rect.height }
  }

  getBoundingClientRect() {
    this.geometryReads += 1
    return domRect(
      this.pageX - this.ownerDocument.defaultView.scrollX,
      this.pageY - this.ownerDocument.defaultView.scrollY,
      this.rect.width,
      this.rect.height,
    )
  }
}

class FakeResizeObserver {
  observed = []
  unobserved = []
  disconnected = false

  constructor(callback) {
    this.callback = callback
  }

  observe(element) {
    if (!this.observed.includes(element)) this.observed.push(element)
  }

  unobserve(element) {
    this.unobserved.push(element)
    this.observed = this.observed.filter((candidate) => candidate !== element)
  }

  disconnect() {
    this.disconnected = true
    this.observed = []
  }

  emit(entries) {
    this.callback(entries, this)
  }
}

class FakeElement {
  geometryReads = 0

  constructor(rect = { x: 0, y: 0, width: 100, height: 40 }) {
    this.rect = {
      x: rect.x ?? 0,
      y: rect.y ?? 0,
      width: rect.width,
      height: rect.height,
    }
  }

  getBoundingClientRect() {
    this.geometryReads += 1
    return domRect(this.rect.x, this.rect.y, this.rect.width, this.rect.height)
  }
}

class FakeSurface extends FakeElement {
  constructor(scrollport, rect) {
    super(rect)
    this.scrollport = scrollport
    this.originX = rect.x
    this.originY = rect.y
  }

  getBoundingClientRect() {
    this.geometryReads += 1
    return domRect(
      this.scrollport.rect.x + this.scrollport.clientLeft
        + this.originX - this.scrollport.scrollLeft,
      this.scrollport.rect.y + this.scrollport.clientTop
        + this.originY - this.scrollport.scrollTop,
      this.rect.width,
      this.rect.height,
    )
  }
}

class FakeScrollport extends FakeElement {
  clientLeft = 0
  clientTop = 0
  listeners = new Map()
  listenerOptions = new Map()
  ownerDocument = { defaultView: null }
  writes = []

  constructor(options) {
    super({ x: 0, y: 0, width: options.width, height: options.height })
    this.clientWidth = options.width
    this.clientHeight = options.height
    this.scrollWidth = options.scrollWidth
    this.scrollHeight = options.scrollHeight
    this.scrollLeft = options.scrollLeft
    this.scrollTop = options.scrollTop
  }

  addEventListener(type, listener, options) {
    this.listeners.set(type, listener)
    this.listenerOptions.set(type, options)
  }

  removeEventListener(type, listener) {
    if (this.listeners.get(type) === listener) this.listeners.delete(type)
    this.listenerOptions.delete(type)
  }

  dispatch(type, event) {
    this.listeners.get(type)?.(event)
  }

  scrollTo({ left, top }) {
    this.scrollLeft = left
    this.scrollTop = top
    this.writes.push({ x: left, y: top })
  }
}

function domRect(x, y, width, height) {
  return {
    x,
    y,
    top: y,
    right: x + width,
    bottom: y + height,
    left: x,
    width,
    height,
  }
}
