import assert from 'node:assert/strict'
import test from 'node:test'
import { createTestWindow } from './happy-dom.mjs'

const browserWindow = createTestWindow({ url: 'https://sectile.dev/' })

class FakeResizeObserver {
  static observers = new Set()

  constructor(callback) {
    this.callback = callback
    this.elements = new Set()
    FakeResizeObserver.observers.add(this)
  }

  observe(element) { this.elements.add(element) }
  unobserve(element) { this.elements.delete(element) }
  disconnect() { this.elements.clear() }

  static notify(element) {
    for (const observer of FakeResizeObserver.observers) {
      if (observer.elements.has(element)) {
        observer.callback([{ target: element }], observer)
      }
    }
  }
}

browserWindow.ResizeObserver = FakeResizeObserver
Object.assign(globalThis, {
  window: browserWindow,
  document: browserWindow.document,
  Node: browserWindow.Node,
  Element: browserWindow.Element,
  HTMLElement: browserWindow.HTMLElement,
  SVGElement: browserWindow.SVGElement,
  MutationObserver: browserWindow.MutationObserver,
})

const { createApp, createSSRApp, effectScope, h, nextTick, reactive, ref, shallowRef, watch } = await import('vue')
const { renderToString } = await import('@vue/server-renderer')
const { VirtualGrid } = await import('../.verification-dist/virtual/virtual-grid.js')
const { VirtualList } = await import('../.verification-dist/virtual-list.js')
const { VirtualMasonry } = await import('../.verification-dist/virtual/virtual-masonry.js')
const { VirtualSpatial } = await import('../.verification-dist/virtual/virtual-spatial.js')
const { VirtualizerFooter, VirtualizerHeader, VirtualizerRoot, VirtualizerSurface, useVirtualizer } = await import('../.verification-dist/virtual-core.js')

test('high-level projection mounts one shared projector and no per-placement VirtualizerItem instances', async () => {
  const heightDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientHeight')
  const widthDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth')
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get() { return 100 } })
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get() { return 200 } })
  const host = document.createElement('div')
  document.body.append(host)
  const componentMounts = new Map()
  const items = Object.freeze(Array.from(
    { length: 64 },
    (_unused, id) => Object.freeze({ id, label: `Item ${id}` }),
  ))
  const grid = ref()
  const app = createApp({
    render: () => h(VirtualGrid, {
      ref: grid,
      items,
      getId: (value) => value.id,
      sizePolicy: { kind: 'fixed', extent: 20 },
      lanePolicy: { kind: 'fixed', count: 4 },
      initialViewport: { x: 0, y: 0, width: 200, height: 100 },
      overscan: 0,
    }, {
      item: ({ id }) => String(id),
    }),
  })
  app.mixin({
    beforeCreate() {
      const name = this.$options.name
      if (typeof name === 'string' && name.startsWith('SectileVirtual')) {
        componentMounts.set(name, (componentMounts.get(name) ?? 0) + 1)
      }
    },
  })

  try {
    app.mount(host)
    await settle()
    assert.equal(componentMounts.get('SectileVirtualizerItem') ?? 0, 0)
    assert.equal(componentMounts.get('SectileVirtualCollectionProjection') ?? 0, 1)
    assert.ok(host.querySelectorAll('[data-virtual-layout="virtual-grid"][data-part="item"]').length > 1)
    assert.equal(grid.value.plan?.placements[0]?.id, 0)
  } finally {
    app.unmount()
    host.remove()
    if (heightDescriptor === undefined) delete HTMLElement.prototype.clientHeight
    else Object.defineProperty(HTMLElement.prototype, 'clientHeight', heightDescriptor)
    if (widthDescriptor === undefined) delete HTMLElement.prototype.clientWidth
    else Object.defineProperty(HTMLElement.prototype, 'clientWidth', widthDescriptor)
  }
})

test('VirtualList public expose preserves scrollport and surface refs', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  const list = ref()
  const app = createApp({
    render: () => h(VirtualList, {
      ref: list,
      items: [{ id: 'row-0', label: 'Row 0' }],
      getId: (value) => value.id,
      sizePolicy: { kind: 'fixed', extent: 20 },
      initialViewport: { x: 0, y: 0, width: 120, height: 80 },
    }, {
      item: ({ value }) => value.label,
    }),
  })

  try {
    app.mount(host)
    await settle()
    const root = host.querySelector('[data-virtual-layout="virtual-list"][data-part="root"]')
    const surface = root.querySelector('[data-part="surface"]')
    assert.equal(list.value.scrollport.value, root)
    assert.equal(list.value.surface.value, surface)
  } finally {
    app.unmount()
    host.remove()
  }
})

test('high-level virtual collections forward physical scrollport targets without nested scrolling', async () => {
  const heightDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientHeight')
  const widthDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth')
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get() { return 80 } })
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get() { return 120 } })
  const host = document.createElement('div')
  const external = document.createElement('div')
  document.body.append(host, external)
  const target = shallowRef(document)
  const list = ref()
  const grid = ref()
  const masonry = ref()
  const spatial = ref()
  const items = Object.freeze([{ id: 'item' }])
  const common = {
    items,
    getId: (value) => value.id,
    overscan: 0,
    initialViewport: { x: 0, y: 0, width: 120, height: 80 },
  }
  const app = createApp({
    render: () => h('div', [
      h(VirtualList, {
        ...common,
        ref: list,
        scrollport: target.value,
        sizePolicy: { kind: 'fixed', extent: 20 },
        style: { minHeight: '1px' },
      }, { item: ({ id }) => id }),
      h(VirtualGrid, {
        ...common,
        ref: grid,
        scrollport: target.value,
        sizePolicy: { kind: 'fixed', extent: 20 },
        lanePolicy: { kind: 'fixed', count: 1 },
      }, { item: ({ id }) => id }),
      h(VirtualMasonry, {
        ...common,
        ref: masonry,
        scrollport: target.value,
        sizePolicy: { kind: 'fixed', extent: 20 },
        lanePolicy: { kind: 'fixed', count: 1 },
      }, { item: ({ id }) => id }),
      h(VirtualSpatial, {
        ...common,
        ref: spatial,
        scrollport: target.value,
        getRect: () => ({ x: 0, y: 0, width: 20, height: 20 }),
        sizeOwnership: 'declared',
      }, { item: ({ id }) => id }),
    ]),
  })

  try {
    app.mount(host)
    await settle()
    const roots = [...host.querySelectorAll('[data-virtual-layout][data-part="root"]')]
    const surfaces = roots.map((root) => root.querySelector('[data-part="surface"]'))
    assert.equal(roots.length, 4)
    for (const exposed of [list, grid, masonry, spatial]) {
      assert.equal(exposed.value.scrollport.value, document)
    }
    for (const root of roots) assert.equal(root.style.overflow, '')
    assert.equal(roots[0].style.minHeight, '1px')

    target.value = external
    await settle()
    for (const exposed of [list, grid, masonry, spatial]) {
      assert.equal(exposed.value.scrollport.value, external)
    }
    for (const root of roots) assert.equal(root.style.overflow, '')

    target.value = null
    await settle()
    for (const exposed of [list, grid, masonry, spatial]) {
      assert.equal(exposed.value.scrollport.value, null)
      assert.equal(exposed.value.flush().error.code, 'virtualizer-not-connected')
    }

    target.value = 'root'
    await settle()
    for (let index = 0; index < roots.length; index += 1) {
      const exposed = [list, grid, masonry, spatial][index]
      assert.equal(exposed.value.scrollport.value, roots[index])
      assert.equal(host.querySelectorAll('[data-virtual-layout][data-part="root"]')[index], roots[index])
      assert.equal(roots[index].querySelector('[data-part="surface"]'), surfaces[index])
    }
    for (const root of roots) assert.equal(root.style.overflow, 'auto')
    assert.equal(roots[0].style.minHeight, '1px')
  } finally {
    app.unmount()
    host.remove()
    external.remove()
    if (heightDescriptor === undefined) delete HTMLElement.prototype.clientHeight
    else Object.defineProperty(HTMLElement.prototype, 'clientHeight', heightDescriptor)
    if (widthDescriptor === undefined) delete HTMLElement.prototype.clientWidth
    else Object.defineProperty(HTMLElement.prototype, 'clientWidth', widthDescriptor)
  }
})

test('high-level virtual collections share SSR scrollport defaults and caller style precedence', async () => {
  const components = [VirtualList, VirtualGrid, VirtualMasonry, VirtualSpatial]
  const targets = [undefined, 'root', 'document', document, document.createElement('div'), null]
  const styles = [undefined, { overflow: 'hidden', height: '100px' },
    'overflow: hidden; height: 100px', [{ overflow: 'scroll' }, { overflow: 'hidden', height: '100px' }]]
  for (const component of components) {
    for (const target of targets) {
      for (const style of styles) {
        const html = await renderToString(h(component, {
          items: [{ id: 'item' }], getId: (item) => item.id,
          sizePolicy: { kind: 'fixed', extent: 20 }, lanePolicy: { kind: 'fixed', count: 1 },
          initialViewport: { x: 0, y: 0, width: 120, height: 80 },
          getRect: () => ({ x: 0, y: 0, width: 20, height: 20 }),
          ...(component === VirtualSpatial ? { sizeOwnership: 'declared' } : {}),
          ...(target === undefined ? {} : { scrollport: target }), style,
        }))
        const host = document.createElement('div')
        host.innerHTML = html
        const root = host.querySelector('[data-virtual-layout][data-part="root"]')
        const expected = style === undefined
          ? target === undefined || target === 'root' ? 'auto' : ''
          : 'hidden'
        assert.equal(root.style.overflow, expected, `${component.name}: ${String(target)}`)
        assert.equal(root.style.height, style === undefined ? '' : '100px')
      }
    }
  }
})

test('named virtual roots are regions and own scrollports are Tab stops', async () => {
  const base = { items: [{ id: 'item' }], getId: (item) => item.id, sizePolicy: { kind: 'fixed', extent: 20 },
    lanePolicy: { kind: 'fixed', count: 1 }, initialViewport: { x: 0, y: 0, width: 120, height: 80 } }
  const root = async (props) => {
    const host = document.createElement('div')
    host.innerHTML = await renderToString(h(VirtualList, { ...base, ...props }))
    const element = host.querySelector('[data-part="root"]')
    return [element.getAttribute('role'), element.getAttribute('tabindex')]
  }
  assert.deepEqual(await root({}), [null, null])
  assert.deepEqual(await root({ 'aria-label': 'Results' }), ['region', '0'])
  assert.deepEqual(await root({ 'aria-labelledby': 'heading', scrollport: 'document' }), ['region', null])
  assert.deepEqual(await root({ 'aria-label': 'Results', tabindex: -1 }), ['region', '-1'])
  assert.deepEqual(await root({ 'aria-label': 'Results', role: 'feed' }), ['feed', null])
  assert.deepEqual(await root({ 'aria-label': 'Results', as: 'ul' }), [null, null])
  assert.deepEqual(await root({ 'aria-label': ' ' }), [null, null])
})

test('deferred spatial, list, and grid initialization preserves the hydrated shell', async () => {
  const width = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth')
  const height = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientHeight')
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 200 })
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => 100 })
  try {
    for (const component of [VirtualSpatial, VirtualList, VirtualGrid]) {
      const items = Array.from({ length: 1_000 }, (_, id) => ({ id }))
      const exposed = ref()
      const calls = { id: 0, extent: 0, zIndex: 0, item: 0, empty: 0 }
      const getId = (value) => { calls.id += 1; return value.id }
      const getRect = (_value, index) => {
        calls.extent += 1
        return { x: 0, y: index * 20, width: 20, height: 20 }
      }
      const estimate = () => { calls.extent += 1; return 20 }
      const getZIndex = () => { calls.zIndex += 1; return 0 }
      const fixture = (overrides = {}) => ({
        render: () => h(component, {
          ref: exposed, items, getId, deferInitialLayout: true, overscan: 0,
          ...(component === VirtualSpatial ? { getRect, getZIndex, sizeOwnership: 'declared' }
            : { sizePolicy: { kind: 'estimated', estimate }, lanePolicy: { kind: 'fixed', count: 1 } }),
          ...overrides,
        }, {
          header: () => 'Header',
          footer: () => 'Footer',
          empty: () => { calls.empty += 1; return 'Empty' },
          item: ({ id }) => { calls.item += 1; return String(id) },
        }),
      })
      const html = await renderToString(createSSRApp(fixture()))
      assert.deepEqual(calls, { id: 0, extent: 0, zIndex: 0, item: 0, empty: 0 })
      assert.match(html, /data-phase="bootstrap"/u)
      assert.match(html, /Header.*data-part="surface".*Footer/su)

      const host = document.createElement('div')
      host.innerHTML = html
      document.body.append(host)
      const root = host.firstElementChild
      const surface = host.querySelector('[data-part="surface"]')
      const warnings = []
      const app = createSSRApp(fixture())
      app.config.warnHandler = (message) => warnings.push(message)
      try {
        app.mount(host)
        await settle()
        assert.equal(host.firstElementChild, root)
        assert.equal(host.querySelector('[data-part="surface"]'), surface)
        assert.equal(calls.id, items.length)
        assert.ok(calls.extent >= items.length)
        assert.equal(calls.zIndex, component === VirtualSpatial ? items.length : 0)
        assert.ok(calls.item > 0)
        assert.equal(calls.empty, 0)
        assert.deepEqual(warnings, [])
        assert.equal(exposed.value.phase, 'ready')
        assert.equal(exposed.value.scrollToID(90).ok, true)
      } finally {
        app.unmount()
        host.remove()
      }

      calls.id = calls.extent = calls.zIndex = calls.item = 0
      const eager = await renderToString(createSSRApp(fixture({ deferInitialLayout: false })))
      assert.match(eager, /data-phase="ready"/u)
      assert.equal(calls.id, items.length)
      assert.equal(calls.extent, items.length)
      assert.equal(calls.zIndex, component === VirtualSpatial ? items.length : 0)
      assert.equal(calls.item, 0)

      const empty = await renderToString(createSSRApp(fixture({ items: [] })))
      assert.match(empty, /data-phase="empty"[^]*Empty/u)

      calls.id = calls.item = 0
      const viewport = { x: 0, y: 0, width: 200, height: 100 }
      await renderToString(createSSRApp(fixture({ initialViewport: viewport })))
      assert.equal(calls.id, items.length)
      assert.ok(calls.item > 0)
      if (component !== VirtualSpatial) {
        calls.id = calls.item = 0
        const measured = await renderToString(createSSRApp(fixture({ sizePolicy: { kind: 'measured' } })))
        assert.match(measured, /data-phase="bootstrap"/u)
        assert.equal(calls.id, items.length)
        assert.equal(calls.item, 1)
      }
    }
  } finally {
    if (width === undefined) delete HTMLElement.prototype.clientWidth
    else Object.defineProperty(HTMLElement.prototype, 'clientWidth', width)
    if (height === undefined) delete HTMLElement.prototype.clientHeight
    else Object.defineProperty(HTMLElement.prototype, 'clientHeight', height)
  }
})

