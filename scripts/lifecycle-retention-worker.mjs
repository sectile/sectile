import assert from 'node:assert/strict'
import { getHeapStatistics } from 'node:v8'
import { setImmediate } from 'node:timers/promises'
import { Window } from '../packages/dom/node_modules/happy-dom/lib/index.js'
import { createFacadeConnection } from '../packages/core/dist/adapter-runtime.js'
import { unwrap } from '../packages/core/dist/result.js'
import { createCheckbox as createDOMCheckbox } from '../packages/dom/dist/checkbox.js'
import { createForm } from '../packages/dom/dist/form/form.js'
import {
  createPositionEngine,
  readPositionSourceRegistryDiagnostics,
} from '../packages/dom/dist/overlay/position/engine.js'
import { connectPasswordField } from '../packages/dom/dist/password-field.js'
import { createTooltip } from '../packages/dom/dist/tooltip.js'
import { createVirtualizer } from '../packages/dom/dist/virtual.js'
import {
  createVirtualCollection,
  createVirtualCollectionPatch,
  updateVirtualCollection,
} from '../packages/virtual/dist/collection.js'
import { createCheckbox as createTerminalCheckbox } from '../packages/terminal/dist/checkbox.js'

if (typeof globalThis.gc !== 'function') throw new Error('Lifecycle retention requires --expose-gc.')

const window = new Window({ url: 'https://sectile.dev/' })
Object.assign(globalThis, {
  FormData: window.FormData,
  HTMLElement: window.HTMLElement,
  Node: window.Node,
})
const resources = installResourceCounters(window)
const workload = process.env['SECTILE_LIFECYCLE_WORKLOAD'] ?? 'all'
const heapCheck = workload !== 'position-resources'
const batchCount = heapCheck ? 12 : 3
const warmupBatches = heapCheck ? 2 : 0
const measuredBatches = heapCheck ? batchCount - warmupBatches : 0
const baselineListeners = resources.activeListeners()
const baselineRegistry = readPositionSourceRegistryDiagnostics()
const samples = []
const virtualState = Object.freeze({ generation: 0 })
const virtualStrategy = Object.freeze({
  kind: 'lifecycle-virtual',
  tryQuery: (state, { viewport }) => ({
    ok: true,
    value: Object.freeze({
      generation: state.generation,
      contentSize: Object.freeze({ width: 1, height: 1 }),
      viewport,
      renderBounds: Object.freeze({
        x: Math.max(0, viewport.x),
        y: Math.max(0, viewport.y),
        width: viewport.width,
        height: viewport.height,
      }),
      placements: Object.freeze([]),
      anchor: null,
    }),
  }),
  tryMeasure: (state) => ({
    ok: true,
    value: Object.freeze({ state, scrollDelta: Object.freeze({ x: 0, y: 0 }) }),
  }),
  tryMutate: (state) => ({
    ok: true,
    value: Object.freeze({ state, scrollDelta: Object.freeze({ x: 0, y: 0 }) }),
  }),
  tryScrollTarget: () => ({ ok: true, value: Object.freeze({ x: 0, y: 0 }) }),
})

for (let batch = 0; batch < batchCount; batch += 1) {
  runBatch(window, resources, baselineListeners, baselineRegistry, 1_000)
  window.document.body.replaceChildren()
  // What a batch put off to the end of its turn is work to do, not memory that is kept.
  await setImmediate()
  forceGC()
  if (heapCheck && batch >= warmupBatches) samples.push(getHeapStatistics().used_heap_size)
}

const early = heapCheck ? median(samples.slice(0, 3)) : null
const late = heapCheck ? median(samples.slice(-3)) : null
const noise = heapCheck ? relativeMAD(samples.slice(0, 3)) : null
const band = noise === null ? null : Math.max(0.05, noise * 3)
if (early !== null && late !== null && band !== null) {
  assert.ok(late <= early * (1 + band), `lifecycle retained heap grew ${late - early} bytes beyond ${(band * 100).toFixed(2)}%`)
}
const collectionTokens = workload === 'all' ? await verifyCollectionTokenRetention() : null
window.close()
process.stdout.write(`${JSON.stringify({ workload, cyclesPerBatch: 1_000, batchCount, warmupBatches, measuredBatches, heapCheck, earlyMedian: early, lateMedian: late, relativeMAD: noise, band, collectionTokens })}\n`)

