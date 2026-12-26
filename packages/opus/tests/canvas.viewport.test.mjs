import assert from 'node:assert/strict'
import test from 'node:test'
import { createRenderer, nextTick, reactive, shallowRef } from 'vue'
import { useCanvasViewportView } from '../dist/components/canvas/canvas-viewport.view.js'

class GestureSurface extends EventTarget {
  nodeType = 1
  namespaceURI = 'http://www.w3.org/1999/xhtml'
  isConnected = true
  clientWidth = 400
  clientHeight = 300
  ownerDocument = Object.assign(new EventTarget(), {
    defaultView: Object.assign(new EventTarget(), {
      getComputedStyle: () => ({
        width: `${this.clientWidth}px`, height: `${this.clientHeight}px`, lineHeight: '20px',
        paddingTop: '0px', paddingRight: '0px', paddingBottom: '0px', paddingLeft: '0px',
        borderTopWidth: '0px', borderRightWidth: '0px', borderBottomWidth: '0px', borderLeftWidth: '0px',
      }),
    }),
  })

  getClientRects() { return [this.getBoundingClientRect()] }
  /** How much larger an ancestor shows the surface. */
  shown = 1
  getBoundingClientRect() { return { left: 0, top: 0, width: this.clientWidth * this.shown, height: this.clientHeight * this.shown } }
  getRootNode() { return this.ownerDocument }
  matches() { return false }
  focus() {}
  setPointerCapture() {}
  releasePointerCapture() {}

  pointer(type, pointerId, clientX, clientY) {
    const event = Object.assign(new Event(type, { cancelable: true }), {
      pointerId, pointerType: 'touch', button: 0, isPrimary: pointerId === 1, clientX, clientY,
    })
    this.dispatchEvent(event)
  }
}

async function mount(t, options = {}) {
  const surface = new GestureSurface()
  const area = shallowRef(null)
  const props = reactive({ width: 200, height: 100, interactive: true, pixelsPerUnit: 1, ...options })
  const view = shallowRef({ x: 0, y: 0, zoom: 100 })
  let viewport
  const app = createRenderer({ insert() {}, remove() {}, createComment: () => ({}) }).createApp({
    setup() {
      viewport = useCanvasViewportView(area, props, view)
      return () => null
    },
  })
  app.mount({})
  t.after(() => app.unmount())
  area.value = surface
  await nextTick()
  return { surface, props, view, viewport }
}

const close = (actual, expected, message) => {
  for (const key of Object.keys(expected)) assert.ok(Math.abs(actual[key] - expected[key]) < 1e-9, `${message ?? ''} ${key}: ${actual[key]} instead of ${expected[key]}`)
}

test('a canvas pinch zooms around its moving midpoint and clears on capture loss', async t => {
  const { surface, props, view, viewport } = await mount(t)

  surface.pointer('pointerdown', 1, 150, 140)
  surface.pointer('pointerdown', 2, 250, 140)
  surface.pointer('pointermove', 2, 300, 140)
  // 25 and 5 pixels of the screen at one and a half pixels for each unit of the sheet.
  const pinched = { x: 25 / 1.5, y: 5 / 1.5, zoom: 150 }
  close(view.value, pinched)
  close(viewport.origin.value, { x: 75, y: 80 })
  assert.equal(viewport.panning.value, true)

  surface.pointer('lostpointercapture', 1, 150, 140)
  surface.pointer('pointermove', 2, 310, 150)
  assert.equal(viewport.panning.value, false)
  close(view.value, pinched)

  props.interactive = false
  await nextTick()
  close(viewport.origin.value, { x: 75, y: 80 })
  viewport.zoomBy(-1000)
  assert.equal(view.value.zoom, 25)
})

test('the same place of the sheet stays in the middle of an area of another size', async t => {
  const { surface, view, viewport } = await mount(t, { pixelsPerUnit: undefined })
  view.value = { x: -30, y: 10, zoom: 200 }
  /** The place of the sheet in the middle of the area, in units from the middle of the sheet. */
  const middle = () => {
    const { size, origin, scale, sheet } = viewport
    return {
      x: (size.value.width / 2 - origin.value.x - sheet.value.width / 2) / scale.value,
      y: (size.value.height / 2 - origin.value.y - sheet.value.height / 2) / scale.value,
    }
  }
  close(middle(), { x: 30, y: -10 })
  const scale = viewport.scale.value
  viewport.size.value = { width: 800, height: 600 }
  assert.notEqual(viewport.scale.value, scale, 'a sheet without its own scale follows the area')
  close(middle(), { x: 30, y: -10 })
  assert.equal(surface.isConnected, true)
})

test('a drag or a pinch past a limit and back ends where it began', async t => {
  const { surface, view } = await mount(t)
  surface.pointer('pointerdown', 1, 200, 150)
  surface.pointer('pointermove', 1, 2_000, 150)
  assert.ok(view.value.x < 300, 'an edge of the sheet stays in the area')
  surface.pointer('pointermove', 1, 210, 150)
  close(view.value, { x: 10, y: 0, zoom: 100 })
  surface.pointer('pointerup', 1, 210, 150)

  view.value = { x: 0, y: 0, zoom: 100 }
  surface.pointer('pointerdown', 1, 150, 150)
  surface.pointer('pointerdown', 2, 250, 150)
  surface.pointer('pointermove', 2, 1_150, 150)
  assert.equal(view.value.zoom, 400)
  surface.pointer('pointermove', 2, 250, 150)
  close(view.value, { x: 0, y: 0, zoom: 100 })
  // The finger that stays starts a drag of its own from what shows.
  surface.pointer('pointermove', 2, 350, 150)
  const { x, zoom } = view.value
  surface.pointer('pointerup', 2, 350, 150)
  surface.pointer('pointermove', 1, 160, 150)
  assert.equal(view.value.zoom, zoom)
  if (view.value.x !== x) close(view.value, { x: x + 10 / (zoom / 100) })
})

test('a wheel moves the sheet as far as a drag of the same pixels, whatever its unit and the scale around it', async t => {
  const { surface, view, viewport } = await mount(t)
  const original = globalThis.getComputedStyle
  globalThis.getComputedStyle = surface.ownerDocument.defaultView.getComputedStyle
  t.after(() => { globalThis.getComputedStyle = original })
  surface.matches = selector => selector === ':focus'
  const wheel = (deltaX, deltaY, deltaMode = 0) => {
    view.value = { x: 0, y: 0, zoom: 100 }
    let prevented = false
    viewport.wheel({ deltaX, deltaY, deltaMode, clientX: 200, clientY: 150, ctrlKey: false, altKey: false, metaKey: false,
      defaultPrevented: false, cancelable: true, currentTarget: surface, preventDefault() { prevented = true } })
    return prevented
  }
  assert.equal(wheel(0, 30), true)
  close(view.value, { x: 0, y: -30 })
  wheel(0, 2, 1)
  close(view.value, { x: 0, y: -40 }, 'two lines of twenty pixels')
  wheel(0.25, 0, 2)
  close(view.value, { x: -100, y: 0 }, 'a quarter of a page')
  surface.shown = 2
  wheel(0, 30)
  close(view.value, { x: 0, y: -15 }, 'an ancestor that doubles the area')
})