test('Spatial validates deferred item IDs at mount and eager item IDs during SSR', async () => {
  const fixture = (deferInitialLayout) => ({
    render: () => h(VirtualSpatial, {
      items: ['duplicate', 'duplicate'],
      getId: (value) => value,
      getRect: () => ({ x: 0, y: 0, width: 20, height: 20 }),
      sizeOwnership: 'declared',
      deferInitialLayout,
    }),
  })
  const eager = createSSRApp(fixture(false))
  eager.config.warnHandler = () => {}
  await assert.rejects(renderToString(eager), /identities must be unique/u)

  const host = document.createElement('div')
  host.innerHTML = await renderToString(createSSRApp(fixture(true)))
  document.body.append(host)
  const app = createSSRApp(fixture(true))
  const errors = []
  app.config.errorHandler = (error) => errors.push(error.message)
  try {
    app.mount(host)
    await settle()
    assert.equal(errors.length, 1)
    assert.match(errors[0], /identities must be unique/u)
  } finally {
    app.unmount()
    host.remove()
  }
})

test('Masonry hydrates without a seeded viewport and preserves its layout through zero width', async () => {
  const width = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth')
  const height = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientHeight')
  let physicalWidth = 0
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => physicalWidth })
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => 100 })
  const items = [{ id: 'a' }, { id: 'b' }]
  const exposed = ref()
  const errors = []
  const contentWidths = []
  const fixture = { render: () => h(VirtualMasonry, {
    ref: exposed, items, getId: (value) => value.id,
    sizePolicy: { kind: 'fixed', extent: 20 },
    lanePolicy: { kind: 'fixed', count: 2, gap: 12 },
    onPlanChange: ({ contentSize }) => contentWidths.push(contentSize.width),
    onError: (error) => errors.push(error.code),
  }, { item: ({ id }) => id }) }
  const host = document.createElement('div')
  const app = createSSRApp(fixture)
  let mounted = false
  try {
    host.innerHTML = await renderToString(createSSRApp(fixture))
    document.body.append(host)
    const root = host.firstElementChild
    const surface = host.querySelector('[data-part="surface"]')
    assert.equal(root?.getAttribute('data-phase'), 'bootstrap')
    app.mount(host)
    mounted = true
    await settle()
    assert.equal(exposed.value.plan, null)
    assert.deepEqual(contentWidths, [])
    assert.equal(exposed.value.scrollToID('a').error.code, 'virtualizer-not-connected')
    assert.equal(host.querySelectorAll('[data-part="item"]').length, 0)

    physicalWidth = 160
    exposed.value.refresh()
    await new Promise(resolve => browserWindow.requestAnimationFrame(resolve))
    await settle()
    assert.equal(host.firstElementChild, root)
    assert.equal(host.querySelector('[data-part="surface"]'), surface)
    assert.equal(exposed.value.phase, 'ready')
    assert.equal(exposed.value.state.laneExtent, 74)
    assert.deepEqual(contentWidths, [160])
    assert.equal(host.querySelectorAll('[data-part="item"]').length, 2)

    for (const nextWidth of [0, 12, 200]) {
      physicalWidth = nextWidth
      exposed.value.refresh()
      assert.equal(exposed.value.flush().ok, true)
      await settle()
      assert.equal(exposed.value.state.laneExtent, nextWidth === 200 ? 94 : 74)
    }
    assert.deepEqual(errors, [])
  } finally {
    if (mounted) app.unmount()
    host.remove()
    if (width === undefined) delete HTMLElement.prototype.clientWidth
    else Object.defineProperty(HTMLElement.prototype, 'clientWidth', width)
    if (height === undefined) delete HTMLElement.prototype.clientHeight
    else Object.defineProperty(HTMLElement.prototype, 'clientHeight', height)
  }
})

test('high-level virtual host refs accept elements independently of the ambient constructor', async (t) => {
  const HostElement = globalThis.HTMLElement
  const descriptors = Object.fromEntries(['clientHeight', 'clientWidth', 'getBoundingClientRect']
    .map((key) => [key, Object.getOwnPropertyDescriptor(HostElement.prototype, key)]))
  Object.defineProperty(HostElement.prototype, 'clientHeight', { configurable: true, get: () => 80 })
  Object.defineProperty(HostElement.prototype, 'clientWidth', { configurable: true, get: () => 120 })
  Object.defineProperty(HostElement.prototype, 'getBoundingClientRect', {
    configurable: true, writable: true, value() {
      return { x: 0, y: 0, top: 0, left: 0, right: 120, bottom: 35,
        width: 120, height: 35, toJSON() {} }
    },
  })
  // Emulator windows share constructors; make the mismatch explicit rather than
  // mistaking a second emulator document for a native cross-realm witness.
  globalThis.HTMLElement = class AmbientElement extends HostElement {}
  try {
    for (const component of [VirtualList, VirtualGrid, VirtualMasonry, VirtualSpatial]) {
      const policies = component === VirtualSpatial ? ['mounted', 'declared'] : ['fixed', 'estimated', 'measured']
      for (const policy of policies) await t.test(`${component.name}: ${policy}`, async () => {
        const host = document.createElement('div')
        document.body.append(host)
        const exposed = ref()
        const activeBefore = [...FakeResizeObserver.observers].filter((observer) => observer.elements.size > 0).length
        const app = createApp({ render: () => h(component, {
          ref: exposed, items: [{ id: 'item' }], getId: (item) => item.id,
          sizePolicy: policy === 'measured' ? { kind: policy }
            : policy === 'estimated' ? { kind: policy, estimate: 20 } : { kind: 'fixed', extent: 20 },
          lanePolicy: { kind: 'fixed', count: 1 }, sizeOwnership: policy,
          getRect: () => ({ x: 7, y: 9, width: 20, height: 20 }),
          initialViewport: { x: 0, y: 0, width: 120, height: 80 }, overscan: 0,
        }, { item: ({ id }) => id }) })
        try {
          app.mount(host)
          await settle()
          await settle()
          assert.equal(exposed.value.phase, 'ready')
          const item = host.querySelector('[data-part="item"]')
          assert.ok(item !== null)
          assert.equal(item instanceof globalThis.HTMLElement, false)
          const measures = policy === 'measured' || policy === 'estimated' || policy === 'mounted'
          assert.equal([...FakeResizeObserver.observers].some((observer) => observer.elements.has(item)), measures)
          item.getBoundingClientRect = () => ({ x: 0, y: 0, top: 0, left: 0,
            right: 50, bottom: 45, width: 50, height: 45, toJSON() {} })
          FakeResizeObserver.notify(item)
          assert.equal(exposed.value.flush().ok, true)
          await settle()
          if (component === VirtualSpatial) {
            const rect = exposed.value.state.items.at(0).rect
            assert.deepEqual(rect, { x: 7, y: 9, width: measures ? 50 : 20, height: measures ? 45 : 20 })
          } else {
            const extents = component === VirtualGrid ? exposed.value.state.rows : exposed.value.state.extents
            assert.deepEqual(extents.extentAt(0), { kind: 'exact', value: measures ? 45 : 20 })
          }
        } finally {
          app.unmount()
          host.remove()
          await settle()
          assert.equal([...FakeResizeObserver.observers].filter((observer) => observer.elements.size > 0).length, activeBefore)
        }
      })
    }
  } finally {
    globalThis.HTMLElement = HostElement
    for (const [key, descriptor] of Object.entries(descriptors)) {
      if (descriptor === undefined) delete HostElement.prototype[key]
      else Object.defineProperty(HostElement.prototype, key, descriptor)
    }
  }
})

test('document page movement reprojects high-level viewports without repairing layout geometry', async () => {
  const heightDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientHeight')
  const widthDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth')
  let viewportWidth = 120
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get() { return 100 } })
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get() { return viewportWidth } })
  const host = document.createElement('div')
  document.body.append(host)
  const grid = ref()
  const masonry = ref()
  const spatial = ref()
  const items = Object.freeze(Array.from({ length: 12 }, (_, id) => ({ id })))
  const common = {
    scrollport: 'document',
    items,
    getId: (value) => value.id,
    overscan: 0,
    initialViewport: { x: 0, y: 0, width: 120, height: 100 },
  }
  const lanePolicy = { kind: 'responsive', minExtent: 50, maxCount: 6, gap: 10 }
  const app = createApp({
    render: () => h('div', [
      h(VirtualGrid, {
        ...common,
        ref: grid,
        sizePolicy: { kind: 'fixed', extent: 20 },
        lanePolicy,
      }, { item: ({ id }) => String(id) }),
      h(VirtualMasonry, {
        ...common,
        ref: masonry,
        sizePolicy: { kind: 'fixed', extent: 20 },
        lanePolicy,
      }, { item: ({ id }) => String(id) }),
      h(VirtualSpatial, {
        ...common,
        ref: spatial,
        getRect: (_value, index) => ({ x: 0, y: index * 20, width: 20, height: 20 }),
        sizeOwnership: 'declared',
      }, { item: ({ id }) => String(id) }),
    ]),
  })

  try {
    app.mount(host)
    await settle()
    assert.equal(grid.value.state.columns.size, 2)
    assert.equal(masonry.value.state.laneCount, 2)
    const gridState = grid.value.state
    const masonryState = masonry.value.state
    const spatialState = spatial.value.state
    const initialY = grid.value.plan.viewport.y

    browserWindow.scrollTo({ left: 0, top: 40 })
    document.dispatchEvent(new browserWindow.Event('scroll'))
    grid.value.flush()
    masonry.value.flush()
    spatial.value.flush()
    await settle()
    assert.notEqual(grid.value.plan.viewport.y, initialY)
    assert.equal(grid.value.state, gridState)
    assert.equal(masonry.value.state, masonryState)
    assert.equal(spatial.value.state, spatialState)
    assert.equal(grid.value.state.columns.size, 2)
    assert.equal(masonry.value.state.laneCount, 2)

    viewportWidth = 240
    browserWindow.dispatchEvent(new browserWindow.Event('resize'))
    grid.value.flush()
    masonry.value.flush()
    spatial.value.flush()
    await settle()
    await settle()
    assert.equal(grid.value.state.columns.size, 4)
    assert.equal(masonry.value.state.laneCount, 4)
    assert.equal(spatial.value.state, spatialState)
  } finally {
    browserWindow.scrollTo({ left: 0, top: 0 })
    app.unmount()
    host.remove()
    if (heightDescriptor === undefined) delete HTMLElement.prototype.clientHeight
    else Object.defineProperty(HTMLElement.prototype, 'clientHeight', heightDescriptor)
    if (widthDescriptor === undefined) delete HTMLElement.prototype.clientWidth
    else Object.defineProperty(HTMLElement.prototype, 'clientWidth', widthDescriptor)
  }
})