async function verifyCollectionTokenRetention() {
  const tokens = []
  const retired = []
  const pending = []
  const generations = 200
  const getID = (item) => item.id
  function prepare() {
    for (let generation = 0; generation < generations; generation += 1) {
      const previous = createVirtualCollection(Array.from({ length: 1_000 }, (_, id) => ({ id })), getID)
      const token = createVirtualCollectionPatch(previous, {
        items: previous.items.slice(), index: 0, deleteCount: 0, inserted: [], valueChange: { index: 0, count: 1 },
      })
      const next = updateVirtualCollection(previous, token)
      tokens.push(token)
      retired.push(new WeakRef(previous), new WeakRef(previous.items))
      pending.push(new WeakRef(next), new WeakRef(next.items))
    }
  }
  prepare()
  await collect()
  const retiredCollected = countCollected(retired)
  assert.equal(retiredCollected, retired.length, 'Retained patch tokens must not retain previous projections or arrays.')
  tokens.length = 0
  await collect()
  const pendingCollected = countCollected(pending)
  assert.equal(pendingCollected, pending.length, 'Released patch tokens must release pending projections and arrays.')
  return { generations, retiredReferences: retired.length, retiredCollected, pendingReferences: pending.length, pendingCollected }
}

async function collect() {
  await setImmediate()
  for (let round = 0; round < 3; round += 1) { forceGC(); await setImmediate() }
}

function countCollected(references) {
  return references.filter((reference) => reference.deref() === undefined).length
}

function runBatch(view, resources, baselineListeners, baselineRegistry, count) {
  const document = view.document
  for (let index = 0; index < count; index += 1) {
    if (workload === 'all' || workload === 'facade') {
      const facade = unwrap(createFacadeConnection({}, (options) => {
      let state = 0
      return { ok: true, value: {
        getSnapshot: () => ({ state }),
        handleEvent: () => { state += 1; options.onUpdate?.(); return true },
        disconnect() {},
      } }
    }))
      const unsubscribe = facade.subscribe(() => {})
      facade.send('toggle')
      unsubscribe()
      facade.destroy()
    }

    if (workload === 'all' || workload === 'controls') {
      const checkboxElement = document.createElement('button')
      const checkbox = createDOMCheckbox({ element: checkboxElement })
      checkbox.destroy()
      // A password field listens on its form, on the window and on itself.
      const formElement = document.createElement('form')
      const input = document.createElement('input')
      formElement.append(input)
      document.body.append(formElement)
      connectPasswordField({ input }).disconnect()
      // A tooltip that a pointer waits for holds a timer, and an open one listens on the document.
      const trigger = document.createElement('button')
      const root = document.createElement('div')
      document.body.append(trigger, root)
      const tooltip = createTooltip({ root, trigger, position: false, openDelay: 500 })
      trigger.dispatchEvent(new view.PointerEvent('pointerenter', { pointerType: 'mouse' }))
      if (index === 0) assert.ok(resources.pendingTimers() > 0, 'The tooltip of the lifecycle gate does not wait for the pointer.')
      tooltip.destroy()
      createTooltip({ root, trigger, position: false, defaultOpen: true }).destroy()
      for (const element of [formElement, trigger, root]) element.remove()
      const terminal = createTerminalCheckbox()
      terminal.send('toggle')
      terminal.destroy()
    }

    if (workload === 'all' || workload === 'form') {
      const formElement = document.createElement('form')
      const input = document.createElement('input')
      formElement.append(input)
      const form = createForm({ form: formElement, participants: [{ id: 'field', element: input }] })
      const unsubscribeField = form.subscribeField('field', (field) => field?.dirty ?? false, () => {})
      form.setFieldMeta('field', { dirty: true })
      unsubscribeField()
      form.destroy()
      assert.equal(form.setFieldMeta('field', { dirty: false }), false)
    }

    if (workload === 'all' || workload === 'virtual') {
      const scrollport = document.createElement('div')
      const surface = document.createElement('div')
      const frame = document.createElement('div')
      const item = document.createElement('div')
      scrollport.append(frame, surface)
      surface.append(item)
      const virtualizer = createVirtualizer({
        scrollport,
        surface,
        state: virtualState,
        strategy: virtualStrategy,
        measure: () => null,
      })
      const unregisterFrame = virtualizer.registerFrame(frame)
      const unregisterItem = virtualizer.registerItem(item, 'item')
      virtualizer.refresh()
      virtualizer.disconnect()
      virtualizer.disconnect()
      unregisterFrame()
      unregisterItem()
    }

    if (workload === 'all' || workload === 'position-resources') {
      const reference = document.createElement('button')
      const root = document.createElement('div')
      // Happy DOM retains computed-style getter allocations for connected nodes.
      // Heap retention therefore uses detached nodes, while a separate workload
      // exercises connected ancestor discovery and verifies every resource count.
      if (workload === 'position-resources') document.body.append(reference, root)
      const position = createPositionEngine({ root, reference })
      position.connect()
      position.disconnect()
      reference.remove()
      root.remove()
    }
  }
  if (workload === 'all' || workload === 'position-resources') {
    view.dispatchEvent(new view.Event('scroll'))
    view.dispatchEvent(new view.Event('resize'))
    document.body.dispatchEvent(new view.Event('scroll'))
    document.documentElement.dispatchEvent(new view.Event('scroll'))
  }
  assert.equal(resources.activeListeners(), baselineListeners)
  assert.equal(resources.activeObservers(), 0)
  assert.equal(resources.pendingFrames(), 0)
  assert.equal(resources.pendingTimers(), 0)
  assert.deepEqual(readPositionSourceRegistryDiagnostics(), baselineRegistry)
}

