import assert from 'node:assert/strict'
import test from 'node:test'
import { createRenderer, markRaw, nextTick, shallowRef } from 'vue'
import ChartSelectionPreview from '../dist/components/chart/UIChartSelectionPreview.vue.js'
import { chartPointerNavigationKey } from '../dist/components/chart/chart.navigation.js'

test('drag selection draws the DOM-owned region inside a scaled and scrolled chart', async t => {
  const canvas = { getBoundingClientRect: () => ({ left: 112, top: 56, width: 160, height: 60 }) }
  const host = {
    offsetWidth: 400, offsetHeight: 320, clientLeft: 4, clientTop: 8, scrollLeft: 20, scrollTop: 16,
    ownerDocument: { defaultView: null },
    getBoundingClientRect: () => ({ left: 100, top: 50, width: 200, height: 80 }),
    querySelector: () => canvas,
  }
  const preview = markRaw({ parentElement: null, props: {} })
  const navigation = shallowRef(null)
  const app = createRenderer({
    createElement: () => preview,
    insert(child, parent) { child.parentElement = parent },
    remove(child) { child.parentElement = null },
    parentNode: child => child.parentElement,
    nextSibling: () => null,
    patchProp(node, key, _previous, value) { node.props[key] = value },
  }).createApp(ChartSelectionPreview, { scope: { projection: { viewport: { width: 160, height: 60 } } } })
  app.provide(chartPointerNavigationKey, navigation)
  app.mount(host)
  t.after(() => app.unmount())

  navigation.value = { mode: 'select', axes: ['x', 'y'] }
  await nextTick()
  assert.equal(preview.props.hidden, true)

  // Viewport pixels map to the host's local frame: the canvas sits at 24,24 and the host is scaled 2×4.
  navigation.value = { mode: 'select', axes: ['x', 'y'], region: { x: 20, y: 12, width: 120, height: 38 } }
  await nextTick()
  assert.equal(preview.props.hidden, false)
  assert.deepEqual(preview.props.style, { translate: '80px 80px', width: '240px', height: '152px' })

  navigation.value = null
  await nextTick()
  assert.equal(preview.props.hidden, true)

  navigation.value = { mode: 'zoom-region', axes: ['x'], region: { x: 20, y: 0, width: 10, height: 60 } }
  await nextTick()
  assert.equal(preview.props.hidden, true)
})