test('VirtualList renders intrinsic rows without per-item Sectile wrappers and reconciles keyed data', async () => {
  const heightDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientHeight')
  const widthDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth')
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
    configurable: true,
    get() { return 80 },
  })
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
    configurable: true,
    get() { return 120 },
  })
  const host = document.createElement('div')
  document.body.append(host)
  const items = ref(Array.from({ length: 20 }, (_, index) => ({ id: `row-${index}`, label: `Row ${index}` })))
  const list = ref()
  const app = createApp({
    render: () => h(VirtualList, {
      ref: list,
      items: items.value,
      getId: (value) => value.id,
      sizePolicy: { kind: 'estimated', estimate: 20 },
      overscan: 0,
      itemAttributes: (value) => ({ 'data-id': value.id }),
    }, {
      item: ({ value }) => value.label,
    }),
  })

  try {
    app.mount(host)
    await settle()
    const root = host.querySelector('[data-virtual-layout="virtual-list"][data-part="root"]')
    Object.defineProperty(root, 'clientHeight', { configurable: true, value: 80 })
    Object.defineProperty(root, 'clientWidth', { configurable: true, value: 120 })
    Object.defineProperty(root, 'scrollHeight', { configurable: true, value: 500 })
    Object.defineProperty(root, 'scrollWidth', { configurable: true, value: 120 })
    root.scrollTo = ({ left = root.scrollLeft, top = root.scrollTop }) => {
      root.scrollLeft = left
      root.scrollTop = top
    }
    list.value.flush()
    await settle()
    assert.equal(root.clientHeight, 80)
    assert.equal(list.value.plan.viewport.height, 80)
    assert.equal(list.value.state.crossExtent, 120)
    assert.equal(list.value.plan.contentSize.width, 120)
    assert.deepEqual(
      list.value.plan.placements.map((placement) => placement.rect.width),
      [120, 120, 120, 120],
    )
    assert.equal(root.children.length, 1)
    assert.equal(root.firstElementChild.style.width, '120px')
    assert.equal(root.firstElementChild.children.length, 4)
    assert.equal(root.firstElementChild.firstElementChild.style.width, '120px')
    assert.deepEqual(
      [...root.firstElementChild.children].map((element) => element.dataset.id),
      ['row-0', 'row-1', 'row-2', 'row-3'],
    )

    const firstRow = root.querySelector('[data-id="row-0"]')
    firstRow.getBoundingClientRect = () => ({
      x: 0,
      y: 0,
      top: 0,
      right: 120,
      bottom: 35,
      left: 0,
      width: 120,
      height: 35,
      toJSON() {},
    })
    FakeResizeObserver.notify(firstRow)
    list.value.flush()
    await settle()
    assert.deepEqual(list.value.state.extents.extentAt(0), { kind: 'exact', value: 35 })
    assert.equal(list.value.plan.contentSize.height, 415)

    items.value = [{ id: 'inserted', label: 'Inserted' }, ...items.value]
    await settle()
    assert.equal(root.scrollTop, 20)
    assert.ok(root.querySelector('[data-id="row-0"]') !== null)

    items.value = items.value.slice(1)
    await settle()
    assert.equal(root.scrollTop, 0)
    assert.equal(root.querySelector('[data-id="inserted"]'), null)
    assert.equal(list.value.state.domain.size, 20)
  } finally {
    app.unmount()
    host.remove()
    if (heightDescriptor === undefined) delete HTMLElement.prototype.clientHeight
    else Object.defineProperty(HTMLElement.prototype, 'clientHeight', heightDescriptor)
    if (widthDescriptor === undefined) delete HTMLElement.prototype.clientWidth
    else Object.defineProperty(HTMLElement.prototype, 'clientWidth', widthDescriptor)
  }
})

test('VirtualList measures only changed or newly rendered identities after keyed reconciliation', async () => {
  const heightDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientHeight')
  const widthDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth')
  const boundsDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'getBoundingClientRect')
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
    configurable: true,
    get() { return 80 },
  })
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
    configurable: true,
    get() { return 120 },
  })
  let itemReads = 0
  Object.defineProperty(HTMLElement.prototype, 'getBoundingClientRect', {
    configurable: true,
    value() {
      const height = Number(this.dataset.height)
      if (!Number.isFinite(height) || height <= 0) {
        return boundsDescriptor?.value?.call(this) ?? {
          x: 0, y: 0, top: 0, right: 0, bottom: 0, left: 0,
          width: 0, height: 0, toJSON() {},
        }
      }
      itemReads += 1
      return {
        x: 0, y: 0, top: 0, right: 120, bottom: height, left: 0,
        width: 120, height, toJSON() {},
      }
    },
  })
  const host = document.createElement('div')
  document.body.append(host)
  const list = ref()
  const items = shallowRef(Array.from({ length: 20 }, (_, index) => ({
    id: `row-${index}`,
    label: `Row ${index}`,
    height: 20,
  })))
  const app = createApp({
    render: () => h(VirtualList, {
      ref: list,
      items: items.value,
      getId: (value) => value.id,
      sizePolicy: { kind: 'estimated', estimate: 20 },
      overscan: 0,
      itemAttributes: (value) => ({
        'data-id': value.id,
        'data-height': String(value.height),
      }),
    }, { item: ({ value }) => value.label }),
  })

  try {
    app.mount(host)
    await settle()
    const renderedRows = [...host.querySelectorAll('[data-virtual-layout="virtual-list"] [data-part="item"]')]
    assert.equal(renderedRows.length, 4)
    renderedRows.forEach((element) => FakeResizeObserver.notify(element))
    list.value.flush()
    await settle()
    assert.equal(itemReads, 4)
    for (let index = 0; index < 4; index += 1) {
      assert.deepEqual(list.value.state.extents.extentAt(index), { kind: 'exact', value: 20 })
    }

    itemReads = 0
    const domain = list.value.state.domain
    items.value = items.value.map((item, index) => index === 0
      ? { ...item, label: 'Changed row' }
      : item)
    await settle()
    assert.equal(itemReads, 0)
    assert.equal(list.value.state.domain, domain)
    assert.deepEqual(list.value.state.extents.extentAt(0), { kind: 'exact', value: 20 }, 'a measured size stays until it is measured again')
    FakeResizeObserver.notify(host.querySelector('[data-id="row-0"]'))
    list.value.flush()
    await settle()
    assert.equal(itemReads, 1)
    assert.equal(list.value.state.domain, domain)
    assert.deepEqual(list.value.state.extents.extentAt(0), { kind: 'exact', value: 20 })

    itemReads = 0
    items.value = [
      items.value[0],
      { id: 'inserted', label: 'Inserted', height: 35 },
      ...items.value.slice(1),
    ]
    await settle()
    const inserted = host.querySelector('[data-id="inserted"]')
    assert.ok(inserted !== null)
    FakeResizeObserver.notify(inserted)
    list.value.flush()
    await settle()
    assert.equal(itemReads, 1)
    assert.deepEqual(list.value.state.extents.extentAt(1), { kind: 'exact', value: 35 })
  } finally {
    app.unmount()
    host.remove()
    if (heightDescriptor === undefined) delete HTMLElement.prototype.clientHeight
    else Object.defineProperty(HTMLElement.prototype, 'clientHeight', heightDescriptor)
    if (widthDescriptor === undefined) delete HTMLElement.prototype.clientWidth
    else Object.defineProperty(HTMLElement.prototype, 'clientWidth', widthDescriptor)
    if (boundsDescriptor === undefined) delete HTMLElement.prototype.getBoundingClientRect
    else Object.defineProperty(HTMLElement.prototype, 'getBoundingClientRect', boundsDescriptor)
  }
})

test('VirtualList projects horizontal cross geometry from the surface viewport', async () => {
  const heightDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientHeight')
  const widthDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth')
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get() { return 60 } })
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get() { return 80 } })
  const host = document.createElement('div')
  document.body.append(host)
  const list = ref()
  const items = Array.from({ length: 8 }, (_unused, index) => ({ id: index }))
  const app = createApp({
    render: () => h(VirtualList, {
      ref: list,
      items,
      getId: (value) => value.id,
      sizePolicy: { kind: 'fixed', extent: 20 },
      axis: 'horizontal',
      overscan: 0,
      initialViewport: { x: 0, y: 0, width: 80, height: 60 },
    }, { item: ({ id }) => String(id) }),
  })

  try {
    app.mount(host)
    await settle()
    const root = host.querySelector('[data-virtual-layout="virtual-list"][data-part="root"]')
    const surface = root.querySelector('[data-part="surface"]')
    assert.equal(list.value.state.crossExtent, 60)
    assert.deepEqual(list.value.plan.contentSize, { width: 160, height: 60 })
    assert.deepEqual(
      list.value.plan.placements.map((placement) => placement.rect.height),
      [60, 60, 60, 60],
    )
    assert.equal(surface.style.height, '60px')
    assert.equal(surface.firstElementChild.style.height, '60px')
  } finally {
    app.unmount()
    host.remove()
    if (heightDescriptor === undefined) delete HTMLElement.prototype.clientHeight
    else Object.defineProperty(HTMLElement.prototype, 'clientHeight', heightDescriptor)
    if (widthDescriptor === undefined) delete HTMLElement.prototype.clientWidth
    else Object.defineProperty(HTMLElement.prototype, 'clientWidth', widthDescriptor)
  }
})

test('a vertical VirtualList fills its container until the width is observed, then uses the measured width', async () => {
  const items = Array.from({ length: 4 }, (_unused, index) => ({ id: index }))
  const props = (extra) => ({
    items,
    getId: (value) => value.id,
    sizePolicy: { kind: 'fixed', extent: 20 },
    overscan: 0,
    initialViewport: { x: 0, y: 0, width: 80, height: 60 },
    ...extra,
  })
  const slots = { item: ({ id }) => String(id) }
  const render = async (extra) => {
    const host = document.createElement('div')
    host.innerHTML = await renderToString(h(VirtualList, props(extra), slots))
    return host
  }

  const vertical = await render({})
  const surface = vertical.querySelector('[data-part="surface"]')
  const rows = [...surface.querySelectorAll('[data-part="item"]')]
  assert.equal(surface.style.width, '100%', 'the server markup does not fix the guessed width')
  assert.equal(surface.style.height, '80px')
  assert.ok(rows.length > 0)
  for (const row of rows) assert.equal(row.style.width, '100%')

  const horizontal = await render({ axis: 'horizontal' })
  const strip = horizontal.querySelector('[data-part="surface"]')
  assert.equal(strip.style.height, '60px')
  assert.equal(strip.firstElementChild.style.height, '60px')
  assert.notEqual(strip.style.width, '100%')

  const grid = document.createElement('div')
  grid.innerHTML = await renderToString(h(VirtualGrid, {
    items, getId: (value) => value.id, sizePolicy: { kind: 'fixed', extent: 20 }, lanePolicy: { kind: 'fixed', count: 2 },
    initialViewport: { x: 0, y: 0, width: 80, height: 60 },
  }, slots))
  assert.notEqual(grid.querySelector('[data-part="surface"]').style.width, '100%')

  const widthDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth')
  const heightDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientHeight')
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get() { return 100 } })
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get() { return 60 } })
  const host = document.createElement('div')
  document.body.append(host)
  const app = createApp({ render: () => h(VirtualList, props({}), slots) })
  try {
    app.mount(host)
    await settle()
    const live = host.querySelector('[data-part="surface"]')
    assert.equal(live.style.width, '100px')
    for (const row of live.querySelectorAll('[data-part="item"]')) assert.equal(row.style.width, '100px')
  } finally {
    app.unmount()
    host.remove()
    if (widthDescriptor === undefined) delete HTMLElement.prototype.clientWidth
    else Object.defineProperty(HTMLElement.prototype, 'clientWidth', widthDescriptor)
    if (heightDescriptor === undefined) delete HTMLElement.prototype.clientHeight
    else Object.defineProperty(HTMLElement.prototype, 'clientHeight', heightDescriptor)
  }
})

test('VirtualList preserves measured bootstrap state when same-identity values arrive before child publication', async () => {
  const bounds = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'getBoundingClientRect')
  const height = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientHeight'), width = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth')
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => 96 })
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 120 })
  Object.defineProperty(HTMLElement.prototype, 'getBoundingClientRect', {
    configurable: true, value: () => ({ x: 0, y: 0, top: 0, right: 120, bottom: 32, left: 0, width: 120, height: 32, toJSON() {} }),
  })
  const host = document.createElement('div'); document.body.append(host)
  const items = shallowRef([{ id: 'b', label: 'Beta' }]), list = shallowRef(), errors = []
  const getId = value => value.id, sizePolicy = { kind: 'measured' }
  const app = createApp({ setup() {
    watch(() => list.value?.phase, phase => {
      if (phase === 'ready') items.value = [{ id: 'b', label: 'Updated Beta' }]
    }, { flush: 'sync' })
    return () => h(VirtualList, { ref: list, items: items.value, getId, sizePolicy }, { item: ({ value }) => value.label })
  } })
  app.config.errorHandler = error => errors.push(error)
  try {
    app.mount(host)
    await nextTick()
    items.value = [{ id: 'b', label: 'Updated Beta' }]
    await settle(); await settle()
    assert.deepEqual(errors, [])
    assert.equal(list.value.phase, 'ready')
    assert.equal(list.value.state.domain.size, 1)
    assert.equal(list.value.state.extents.size, 1)
  } finally {
    app.unmount(); host.remove()
    if (bounds === undefined) delete HTMLElement.prototype.getBoundingClientRect
    else Object.defineProperty(HTMLElement.prototype, 'getBoundingClientRect', bounds)
    if (height === undefined) delete HTMLElement.prototype.clientHeight
    else Object.defineProperty(HTMLElement.prototype, 'clientHeight', height)
    if (width === undefined) delete HTMLElement.prototype.clientWidth
    else Object.defineProperty(HTMLElement.prototype, 'clientWidth', width)
  }
})