function installResourceCounters(view) {
  const listeners = new WeakMap()
  let activeListeners = 0
  const forget = (target, key, listener) => {
    if (listeners.get(target)?.get(key)?.delete(listener) === true) activeListeners -= 1
  }
  // A listener in the capture phase is another one than the same function in the bubble phase.
  const keyOf = (type, options) => `${type} ${typeof options === 'object' && options !== null ? options.capture === true : options === true}`
  const count = (prototype) => {
    const add = prototype.addEventListener
    const remove = prototype.removeEventListener
    prototype.addEventListener = function (type, listener, options) {
      const signal = options?.signal
      if (listener !== null && listener !== undefined && signal?.aborted !== true) {
        const key = keyOf(type, options)
        let byKey = listeners.get(this)
        if (byKey === undefined) { byKey = new Map(); listeners.set(this, byKey) }
        const active = byKey.get(key) ?? new Set()
        if (!active.has(listener)) { active.add(listener); activeListeners += 1 }
        byKey.set(key, active)
        const target = this
        signal?.addEventListener('abort', () => { forget(target, key, listener) }, { once: true })
        if (options?.once === true) {
          add.call(this, type, function once() { remove.call(target, type, once, options); forget(target, key, listener) }, options)
        }
      }
      return add.call(this, type, listener, options)
    }
    prototype.removeEventListener = function (type, listener, options) {
      forget(this, keyOf(type, options), listener)
      return remove.call(this, type, listener, options)
    }
  }
  // Elements, the document and the window need not inherit from the EventTarget that the window exposes. Each one is
  // counted at the prototype that its methods come from.
  const targets = [view.document.createElement('div'), view.document, view]
  const owners = new Set(targets.map((target) => {
    let owner = target
    while (!Object.hasOwn(owner, 'addEventListener')) owner = Object.getPrototypeOf(owner)
    return owner
  }))
  for (const owner of owners) count(owner)
  // A counter that counts nothing passes every leak, so it proves itself before the workloads run.
  for (const target of targets) {
    const listener = () => undefined
    target.addEventListener('scroll', listener)
    assert.equal(activeListeners, 1, 'The lifecycle gate does not see a listener that is added.')
    target.removeEventListener('scroll', listener)
    assert.equal(activeListeners, 0, 'The lifecycle gate does not see a listener that is removed.')
  }
  let activeObservers = 0
  class Observer {
    active = true
    constructor() { activeObservers += 1 }
    observe() {}
    unobserve() {}
    disconnect() { if (!this.active) return; this.active = false; activeObservers -= 1 }
  }
  view.ResizeObserver = Observer
  view.IntersectionObserver = Observer
  const { MutationObserver } = view
  view.MutationObserver = class extends MutationObserver {
    active = false
    observe(...input) { if (!this.active) { this.active = true; activeObservers += 1 } super.observe(...input) }
    disconnect() { if (this.active) { this.active = false; activeObservers -= 1 } super.disconnect() }
  }
  const timers = new Set()
  for (const owner of [globalThis, view]) {
    const { setTimeout, clearTimeout } = owner
    owner.setTimeout = (callback, delay, ...input) => {
      const timer = setTimeout.call(owner, () => { timers.delete(timer); callback(...input) }, delay)
      timers.add(timer)
      return timer
    }
    owner.clearTimeout = (timer) => { timers.delete(timer); clearTimeout.call(owner, timer) }
  }
  let frameSequence = 0
  const frames = new Map()
  view.requestAnimationFrame = (callback) => { const id = ++frameSequence; frames.set(id, callback); return id }
  view.cancelAnimationFrame = (id) => { frames.delete(id) }
  return {
    activeListeners: () => activeListeners,
    activeObservers: () => activeObservers,
    pendingFrames: () => frames.size,
    pendingTimers: () => timers.size,
  }
}

function forceGC() { for (let index = 0; index < 4; index += 1) globalThis.gc() }
function median(values) { const sorted = [...values].sort((a, b) => a - b); return sorted[Math.floor(sorted.length / 2)] }
function relativeMAD(values) {
  const center = median(values)
  if (center === 0) return 0
  return median(values.map((value) => Math.abs(value - center))) / center
}