test('VirtualList separates fixed sizes from automatic DOM measurement', async () => {
  const heightDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientHeight')
  const widthDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth')
  const boundsDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'getBoundingClientRect')
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
    configurable: true,
    get() { return 80 },
  })
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
    configurable: true,
    get() { return 120 },
  })
  Object.defineProperty(HTMLElement.prototype, 'getBoundingClientRect', {
    configurable: true,
    value() {
      if (this.dataset.automatic === '') return {
        x: 0, y: 0, top: 0, right: 120, bottom: 35, left: 0,
        width: 120, height: 35, toJSON() {},
      }
      return boundsDescriptor?.value?.call(this) ?? {
        x: 0, y: 0, top: 0, right: 0, bottom: 0, left: 0,
        width: 0, height: 0, toJSON() {},
      }
    },
  })
  const host = document.createElement('div')
  document.body.append(host)
  const fixed = ref()
  const automatic = ref()
  const items = Array.from({ length: 20 }, (_, index) => ({ id: `fixed-${index}` }))
  const app = createApp({
    render: () => h('div', [
      h(VirtualList, {
        ref: fixed,
        items,
        getId: (value) => value.id,
        sizePolicy: { kind: 'fixed', extent: 20 },
        overscan: 0,
      }, { item: ({ id }) => id }),
      h(VirtualList, {
        ref: automatic,
        items,
        getId: (value) => value.id,
        sizePolicy: { kind: 'measured' },
        overscan: 0,
        itemAttributes: () => ({ 'data-automatic': '' }),
      }, { item: ({ id }) => id }),
    ]),
  })

  try {
    app.mount(host)
    const roots = host.querySelectorAll('[data-virtual-layout="virtual-list"][data-part="root"]')
    const automaticRoot = roots[1]
    const automaticSurface = automaticRoot.querySelector('[data-part="surface"]')
    assert.equal(automaticRoot.getAttribute('data-phase'), 'bootstrap')
    await settle()
    await settle()
    fixed.value.flush()
    automatic.value.flush()
    await settle()
    assert.equal(host.querySelectorAll('[data-virtual-layout="virtual-list"][data-part="root"]')[1], automaticRoot)
    assert.equal(automaticRoot.querySelector('[data-part="surface"]'), automaticSurface)
    assert.equal(automaticRoot.getAttribute('data-phase'), 'ready')
    assert.deepEqual(fixed.value.state.extents.extentAt(0), { kind: 'exact', value: 20 })
    assert.equal(fixed.value.plan.contentSize.height, 400)
    assert.deepEqual(automatic.value.state.extents.extentAt(10), { kind: 'unknown', fallback: 35 })
    assert.equal(automatic.value.plan.contentSize.height, 700)

    const fixedRow = roots[0].querySelector('[data-part="item"]')
    Object.defineProperty(fixedRow, 'getBoundingClientRect', {
      configurable: true,
      value: () => ({
        x: 0,
        y: 0,
        top: 0,
        right: 120,
        bottom: 35,
        left: 0,
        width: 120,
        height: 35,
        toJSON() {},
      }),
    })
    FakeResizeObserver.notify(fixedRow)
    fixed.value.flush()
    await settle()
    assert.deepEqual(fixed.value.state.extents.extentAt(0), { kind: 'exact', value: 20 })
  } finally {
    app.unmount()
    host.remove()
    if (heightDescriptor === undefined) delete HTMLElement.prototype.clientHeight
    else Object.defineProperty(HTMLElement.prototype, 'clientHeight', heightDescriptor)
    if (widthDescriptor === undefined) delete HTMLElement.prototype.clientWidth
    else Object.defineProperty(HTMLElement.prototype, 'clientWidth', widthDescriptor)
    if (boundsDescriptor === undefined) delete HTMLElement.prototype.getBoundingClientRect
    else Object.defineProperty(HTMLElement.prototype, 'getBoundingClientRect', boundsDescriptor)
  }
})

test('VirtualList document bootstrap uses the projected plan viewport instead of an element scrollport', async () => {
  const heightDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientHeight')
  const widthDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth')
  const boundsDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'getBoundingClientRect')
  const bootstrapReads = new Set()
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get() { return 80 } })
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get() { return 120 } })
  Object.defineProperty(HTMLElement.prototype, 'getBoundingClientRect', {
    configurable: true,
    value() {
      if (this.dataset.documentBootstrap !== undefined) {
        bootstrapReads.add(Number(this.dataset.documentBootstrap))
        return {
          x: 0, y: 0, top: 0, right: 120, bottom: 20, left: 0,
          width: 120, height: 20, toJSON() {},
        }
      }
      return boundsDescriptor?.value?.call(this) ?? {
        x: 0, y: 0, top: 0, right: 0, bottom: 0, left: 0,
        width: 0, height: 0, toJSON() {},
      }
    },
  })
  const host = document.createElement('div')
  document.body.append(host)
  const list = ref()
  const items = Object.freeze(Array.from({ length: 10 }, (_, id) => ({ id })))
  const app = createApp({
    render: () => h(VirtualList, {
      ref: list,
      scrollport: 'document',
      items,
      getId: (value) => value.id,
      sizePolicy: { kind: 'measured' },
      overscan: 0,
      initialViewport: { x: 0, y: 0, width: 120, height: 20 },
      itemAttributes: (value) => ({ 'data-document-bootstrap': String(value.id) }),
    }, { item: ({ id }) => String(id) }),
  })

  try {
    app.mount(host)
    await settle()
    await settle()
    const root = host.querySelector('[data-virtual-layout="virtual-list"][data-part="root"]')
    assert.equal(root.getAttribute('data-phase'), 'ready')
    assert.equal(list.value.scrollport.value, document)
    assert.equal(list.value.plan.viewport.height, 80)
    assert.ok(bootstrapReads.has(0))
    assert.ok(bootstrapReads.has(1))
    assert.ok(bootstrapReads.has(2))
    assert.ok(bootstrapReads.has(3))
    assert.deepEqual(list.value.state.extents.extentAt(9), { kind: 'unknown', fallback: 20 })
  } finally {
    app.unmount()
    host.remove()
    if (heightDescriptor === undefined) delete HTMLElement.prototype.clientHeight
    else Object.defineProperty(HTMLElement.prototype, 'clientHeight', heightDescriptor)
    if (widthDescriptor === undefined) delete HTMLElement.prototype.clientWidth
    else Object.defineProperty(HTMLElement.prototype, 'clientWidth', widthDescriptor)
    if (boundsDescriptor === undefined) delete HTMLElement.prototype.getBoundingClientRect
    else Object.defineProperty(HTMLElement.prototype, 'getBoundingClientRect', boundsDescriptor)
  }
})

test('VirtualList keeps frame anatomy stable across empty and ready phases', async () => {
  const heightDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientHeight')
  const widthDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth')
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get() { return 80 } })
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get() { return 120 } })
  const host = document.createElement('div')
  document.body.append(host)
  const items = ref([])
  const list = ref()
  const app = createApp({
    render: () => h(VirtualList, {
      ref: list,
      items: items.value,
      getId: (value) => value.id,
      sizePolicy: { kind: 'fixed', extent: 20 },
      overscan: 0,
      initialViewport: { x: 0, y: 0, width: 120, height: 80 },
    }, {
      header: () => h('span', { 'data-list-header': '' }, 'Header'),
      item: ({ id }) => h('span', { 'data-list-item': id }, String(id)),
      empty: () => h('span', { 'data-list-empty': '' }, 'Empty'),
      footer: () => h('span', { 'data-list-footer': '' }, 'Footer'),
    }),
  })

  try {
    app.mount(host)
    await settle()
    const root = host.querySelector('[data-virtual-layout="virtual-list"][data-part="root"]')
    const header = root.querySelector('[data-part="header"]')
    const surface = root.querySelector('[data-part="surface"]')
    const footer = root.querySelector('[data-part="footer"]')
    assert.equal(root.getAttribute('data-phase'), 'empty')
    assert.ok(surface.querySelector('[data-list-empty]') !== null)

    items.value = [{ id: 1 }]
    await settle()
    assert.equal(host.querySelector('[data-virtual-layout="virtual-list"][data-part="root"]'), root)
    assert.equal(root.querySelector('[data-part="header"]'), header)
    assert.equal(root.querySelector('[data-part="surface"]'), surface)
    assert.equal(root.querySelector('[data-part="footer"]'), footer)
    assert.equal(root.getAttribute('data-phase'), 'ready')
    assert.equal(surface.querySelector('[data-list-empty]'), null)
    assert.equal(surface.querySelector('[data-list-item]')?.textContent, '1')
    assert.equal(list.value.state.domain.at(0), 1)
  } finally {
    app.unmount()
    host.remove()
    if (heightDescriptor === undefined) delete HTMLElement.prototype.clientHeight
    else Object.defineProperty(HTMLElement.prototype, 'clientHeight', heightDescriptor)
    if (widthDescriptor === undefined) delete HTMLElement.prototype.clientWidth
    else Object.defineProperty(HTMLElement.prototype, 'clientWidth', widthDescriptor)
  }
})

test('VirtualGrid and VirtualMasonry bootstrap unknown sizes from rendered items', async () => {
  const heightDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientHeight')
  const widthDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth')
  const boundsDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'getBoundingClientRect')
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get() { return 100 } })
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get() { return 120 } })
  Object.defineProperty(HTMLElement.prototype, 'getBoundingClientRect', {
    configurable: true,
    value() {
      if (this.dataset.bootstrapHeight !== undefined) {
        const height = Number(this.dataset.bootstrapHeight)
        return {
          x: 0, y: 0, top: 0, right: 55, bottom: height, left: 0,
          width: 55, height, toJSON() {},
        }
      }
      return boundsDescriptor?.value?.call(this) ?? {
        x: 0, y: 0, top: 0, right: 0, bottom: 0, left: 0,
        width: 0, height: 0, toJSON() {},
      }
    },
  })
  const host = document.createElement('div')
  document.body.append(host)
  const grid = ref()
  const masonry = ref()
  const items = Array.from({ length: 12 }, (_, index) => ({
    id: `automatic-${index}`,
    height: index % 2 === 0 ? 30 : 50,
  }))
  const app = createApp({
    render: () => h('div', [
      h(VirtualGrid, {
        ref: grid,
        items,
        getId: (value) => value.id,
        sizePolicy: { kind: 'measured' },
        lanePolicy: { kind: 'fixed', count: 2 },
        initialViewport: { x: 0, y: 0, width: 120, height: 100 },
        overscan: 0,
        itemAttributes: (value) => ({ 'data-bootstrap-height': String(value.height) }),
      }, { item: ({ id }) => id }),
      h(VirtualMasonry, {
        ref: masonry,
        items,
        getId: (value) => value.id,
        sizePolicy: { kind: 'measured' },
        lanePolicy: { kind: 'fixed', count: 2 },
        initialViewport: { x: 0, y: 0, width: 120, height: 100 },
        overscan: 0,
        itemAttributes: (value) => ({ 'data-bootstrap-height': String(value.height) }),
      }, { item: ({ id }) => id }),
    ]),
  })

  try {
    app.mount(host)
    const gridRoot = host.querySelector('[data-virtual-layout="virtual-grid"][data-part="root"]')
    const gridSurface = host.querySelector('[data-virtual-layout="virtual-grid"] [data-part="surface"]')
    const masonryRoot = host.querySelector('[data-virtual-layout="virtual-masonry"][data-part="root"]')
    const masonrySurface = host.querySelector('[data-virtual-layout="virtual-masonry"] [data-part="surface"]')
    assert.equal(gridRoot?.getAttribute('data-phase'), 'bootstrap')
    assert.equal(masonryRoot?.getAttribute('data-phase'), 'bootstrap')
    await settle()
    await settle()
    assert.equal(host.querySelector('[data-virtual-layout="virtual-grid"][data-part="root"]'), gridRoot)
    assert.equal(host.querySelector('[data-virtual-layout="virtual-grid"] [data-part="surface"]'), gridSurface)
    assert.equal(host.querySelector('[data-virtual-layout="virtual-masonry"][data-part="root"]'), masonryRoot)
    assert.equal(host.querySelector('[data-virtual-layout="virtual-masonry"] [data-part="surface"]'), masonrySurface)
    assert.equal(gridRoot?.getAttribute('data-phase'), 'ready')
    assert.equal(masonryRoot?.getAttribute('data-phase'), 'ready')
    assert.deepEqual(grid.value.state.rows.extentAt(4), { kind: 'unknown', fallback: 50 })
    assert.deepEqual(masonry.value.state.extents.extentAt(4), { kind: 'unknown', fallback: 40 })
  } finally {
    app.unmount()
    host.remove()
    if (heightDescriptor === undefined) delete HTMLElement.prototype.clientHeight
    else Object.defineProperty(HTMLElement.prototype, 'clientHeight', heightDescriptor)
    if (widthDescriptor === undefined) delete HTMLElement.prototype.clientWidth
    else Object.defineProperty(HTMLElement.prototype, 'clientWidth', widthDescriptor)
    if (boundsDescriptor === undefined) delete HTMLElement.prototype.getBoundingClientRect
    else Object.defineProperty(HTMLElement.prototype, 'getBoundingClientRect', boundsDescriptor)
  }
})

for (const [name, component] of [['Grid', VirtualGrid], ['Masonry', VirtualMasonry]]) {
  test(`Virtual${name} hydrates and changes size policy without replacing visible items or observers`, async () => {
    const host = document.createElement('div')
    const layout = shallowRef()
    const sizePolicy = shallowRef({ kind: 'fixed', extent: 20 })
    const items = Array.from({ length: 24 }, (_, id) => ({ id, height: id % 2 === 0 ? 28 : 36 }))
    const errors = []
    const getId = (value) => value.id
    const previousObservers = new Set(FakeResizeObserver.observers)
    const descriptors = Object.getOwnPropertyDescriptors(HTMLElement.prototype)
    const readBounds = HTMLElement.prototype.getBoundingClientRect
    let sampleReady = false
    Object.defineProperties(HTMLElement.prototype, {
      clientHeight: { configurable: true, get: () => 100 },
      clientWidth: { configurable: true, get: () => 120 },
      getBoundingClientRect: { configurable: true, value() {
        if (this.dataset.policyHeight === undefined) return readBounds.call(this)
        const height = this.hasAttribute('data-bootstrap') && !sampleReady
          ? 0 : Number(this.style.height ? this.style.height.replace('px', '') : this.dataset.policyHeight)
        return { x: 0, y: 0, top: 0, left: 0, right: 60, bottom: height, width: 60, height }
      } },
    })
    const makeApp = () => createSSRApp({ render: () => h(component, {
      ref: layout, items, getId, sizePolicy: sizePolicy.value,
      lanePolicy: { kind: 'fixed', count: 2 },
      initialViewport: { x: 0, y: 0, width: 120, height: 100 },
      overscan: 0,
      itemAttributes: ({ height }) => ({ 'data-policy-height': height }),
      onError: (error) => errors.push(error),
    }, { item: ({ id }) => String(id) }) })
    const app = makeApp()
    let mounted = false
    const visible = () => [...host.querySelectorAll('[data-part="item"]:not([data-bootstrap])')]
    const extent = (index) => (layout.value.state.rows ?? layout.value.state.extents).extentAt(index)
    const observers = () => [...FakeResizeObserver.observers].filter((observer) => !previousObservers.has(observer))
    const observeCount = (element) => observers().filter((observer) => observer.elements.has(element)).length
    function first() { return host.querySelector('[data-part="item"][data-index="0"]:not([data-bootstrap])') }

    document.body.append(host)
    try {
      host.innerHTML = await renderToString(makeApp())
      const hydrated = first()
      app.mount(host)
      mounted = true
      await settle()
      assert.equal(first(), hydrated)
      assert.equal(first().style.height, '20px')
      assert.equal(observeCount(first()), 0)

      sizePolicy.value = { kind: 'estimated', estimate: 45 }
      await settle()
      assert.equal(first(), hydrated)
      assert.equal(first().style.height, '')
      assert.equal(observeCount(first()), 1)
      assert.deepEqual(extent(10), { kind: 'unknown', fallback: 45 })
      const itemObserver = observers().find((observer) => observer.elements.has(first()))
      for (const element of visible()) FakeResizeObserver.notify(element)
      assert.equal(layout.value.flush().ok, true)
      await settle()
      const exact = { kind: 'exact', value: name === 'Grid' ? 36 : 28 }
      assert.deepEqual(extent(0), exact)

      sizePolicy.value = { kind: 'estimated', estimate: 55 }
      await settle()
      assert.deepEqual(extent(0), exact)
      assert.deepEqual(extent(10), { kind: 'unknown', fallback: 55 })
      const previousState = layout.value.state
      const previousPlan = layout.value.plan
      const observed = [...itemObserver.elements]
      sizePolicy.value = { kind: 'estimated', estimate: 55 }
      await settle()
      assert.equal(layout.value.state, previousState)
      sizePolicy.value = { kind: 'estimated', estimate: (_value, index) => index === 0 ? NaN : 60 }
      await settle()
      assert.equal(errors.at(-1)?.code, 'virtual-size-policy-invalid')
      assert.equal(layout.value.state, previousState)
      assert.equal(layout.value.plan, previousPlan)
      assert.deepEqual([...itemObserver.elements], observed)
      assert.equal(first().style.height, '')

      sizePolicy.value = { kind: 'measured' }
      await settle()
      await settle()
      const samples = [...host.querySelectorAll('[data-bootstrap]')]
      assert.equal(samples.length, 2)
      assert.equal(first(), hydrated)
      assert.equal(layout.value.state, previousState)
      assert.equal(observeCount(samples[0]), 1)
      assert.equal(samples[0].getAttribute('aria-hidden'), 'true')
      sampleReady = true
      FakeResizeObserver.notify(samples[0])
      await settle()
      await settle()
      assert.equal(host.querySelector('[data-bootstrap]'), null)
      assert.deepEqual(extent(10), { kind: 'unknown', fallback: name === 'Grid' ? 36 : 32 })
      assert.equal(observeCount(samples[0]), 0)
      assert.equal(itemObserver.elements.has(first()), true)

      const fixedPolicy = reactive({ kind: 'fixed', extent: 18 })
      sizePolicy.value = fixedPolicy
      await settle()
      assert.deepEqual(extent(0), { kind: 'exact', value: 18 })
      assert.equal(first().style.height, '18px')
      assert.equal(itemObserver.elements.size, 0)
      fixedPolicy.extent = NaN
      await settle()
      assert.deepEqual(extent(0), { kind: 'exact', value: 18 })
      assert.equal(first().style.height, '18px')
      fixedPolicy.extent = 19
      await settle()
      assert.deepEqual(extent(0), { kind: 'exact', value: 19 })
      assert.equal(first().style.height, '19px')

      sampleReady = false
      sizePolicy.value = { kind: 'measured' }
      await settle()
      await settle()
      assert.equal(host.querySelectorAll('[data-bootstrap]').length, 2)
      app.unmount()
      mounted = false
      await settle()
      assert.equal(observers().every((observer) => observer.elements.size === 0), true)
    } finally {
      if (mounted) app.unmount()
      host.remove()
      for (const name of ['clientHeight', 'clientWidth', 'getBoundingClientRect']) {
        if (descriptors[name] === undefined) delete HTMLElement.prototype[name]
        else Object.defineProperty(HTMLElement.prototype, name, descriptors[name])
      }
    }
  })
}

test('VirtualGrid derives responsive columns and reconciles declarative items', async () => {
  const heightDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientHeight')
  const widthDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth')
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get() { return 100 } })
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get() { return 120 } })
  const host = document.createElement('div')
  document.body.append(host)
  const grid = ref()
  const stateChanges = []
  const planChanges = []
  const items = ref(Array.from({ length: 12 }, (_, index) => ({ id: `grid-${index}` })))
  let estimateCalls = 0
  const sizePolicy = { kind: 'estimated', estimate: () => { estimateCalls += 1; return 20 } }
  const app = createApp({
    render: () => h(VirtualGrid, {
      ref: grid,
      items: items.value,
      getId: (value) => value.id,
      sizePolicy,
      lanePolicy: { kind: 'responsive', minExtent: 50, maxCount: 6, gap: 10 },
      initialViewport: { x: 0, y: 0, width: 120, height: 100 },
      overscan: 0,
      onStateChange: (state) => stateChanges.push(state),
      onPlanChange: (plan) => planChanges.push(plan),
    }, {
      header: () => h('div', { 'data-grid-header': '' }, 'Grid header'),
      item: ({ id, row, column }) => `${id}:${row}:${column}`,
    }),
  })

  try {
    app.mount(host)
    await settle()
    assert.equal(grid.value.state.columns.size, 2)
    assert.equal(grid.value.state.rows.size, 6)
    assert.match(host.textContent, /grid-0:0:0/)
    assert.match(host.textContent, /grid-1:0:1/)

    const first = host.querySelector('[data-virtual-layout="virtual-grid"][data-part="item"]')
    const second = host.querySelectorAll('[data-virtual-layout="virtual-grid"][data-part="item"]')[1]
    first.getBoundingClientRect = () => ({
      x: 0, y: 0, top: 0, right: 55, bottom: 45, left: 0,
      width: 55, height: 45, toJSON() {},
    })
    second.getBoundingClientRect = () => ({
      x: 55, y: 0, top: 0, right: 110, bottom: 45, left: 55,
      width: 55, height: 45, toJSON() {},
    })
    estimateCalls = 0
    FakeResizeObserver.notify(first)
    grid.value.flush()
    await settle()
    assert.deepEqual(grid.value.state.rows.extentAt(0), { kind: 'estimated', value: 45 })
    assert.equal(estimateCalls, 1)

    const generation = grid.value.state.generation
    stateChanges.length = 0
    planChanges.length = 0
    estimateCalls = 0
    FakeResizeObserver.notify(first)
    FakeResizeObserver.notify(second)
    grid.value.flush()
    await settle()
    assert.deepEqual(grid.value.state.rows.extentAt(0), { kind: 'exact', value: 45 })
    assert.equal(grid.value.state.generation, generation + 1)
    assert.equal(estimateCalls, 0)
    assert.equal(stateChanges.length, 1)
    assert.equal(planChanges.length, 1)

    stateChanges.length = 0
    FakeResizeObserver.notify(first)
    FakeResizeObserver.notify(second)
    grid.value.flush()
    await settle()
    assert.equal(grid.value.state.generation, generation + 1)
    assert.equal(stateChanges.length, 0)

    const frameStableState = grid.value.state
    const frameStableGeneration = grid.value.state.generation
    const header = host.querySelector('[data-grid-header]')?.parentElement
    assert.ok(header !== null && header !== undefined)
    FakeResizeObserver.notify(header)
    grid.value.flush()
    await settle()
    assert.equal(grid.value.state, frameStableState)
    assert.equal(grid.value.state.generation, frameStableGeneration)
    assert.equal(grid.value.state.columns.size, 2)

    const root = host.querySelector('[data-scope="virtualizer"][data-part="root"]')
    Object.defineProperty(root, 'clientWidth', { configurable: true, value: 240 })
    Object.defineProperty(root, 'clientHeight', { configurable: true, value: 100 })
    FakeResizeObserver.notify(root)
    grid.value.flush()
    await settle()
    await settle()
    assert.equal(grid.value.state.columns.size, 4)
    assert.equal(grid.value.state.rows.size, 3)

    const retainedRowExtent = grid.value.state.rows.extentAt(1)
    items.value = [{ id: 'grid-new' }, ...items.value]
    await settle()
    assert.equal(grid.value.state.regions.size, 13)
    assert.equal(grid.value.state.regions.at(0).id, 'grid-new')
    assert.equal(grid.value.state.regions.at(4).row, 1)
    assert.deepEqual(grid.value.state.rows.extentAt(1), retainedRowExtent)
  } finally {
    app.unmount()
    host.remove()
    if (heightDescriptor === undefined) delete HTMLElement.prototype.clientHeight
    else Object.defineProperty(HTMLElement.prototype, 'clientHeight', heightDescriptor)
    if (widthDescriptor === undefined) delete HTMLElement.prototype.clientWidth
    else Object.defineProperty(HTMLElement.prototype, 'clientWidth', widthDescriptor)
  }
})

test('VirtualMasonry measures natural item heights and preserves declarative order', async () => {
  const heightDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientHeight')
  const widthDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth')
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get() { return 100 } })
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get() { return 120 } })
  const host = document.createElement('div')
  document.body.append(host)
  const masonry = ref()
  const items = ref(Array.from({ length: 12 }, (_, index) => ({ id: `card-${index}` })))
  const app = createApp({
    render: () => h(VirtualMasonry, {
      ref: masonry,
      items: items.value,
      getId: (value) => value.id,
      sizePolicy: { kind: 'estimated', estimate: 20 },
      lanePolicy: { kind: 'responsive', minExtent: 50, maxCount: 6, gap: 10 },
      initialViewport: { x: 0, y: 0, width: 120, height: 100 },
      overscan: 0,
    }, {
      header: () => h('div', { 'data-masonry-header': '' }, 'Masonry header'),
      item: ({ id, lane }) => `${id}:${lane}`,
      empty: () => h('div', { 'data-masonry-empty': '' }, 'Masonry empty'),
      footer: () => h('div', { 'data-masonry-footer': '' }, 'Masonry footer'),
    }),
  })

  try {
    app.mount(host)
    await settle()
    assert.equal(masonry.value.state.laneCount, 2)
    const first = host.querySelector('[data-virtual-layout="virtual-masonry"][data-part="item"]')
    first.getBoundingClientRect = () => ({
      x: 0, y: 0, top: 0, right: 55, bottom: 35, left: 0,
      width: 55, height: 35, toJSON() {},
    })
    FakeResizeObserver.notify(first)
    masonry.value.flush()
    await settle()
    assert.deepEqual(masonry.value.state.extents.extentAt(0), { kind: 'exact', value: 35 })

    const frameStableState = masonry.value.state
    const frameStableGeneration = frameStableState.generation
    const header = host.querySelector('[data-masonry-header]')?.parentElement
    assert.ok(header !== null && header !== undefined)
    FakeResizeObserver.notify(header)
    masonry.value.flush()
    await settle()
    assert.equal(masonry.value.state, frameStableState)
    assert.equal(masonry.value.state.generation, frameStableGeneration)
    assert.equal(masonry.value.state.laneCount, 2)

    const root = host.querySelector('[data-virtual-layout="virtual-masonry"][data-part="root"]')
    Object.defineProperty(root, 'clientWidth', { configurable: true, value: 240 })
    Object.defineProperty(root, 'clientHeight', { configurable: true, value: 100 })
    FakeResizeObserver.notify(root)
    masonry.value.flush()
    await settle()
    await settle()
    assert.equal(masonry.value.state.laneCount, 4)

    items.value = [{ id: 'card-new' }, ...items.value]
    await settle()
    assert.equal(masonry.value.state.domain.at(0), 'card-new')
    assert.equal(masonry.value.state.domain.size, 13)
    assert.deepEqual(masonry.value.state.extents.extentAt(1), { kind: 'estimated', value: 35 })
    FakeResizeObserver.notify(root.querySelector('[data-part="item"][data-index="1"]'))
    masonry.value.flush()
    await settle()
    assert.deepEqual(masonry.value.state.extents.extentAt(1), { kind: 'exact', value: 35 })

    const surface = root.querySelector('[data-part="surface"]')
    const footer = host.querySelector('[data-masonry-footer]')?.parentElement
    assert.ok(surface !== null)
    assert.ok(footer !== null && footer !== undefined)
    items.value = []
    await settle()
    assert.equal(host.querySelector('[data-virtual-layout="virtual-masonry"][data-part="root"]'), root)
    assert.equal(root.querySelector('[data-part="surface"]'), surface)
    assert.equal(host.querySelector('[data-masonry-footer]')?.parentElement, footer)
    assert.equal(root.getAttribute('data-phase'), 'empty')
    assert.ok(surface.querySelector('[data-masonry-empty]') !== null)
    assert.equal(masonry.value.state.domain.size, 0)
  } finally {
    app.unmount()
    host.remove()
    if (heightDescriptor === undefined) delete HTMLElement.prototype.clientHeight
    else Object.defineProperty(HTMLElement.prototype, 'clientHeight', heightDescriptor)
    if (widthDescriptor === undefined) delete HTMLElement.prototype.clientWidth
    else Object.defineProperty(HTMLElement.prototype, 'clientWidth', widthDescriptor)
  }
})

test('VirtualSpatial mounted size ownership preserves application position and frame-local geometry', async () => {
  const heightDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientHeight')
  const widthDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth')
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get() { return 100 } })
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get() { return 120 } })
  const host = document.createElement('div')
  document.body.append(host)
  const spatial = ref()
  const items = ref([
    { id: 'node-a', x: 0, y: 0, z: 2 },
    { id: 'node-b', x: 60, y: 20, z: 1 },
  ])
  const getRect = (value) => ({ x: value.x, y: value.y, width: 20, height: 20 })
  const getZIndex = (value) => value.z
  const app = createApp({
    render: () => h(VirtualSpatial, {
      ref: spatial,
      items: items.value,
      getId: (value) => value.id,
      getRect,
      getZIndex,
      sizeOwnership: 'mounted',
      initialViewport: { x: 0, y: 0, width: 120, height: 100 },
      overscan: 0,
    }, {
      header: () => h('div', { 'data-spatial-header': '' }, 'Spatial header'),
      item: ({ id, zIndex }) => `${id}:${zIndex}`,
      empty: () => h('div', { 'data-spatial-empty': '' }, 'Spatial empty'),
      footer: () => h('div', { 'data-spatial-footer': '' }, 'Spatial footer'),
    }),
  })

  try {
    app.mount(host)
    await settle()
    assert.match(host.textContent, /node-b:1node-a:2/)
    const root = host.querySelector('[data-virtual-layout="virtual-spatial"][data-part="root"]')
    assert.ok(root !== null)
    const surface = root.querySelector('[data-part="surface"]')
    const header = root.querySelector('[data-part="header"]')
    const footer = root.querySelector('[data-part="footer"]')
    const first = root.querySelector('[data-part="item"]')
    assert.ok(surface !== null)
    assert.ok(header !== null)
    assert.ok(footer !== null)
    assert.ok(first !== null)
    first.getBoundingClientRect = () => ({
      x: 60, y: 20, top: 20, right: 90, bottom: 60, left: 60,
      width: 30, height: 40, toJSON() {},
    })
    FakeResizeObserver.notify(first)
    spatial.value.flush()
    await settle()
    const measuredID = first.textContent.split(':')[0]
    const measuredIndex = spatial.value.state.domain.indexOf(measuredID)
    assert.notEqual(measuredIndex, null)
    const measured = spatial.value.state.items.at(measuredIndex)
    assert.equal(measured.rect.width, 30)
    assert.equal(measured.rect.height, 40)

    const frameStableState = spatial.value.state
    const frameStableGeneration = frameStableState.generation
    FakeResizeObserver.notify(header)
    spatial.value.flush()
    await settle()
    assert.equal(spatial.value.state, frameStableState)
    assert.equal(spatial.value.state.generation, frameStableGeneration)
    assert.equal(spatial.value.state.items.at(measuredIndex).rect.width, 30)

    items.value = [
      { ...items.value[1], x: 80 },
      { ...items.value[0], x: 30 },
    ]
    await settle()
    assert.deepEqual(spatial.value.state.domain.ids, ['node-b', 'node-a'])
    assert.equal(spatial.value.state.items.at(0).rect.x, 80)
    assert.equal(spatial.value.state.items.at(0).rect.width, 30)
    assert.equal(spatial.value.state.items.at(0).rect.height, 40)
    assert.equal(spatial.value.state.items.at(1).rect.x, 30)

    items.value = []
    await settle()
    assert.equal(host.querySelector('[data-virtual-layout="virtual-spatial"][data-part="root"]'), root)
    assert.equal(root.querySelector('[data-part="surface"]'), surface)
    assert.equal(root.querySelector('[data-part="header"]'), header)
    assert.equal(root.querySelector('[data-part="footer"]'), footer)
    assert.equal(root.getAttribute('data-phase'), 'empty')
    assert.ok(surface.querySelector('[data-spatial-empty]') !== null)
  } finally {
    app.unmount()
    host.remove()
    if (heightDescriptor === undefined) delete HTMLElement.prototype.clientHeight
    else Object.defineProperty(HTMLElement.prototype, 'clientHeight', heightDescriptor)
    if (widthDescriptor === undefined) delete HTMLElement.prototype.clientWidth
    else Object.defineProperty(HTMLElement.prototype, 'clientWidth', widthDescriptor)
  }
})

test('VirtualSpatial declared size ownership keeps application rectangles authoritative', async () => {
  const heightDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientHeight')
  const widthDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth')
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get() { return 80 } })
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get() { return 100 } })
  const host = document.createElement('div')
  document.body.append(host)
  const spatial = ref()
  const app = createApp({
    render: () => h(VirtualSpatial, {
      ref: spatial,
      items: [{ id: 1 }],
      getId: (value) => value.id,
      getRect: () => ({ x: 5, y: 7, width: 25, height: 15 }),
      sizeOwnership: 'declared',
      initialViewport: { x: 0, y: 0, width: 100, height: 80 },
      overscan: 0,
    }, { item: ({ id }) => String(id) }),
  })

  try {
    app.mount(host)
    await settle()
    const item = host.querySelector('[data-virtual-layout="virtual-spatial"][data-part="item"]')
    assert.ok(item !== null)
    assert.deepEqual(spatial.value.state.items.at(0).rect, { x: 5, y: 7, width: 25, height: 15 })
    assert.equal(item.style.width, '25px')
    assert.equal(item.style.height, '15px')
    item.getBoundingClientRect = () => ({
      x: 5, y: 7, top: 7, right: 95, bottom: 77, left: 5,
      width: 90, height: 70, toJSON() {},
    })
    FakeResizeObserver.notify(item)
    spatial.value.flush()
    await settle()
    assert.deepEqual(spatial.value.state.items.at(0).rect, { x: 5, y: 7, width: 25, height: 15 })
  } finally {
    app.unmount()
    host.remove()
    if (heightDescriptor === undefined) delete HTMLElement.prototype.clientHeight
    else Object.defineProperty(HTMLElement.prototype, 'clientHeight', heightDescriptor)
    if (widthDescriptor === undefined) delete HTMLElement.prototype.clientWidth
    else Object.defineProperty(HTMLElement.prototype, 'clientWidth', widthDescriptor)
  }
})

test('declarative virtual collections resolve only the changed keyed window', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  const source = Array.from({ length: 1_000 }, (_, index) => ({
    id: `item-${index}`,
    x: index % 100,
    y: Math.floor(index / 100),
  }))
  const items = ref(source)
  const spatial = ref()
  const keyCalls = { list: 0, grid: 0, masonry: 0, spatial: 0 }
  let rectCalls = 0
  const key = (scope) => (value) => {
    keyCalls[scope] += 1
    return value.id
  }
  const keys = {
    list: key('list'),
    grid: key('grid'),
    masonry: key('masonry'),
    spatial: key('spatial'),
  }
  const getRect = (value) => {
    rectCalls += 1
    return { x: value.x, y: value.y, width: 1, height: 1 }
  }
  const app = createApp({
    render: () => h('div', [
      h(VirtualList, {
        items: items.value,
        getId: keys.list,
        sizePolicy: { kind: 'fixed', extent: 20 },
        initialViewport: { x: 0, y: 0, width: 20, height: 20 },
      }, { item: ({ id }) => id }),
      h(VirtualGrid, {
        items: items.value,
        getId: keys.grid,
        sizePolicy: { kind: 'fixed', extent: 20 },
        lanePolicy: { kind: 'fixed', count: 2 },
        initialViewport: { x: 0, y: 0, width: 40, height: 20 },
      }, { item: ({ id }) => id }),
      h(VirtualMasonry, {
        items: items.value,
        getId: keys.masonry,
        sizePolicy: { kind: 'fixed', extent: 20 },
        lanePolicy: { kind: 'fixed', count: 2 },
        initialViewport: { x: 0, y: 0, width: 40, height: 20 },
      }, { item: ({ id }) => id }),
      h(VirtualSpatial, {
        ref: spatial,
        items: items.value,
        getId: keys.spatial,
        getRect,
        sizeOwnership: 'declared',
        initialViewport: { x: 0, y: 0, width: 20, height: 20 },
      }, { item: ({ id }) => id }),
    ]),
  })

  try {
    app.mount(host)
    await settle()
    Object.keys(keyCalls).forEach((scope) => { keyCalls[scope] = 0 })
    rectCalls = 0
    items.value = [{ id: 'inserted', x: 0, y: 0 }, ...source]
    await settle()
    assert.deepEqual(keyCalls, { list: 1, grid: 1, masonry: 1, spatial: 1 })
    assert.equal(rectCalls, 1_001, 'the rectangle may depend on the index, which changed for every later item')

    Object.keys(keyCalls).forEach((scope) => { keyCalls[scope] = 0 })
    rectCalls = 0
    const changed = [...items.value]
    changed[501] = { ...changed[501], x: 777, y: 888 }
    items.value = changed
    await settle()
    assert.deepEqual(keyCalls, { list: 1, grid: 1, masonry: 1, spatial: 1 })
    assert.equal(rectCalls, 1)
    assert.equal(spatial.value.state.items.at(501).rect.x, 777)
    assert.equal(spatial.value.state.items.at(501).rect.y, 888)
  } finally {
    app.unmount()
    host.remove()
  }
})

test('VirtualSpatial places later items as their new index says after an insertion and a removal', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  const items = shallowRef(['a', 'b', 'c', 'd'])
  const spatial = ref()
  const getRect = (_value, index) => ({ x: 0, y: index * 20, width: 50, height: 20 })
  const app = createApp({
    render: () => h(VirtualSpatial, {
      ref: spatial, items: items.value, getId: (value) => value, getRect, sizeOwnership: 'declared',
      initialViewport: { x: 0, y: 0, width: 50, height: 200 },
    }, { item: ({ id }) => id }),
  })
  const tops = () => Object.fromEntries(spatial.value.state.items.toArray().map(({ id, rect }) => [id, rect.y]))
  try {
    app.mount(host)
    await settle()
    items.value = ['n', 'a', 'b', 'c', 'd']
    await settle()
    assert.deepEqual(tops(), { n: 0, a: 20, b: 40, c: 60, d: 80 })
    items.value = ['b', 'c', 'd']
    await settle()
    assert.deepEqual(tops(), { b: 0, c: 20, d: 40 })
  } finally {
    app.unmount()
    host.remove()
  }
})

test('high-level virtual collections read an item by itself, and only once while the items stay', async () => {
  const layouts = [
    [VirtualList, { sizePolicy: { kind: 'fixed', extent: 20 } }],
    [VirtualGrid, { sizePolicy: { kind: 'fixed', extent: 20 }, lanePolicy: { kind: 'fixed', count: 2 } }],
    [VirtualMasonry, { sizePolicy: { kind: 'fixed', extent: 20 }, lanePolicy: { kind: 'fixed', count: 2 } }],
    [VirtualSpatial, {}],
  ]
  for (const [component, props] of layouts) {
    const host = document.createElement('div')
    document.body.append(host)
    let reads = 0
    const row = (id, index) => ({ get id() { reads += 1; return id }, x: 0, y: index * 20, width: 50, height: 20 })
    const items = shallowRef(['a', 'b', 'c'].map(row))
    const exposed = ref(), turn = ref(0), errors = []
    const app = createApp({
      render: () => h(component, {
        ...props, ref: exposed, items: items.value, 'data-turn': turn.value, initialViewport: { x: 0, y: 0, width: 50, height: 200 },
      }, { item: ({ id }) => id }),
    })
    app.config.errorHandler = error => errors.push(error)
    const shown = () => exposed.value.plan.placements.map(({ id }) => id)
    try {
      app.mount(host)
      await settle()
      assert.deepEqual(shown(), ['a', 'b', 'c'], component.name)
      if (component === VirtualSpatial) {
        assert.deepEqual(exposed.value.state.items.toArray().map(({ rect }) => ({ ...rect })), items.value.map(({ x, y, width, height }) => ({ x, y, width, height })))
      }
      reads = 0
      turn.value += 1
      await settle()
      assert.equal(host.firstElementChild.dataset.turn, '1')
      assert.equal(reads, 0, `${component.name} reads its items again although they are the same`)
      items.value = ['b', 'c', 'd'].map(row)
      await settle()
      assert.deepEqual(shown(), ['b', 'c', 'd'], component.name)
      assert.equal(exposed.value.scrollToID('d').ok, true)
      assert.deepEqual(errors, [])
    } finally {
      app.unmount()
      host.remove()
    }
  }
})

test('high-level virtual collections follow changes made while no scrollport is connected', async () => {
  const layouts = [
    [VirtualList, { sizePolicy: { kind: 'fixed', extent: 20 } }],
    [VirtualList, { sizePolicy: { kind: 'estimated', estimate: (value) => value.size } }],
    [VirtualGrid, { sizePolicy: { kind: 'estimated', estimate: (value) => value.size }, lanePolicy: { kind: 'fixed', count: 2 } }],
    [VirtualMasonry, { sizePolicy: { kind: 'estimated', estimate: (value) => value.size }, lanePolicy: { kind: 'fixed', count: 2 } }],
    [VirtualSpatial, { getRect: (value, index) => ({ x: 0, y: index * value.size, width: 40, height: value.size }), sizeOwnership: 'declared' }],
  ]
  for (const [component, options] of layouts) {
    const host = document.createElement('div')
    document.body.append(host)
    const items = shallowRef(['a0', 'a1', 'a2'].map((id) => ({ id, size: 20 })))
    const exposed = ref()
    const errors = []
    const app = createApp({
      render: () => h(component, {
        ref: exposed, items: items.value, getId: (value) => value.id, scrollport: null,
        initialViewport: { x: 0, y: 0, width: 100, height: 100 }, onError: (error) => errors.push(error), ...options,
      }, { item: ({ id, value }) => `${id}=${value.id}` }),
    })
    const texts = () => [...host.querySelectorAll('[data-part="item"]')].map((element) => element.textContent).sort()
    try {
      app.mount(host)
      await settle()
      assert.deepEqual(texts(), ['a0=a0', 'a1=a1', 'a2=a2'], component.name)
      items.value = [{ id: 'b0', size: 20 }, { id: 'b1', size: 20 }]
      await settle()
      assert.deepEqual(texts(), ['b0=b0', 'b1=b1'], component.name)
      items.value = [{ id: 'b0', size: 20 }, { id: 'b1', size: 30 }, { id: 'b2', size: 20 }]
      await settle()
      assert.deepEqual(texts(), ['b0=b0', 'b1=b1', 'b2=b2'], component.name)
      items.value = []
      await settle()
      assert.deepEqual(texts(), [], component.name)
      assert.deepEqual(errors, [])
      assert.equal(exposed.value.flush().error.code, 'virtualizer-not-connected')
    } finally {
      app.unmount()
      host.remove()
    }
  }
})

test('high-level virtual collections render only entering or changed items on scroll', async () => {
  const descriptors = Object.fromEntries(['clientHeight', 'clientWidth', 'scrollHeight']
    .map((name) => [name, Object.getOwnPropertyDescriptor(HTMLElement.prototype, name)]))
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get() { return 100 } })
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get() { return 100 } })
  Object.defineProperty(HTMLElement.prototype, 'scrollHeight', { configurable: true, get() { return 100_000 } })
  const items = Object.freeze(Array.from({ length: 1_000 }, (_, id) => Object.freeze({ id })))
  const layouts = [
    [VirtualList, { sizePolicy: { kind: 'fixed', extent: 20 } }],
    [VirtualGrid, { sizePolicy: { kind: 'fixed', extent: 20 }, lanePolicy: { kind: 'fixed', count: 4 } }],
    [VirtualMasonry, { sizePolicy: { kind: 'fixed', extent: 20 }, lanePolicy: { kind: 'fixed', count: 4 } }],
    [VirtualSpatial, { sizeOwnership: 'declared',
      getRect: (value) => ({ x: (value.id % 4) * 25, y: Math.floor(value.id / 4) * 20, width: 25, height: 20 }) }],
  ]
  const signature = (placement) => [placement.index, placement.visible, placement.rect.x, placement.rect.y,
    placement.rect.width, placement.rect.height, placement.lane, placement.zIndex].join()

  const byID = (left, right) => left - right
  const scrollAndCollect = async (component, options) => {
    const host = document.createElement('div')
    document.body.append(host)
    const exposed = ref()
    const suffix = ref('')
    const label = ref('item')
    const renders = new Map()
    const Probe = {
      props: { value: Object, placement: Object, label: String, suffix: String },
      setup(props) {
        return () => {
          renders.set(props.value.id, (renders.get(props.value.id) ?? 0) + 1)
          return `${props.label}-${props.value.id}${props.suffix}`
        }
      },
    }
    const app = createApp({
      render: () => {
        // The parent render captures a non-reactive value in a new slot closure.
        const current = suffix.value
        return h(component, { ref: exposed, items, getId: (value) => value.id, overscan: 0,
          initialViewport: { x: 0, y: 0, width: 100, height: 100 }, ...options }, {
          // The slot itself reads reactive state.
          item: ({ value, placement }) => h(Probe, { value, placement, label: label.value, suffix: current }),
        })
      },
    })
    try {
      app.mount(host)
      await settle()
      const root = host.querySelector('[data-virtual-layout][data-part="root"]')
      root.scrollTo = ({ left = root.scrollLeft, top = root.scrollTop }) => {
        root.scrollLeft = left
        root.scrollTop = top
      }
      for (let frame = 0; frame < 4; frame += 1) {
        const before = new Map(exposed.value.plan.placements.map((placement) => [placement.id, signature(placement)]))
        renders.clear()
        root.scrollTop += 8
        exposed.value.flush()
        await settle()
        const after = exposed.value.plan.placements
        const changed = after.filter((placement) => before.get(placement.id) !== signature(placement))
          .map((placement) => placement.id)
        assert.ok(changed.length < after.length, `${component.name} keeps unchanged items in the window`)
        assert.deepEqual([...renders.keys()].sort(byID), changed.sort(byID), component.name)
        assert.ok([...renders.values()].every((count) => count === 1), component.name)
      }
      const texts = () => [...host.querySelectorAll('[data-part="item"]')].map((element) => element.textContent)
      const windowSize = exposed.value.plan.placements.length

      renders.clear()
      label.value = 'row'
      await settle()
      assert.equal(renders.size, windowSize, `${component.name} keeps slot reactivity`)
      assert.ok(texts().every((text) => text.startsWith('row-')))

      renders.clear()
      suffix.value = '!'
      await settle()
      assert.equal(renders.size, windowSize, `${component.name} applies a replaced slot`)
      assert.ok(texts().every((text) => text.endsWith('!')))
    } finally {
      app.unmount()
      host.remove()
    }
  }

  try {
    for (const [component, options] of layouts) await scrollAndCollect(component, options)
  } finally {
    for (const [name, descriptor] of Object.entries(descriptors)) {
      if (descriptor === undefined) delete HTMLElement.prototype[name]
      else Object.defineProperty(HTMLElement.prototype, name, descriptor)
    }
  }
})

test('a replaced items array renders items again that were edited in place', async () => {
  const descriptors = Object.fromEntries(['clientHeight', 'clientWidth', 'scrollHeight']
    .map((name) => [name, Object.getOwnPropertyDescriptor(HTMLElement.prototype, name)]))
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get() { return 100 } })
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get() { return 100 } })
  Object.defineProperty(HTMLElement.prototype, 'scrollHeight', { configurable: true, get() { return 10_000 } })
  const host = document.createElement('div')
  document.body.append(host)
  // Plain objects the slot reads without tracking: only a new array tells the list that one changed.
  const items = shallowRef(Array.from({ length: 100 }, (_, id) => ({ id, text: `item-${id}` })))
  const app = createApp({
    render: () => h(VirtualList, {
      items: items.value, getId: (value) => value.id, overscan: 0, sizePolicy: { kind: 'fixed', extent: 20 },
      initialViewport: { x: 0, y: 0, width: 100, height: 100 },
    }, { item: ({ value }) => h('span', value.text) }),
  })
  try {
    app.mount(host)
    await settle()
    const texts = () => [...host.querySelectorAll('[data-part="item"]')].map((element) => element.textContent)
    assert.equal(texts()[0], 'item-0')

    items.value[0].text = 'edited'
    items.value = [...items.value]
    await settle()
    assert.equal(texts()[0], 'edited')
  } finally {
    app.unmount()
    host.remove()
    for (const [name, descriptor] of Object.entries(descriptors)) {
      if (descriptor === undefined) delete HTMLElement.prototype[name]
      else Object.defineProperty(HTMLElement.prototype, name, descriptor)
    }
  }
})

test('useVirtualizer changes its state without a scrollport and cannot scroll or measure the page', () => {
  const scope = effectScope()
  const state = shallowRef(Object.freeze({ value: 0, generation: 0 }))
  const states = []
  let virtualizer
  scope.run(() => {
    virtualizer = useVirtualizer({
      state,
      onStateChange: (value) => states.push(value),
      strategy: createStrategy(1),
      initialViewport: Object.freeze({ x: 0, y: 0, width: 100, height: 80 }),
    })
  })

  try {
    const changed = virtualizer.mutate(1)
    assert.equal(changed.ok, true)
    assert.equal(state.value, changed.value.state)
    assert.equal(virtualizer.plan.value.generation, state.value.generation, 'the initial plan follows')
    assert.equal(virtualizer.measure([]).ok, true)
    assert.equal(states[0], changed.value.state)
    for (const result of [virtualizer.flush(), virtualizer.scrollTo('missing')]) {
      assert.equal(result.ok, false)
      assert.equal(result.error.code, 'virtualizer-not-connected')
    }
  } finally {
    scope.stop()
  }
  for (const result of [virtualizer.mutate(1), virtualizer.measure([])]) {
    assert.equal(result.error.code, 'virtualizer-not-connected', 'a stopped virtualizer keeps its last state')
  }
})

test('useVirtualizer reconnects physical targets with bounded registration work', async () => {
  const first = document.createElement('div')
  const second = document.createElement('div')
  const surface = document.createElement('div')
  const secondSurface = document.createElement('div')
  const frame = document.createElement('div')
  const item = document.createElement('div')
  document.body.append(first, second, surface, secondSurface, frame, item)
  const scrollport = shallowRef(first)
  const surfaceRef = shallowRef(surface)
  const environment = createTrackedVirtualizerEnvironment()
  const plans = []
  const scope = effectScope()
  let virtualizer
  scope.run(() => {
    virtualizer = useVirtualizer({
      state: shallowRef(Object.freeze({ value: 0, generation: 0 })),
      strategy: createStrategy(1),
      scrollport,
      surface: surfaceRef,
      measure: () => null,
      environment,
      onPlanChange: (plan) => plans.push(plan),
    })
  })

  try {
    await settle()
    const unregisterFrame = virtualizer.registerFrame(frame)
    const unregisterItem = virtualizer.registerItem(item, 'item')
    assert.equal(environment.observers.length, 2)
    assert.equal(environment.observers[0].observeCalls.filter((value) => value === frame).length, 1)
    assert.equal(environment.observers[1].observeCalls.filter((value) => value === item).length, 1)

    first.dispatchEvent(new browserWindow.Event('scroll'))
    const staleFrame = environment.frames.at(-1)
    assert.ok(staleFrame)

    const planCountBeforeRetire = plans.length
    scrollport.value = second
    assert.equal(virtualizer.connection.value, undefined)
    assert.equal(environment.observers[0].disconnectCalls, 1)
    assert.equal(environment.observers[1].disconnectCalls, 1)
    assert.equal(staleFrame.cancelled, true)
    const retiredFlush = virtualizer.flush()
    assert.equal(retiredFlush.ok, false)
    assert.equal(retiredFlush.error.code, 'virtualizer-not-connected')
    staleFrame.callback()
    assert.equal(plans.length, planCountBeforeRetire)

    await settle()
    assert.equal(environment.observers.length, 4)
    assert.equal(environment.observers[2].observeCalls.filter((value) => value === frame).length, 1)
    assert.equal(environment.observers[3].observeCalls.filter((value) => value === item).length, 1)
    assert.equal(virtualizer.scrollport.value, second)

    const observerCount = environment.observers.length
    const stableConnection = virtualizer.connection.value
    scrollport.value = second
    await settle()
    assert.equal(environment.observers.length, observerCount)
    assert.equal(virtualizer.connection.value, stableConnection)

    surfaceRef.value = secondSurface
    assert.equal(virtualizer.connection.value, undefined)
    assert.equal(environment.observers[2].disconnectCalls, 1)
    assert.equal(environment.observers[3].disconnectCalls, 1)
    assert.equal(virtualizer.flush().error.code, 'virtualizer-not-connected')
    await settle()
    assert.equal(environment.observers.length, 6)
    assert.equal(environment.observers[4].observeCalls.filter((value) => value === frame).length, 1)
    assert.equal(environment.observers[5].observeCalls.filter((value) => value === item).length, 1)

    const beforeRapid = environment.observers.length
    scrollport.value = first
    assert.equal(virtualizer.connection.value, undefined)
    assert.equal(environment.observers[4].disconnectCalls, 1)
    assert.equal(environment.observers[5].disconnectCalls, 1)
    scrollport.value = second
    scrollport.value = first
    assert.equal(environment.observers.length, beforeRapid)
    await settle()
    assert.equal(environment.observers.length, beforeRapid + 2)
    assert.equal(virtualizer.scrollport.value, first)
    assert.equal(environment.observers[6].observeCalls.filter((value) => value === frame).length, 1)
    assert.equal(environment.observers[7].observeCalls.filter((value) => value === item).length, 1)

    scrollport.value = null
    assert.equal(virtualizer.connection.value, undefined)
    assert.equal(environment.observers[6].disconnectCalls, 1)
    assert.equal(environment.observers[7].disconnectCalls, 1)
    const nullFlush = virtualizer.flush()
    assert.equal(nullFlush.ok, false)
    assert.equal(nullFlush.error.code, 'virtualizer-not-connected')
    const beforeNullSettle = environment.observers.length
    await settle()
    assert.equal(virtualizer.connection.value, undefined)
    assert.equal(environment.observers.length, beforeNullSettle)

    unregisterFrame()
    unregisterItem()
  } finally {
    scope.stop()
    first.remove()
    second.remove()
    surface.remove()
    secondSurface.remove()
    frame.remove()
    item.remove()
  }
})

test('VirtualizerRoot resolves root, document, external, and null targets reactively', async () => {
  const host = document.createElement('div')
  const external = document.createElement('div')
  document.body.append(host, external)
  const root = ref()
  const target = shallowRef('root')
  const app = createApp({
    render: () => h(VirtualizerRoot, {
      ref: root,
      scrollport: target.value,
      defaultState: Object.freeze({ value: 0, generation: 0 }),
      strategy: createStrategy(1),
      initialViewport: Object.freeze({ x: 0, y: 0, width: 100, height: 80 }),
    }, {
      default: () => h(VirtualizerSurface, null, { default: () => 'surface' }),
    }),
  })

  try {
    app.mount(host)
    await settle()
    const renderedRoot = host.querySelector('[data-part="root"]')
    assert.equal(root.value.scrollport.value, renderedRoot)

    target.value = 'document'
    await settle()
    assert.equal(root.value.scrollport.value, document)
    const observerCount = FakeResizeObserver.observers.size

    target.value = document
    await settle()
    assert.equal(root.value.scrollport.value, document)
    assert.equal(FakeResizeObserver.observers.size, observerCount)

    target.value = external
    await settle()
    assert.equal(root.value.scrollport.value, external)

    target.value = null
    await settle()
    assert.equal(root.value.scrollport.value, null)
    const disconnected = root.value.flush()
    assert.equal(disconnected.ok, false)
    assert.equal(disconnected.error.code, 'virtualizer-not-connected')
  } finally {
    app.unmount()
    host.remove()
    external.remove()
  }
})

test('VirtualizerRoot explicit null never falls back to the rendered root', async () => {
  const host = document.createElement('div')
  const external = document.createElement('div')
  document.body.append(host, external)
  const root = ref()
  const target = shallowRef(null)
  const app = createApp({
    render: () => h(VirtualizerRoot, {
      ref: root,
      scrollport: target.value,
      defaultState: Object.freeze({ value: 0, generation: 0 }),
      strategy: createStrategy(1),
      initialViewport: Object.freeze({ x: 0, y: 0, width: 100, height: 80 }),
    }, {
      default: () => h(VirtualizerSurface, null, { default: () => 'surface' }),
    }),
  })

  try {
    app.mount(host)
    await settle()
    assert.equal(root.value.scrollport.value, null)
    assert.equal(root.value.flush().error.code, 'virtualizer-not-connected')

    target.value = external
    await settle()
    assert.equal(root.value.scrollport.value, external)
    assert.equal(root.value.flush().ok, true)

    target.value = null
    await settle()
    assert.equal(root.value.scrollport.value, null)
    assert.equal(root.value.flush().error.code, 'virtualizer-not-connected')
  } finally {
    app.unmount()
    host.remove()
    external.remove()
  }
})

test('useVirtualizer accepts a document from another realm with its own surface', async () => {
  const foreignWindow = createTestWindow({ url: 'https://frame.sectile.dev/' })
  const foreignDocument = foreignWindow.document
  const surface = foreignDocument.createElement('div')
  foreignDocument.body.append(surface)
  const environment = createTrackedVirtualizerEnvironment()
  const scope = effectScope()
  let virtualizer
  scope.run(() => {
    virtualizer = useVirtualizer({
      state: shallowRef(Object.freeze({ value: 0, generation: 0 })),
      strategy: createStrategy(1),
      scrollport: shallowRef(foreignDocument),
      surface: shallowRef(surface),
      environment,
    })
  })

  try {
    await settle()
    assert.equal(virtualizer.scrollport.value, foreignDocument)
    assert.ok(virtualizer.connection.value)
    assert.equal(virtualizer.flush().ok, true)
  } finally {
    scope.stop()
    surface.remove()
  }
})

test('VirtualizerRoot mounted-element detection is ambient-realm independent', async () => {
  const foreignWindow = createTestWindow({ url: 'https://frame.sectile.dev/' })
  const previousHTMLElement = globalThis.HTMLElement
  const host = document.createElement('div')
  document.body.append(host)
  const root = ref()
  const app = createApp({
    render: () => h(VirtualizerRoot, {
      ref: root,
      defaultState: Object.freeze({ value: 0, generation: 0 }),
      strategy: createStrategy(1),
      initialViewport: Object.freeze({ x: 0, y: 0, width: 100, height: 80 }),
    }, {
      default: () => h(VirtualizerSurface, null, { default: () => 'surface' }),
    }),
  })

  try {
    globalThis.HTMLElement = foreignWindow.HTMLElement
    app.mount(host)
    await settle()
    assert.equal(root.value.scrollport.value, host.querySelector('[data-part="root"]'))
    assert.equal(root.value.flush().ok, true)
  } finally {
    globalThis.HTMLElement = previousHTMLElement
    app.unmount()
    host.remove()
  }
})

test('Vue low-level virtualizer keeps root, header, surface, and footer anatomy stable', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  const root = ref()
  const app = createApp({
    render: () => h(VirtualizerRoot, {
      ref: root,
      defaultState: Object.freeze({ value: 0, generation: 0 }),
      strategy: createStrategy(1),
      initialViewport: Object.freeze({ x: 0, y: 0, width: 100, height: 80 }),
    }, {
      default: () => [
        h(VirtualizerHeader, null, { default: () => 'header' }),
        h(VirtualizerSurface, null, { default: () => 'surface' }),
        h(VirtualizerFooter, null, { default: () => 'footer' }),
      ],
    }),
  })

  try {
    app.mount(host)
    await settle()
    const parts = [...host.querySelectorAll('[data-scope="virtualizer"]')]
      .map((element) => element.getAttribute('data-part'))
    assert.deepEqual(parts, ['root', 'header', 'surface', 'footer'])
    assert.equal(root.value.scrollport.value.getAttribute('data-part'), 'root')
    assert.equal(root.value.surface.value.getAttribute('data-part'), 'surface')
    assert.equal(root.value.flush().ok, true)
  } finally {
    app.unmount()
    host.remove()
  }
})

test('Vue virtualizer owns frame-local state and keeps construction options fixed', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  const root = ref()
  const defaultState = Object.freeze({ value: 0, generation: 0 })
  const strategy = shallowRef(createStrategy(1))
  const changes = []
  const warnings = []
  const previousWarn = console.warn
  console.warn = (message) => warnings.push(message)
  const app = createApp({
    render: () => h(VirtualizerRoot, {
      ref: root,
      defaultState,
      strategy: strategy.value,
      initialViewport: Object.freeze({ x: 0, y: 0, width: 100, height: 80 }),
      onStateChange: (state) => changes.push(state.value),
    }, {
      default: ({ state }) => h(VirtualizerSurface, null, {
        default: () => String(state.value),
      }),
    }),
  })

  try {
    app.mount(host)
    await settle()
    assert.equal(host.textContent, '0')

    const first = root.value.mutate(2)
    await settle()
    assert.equal(first.ok, true)
    assert.equal(host.textContent, '2')
    assert.deepEqual(changes, [2])

    strategy.value = createStrategy(100)
    await settle()
    assert.equal(warnings.length, 1)
    assert.match(warnings[0], /Remount to change strategy\/measure\/initialViewport/)

    root.value.mutate(3)
    await settle()
    assert.equal(host.textContent, '5')
    assert.deepEqual(changes, [2, 5])
  } finally {
    console.warn = previousWarn
    app.unmount()
    host.remove()
  }
})

test('browser anchor verification attributes only native settlement residual to rounding', async () => {
  const { preservesSettledAnchor } = await import('./browser/document-virtual-fixture.mjs')
  const before = 75.65145874023438
  const after = 75.80526733398438
  const write = { top: 24, settledTop: 23.84619140625 }
  assert.equal(preservesSettledAnchor(before, after, write), true)
  assert.equal(preservesSettledAnchor(before, before, { top: 24, settledTop: 24 }), true)
  assert.equal(preservesSettledAnchor(before, after + 0.25, write), false,
    'unexplained anchor movement remains a failure')
  assert.equal(preservesSettledAnchor(before, before, { top: NaN, settledTop: 24 }), false)
})

async function settle() {
  await nextTick()
  await nextTick()
}

function createTrackedVirtualizerEnvironment() {
  let nextHandle = 1
  const frames = []
  const observers = []
  return {
    frames,
    observers,
    requestFrame(callback) {
      const record = {
        handle: nextHandle++,
        callback,
        cancelled: false,
      }
      frames.push(record)
      return record.handle
    },
    cancelFrame(handle) {
      const record = frames.find((entry) => entry.handle === handle)
      if (record !== undefined) record.cancelled = true
    },
    createResizeObserver(callback) {
      const record = {
        callback,
        observeCalls: [],
        unobserveCalls: [],
        disconnectCalls: 0,
        elements: new Set(),
      }
      const observer = {
        observe(element) {
          record.observeCalls.push(element)
          record.elements.add(element)
        },
        unobserve(element) {
          record.unobserveCalls.push(element)
          record.elements.delete(element)
        },
        disconnect() {
          record.disconnectCalls += 1
          record.elements.clear()
        },
      }
      record.observer = observer
      observers.push(record)
      return observer
    },
  }
}

function createStrategy(multiplier) {
  return Object.freeze({
    kind: `test-${multiplier}`,
    tryQuery: (state, input) => success(Object.freeze({
      generation: state.generation,
      contentSize: Object.freeze({ width: 100, height: 80 }),
      viewport: Object.freeze({ ...input.viewport }),
      renderBounds: Object.freeze({ ...input.viewport }),
      placements: Object.freeze([]),
      anchor: null,
    })),
    tryMeasure: (state) => mutation(state),
    tryMutate: (state, { mutation: amount }) => mutation(Object.freeze({
      value: state.value + amount * multiplier,
      generation: state.generation + 1,
    })),
    tryScrollTarget: () => success(Object.freeze({ x: 0, y: 0 })),
  })
}

function mutation(state) {
  return success(Object.freeze({
    state,
    scrollDelta: Object.freeze({ x: 0, y: 0 }),
  }))
}

function success(value) {
  return { ok: true, value }
}
