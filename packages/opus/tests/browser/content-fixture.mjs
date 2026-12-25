// Shows content that depends on a real layout: text that is cut off, options with content of their own, and rulers.
import { CanvasViewport, Listbox, OverflowText, Ruler } from '@sectile/opus'
import '@sectile/opus/styles.css'
import { createApp, h, nextTick, shallowRef } from 'vue'

const long = 'A report name that is far too long for this row, final version'
const events = [
  { value: 'saved', label: 'Saved', at: '09:41' },
  { value: 'locked', label: 'Locked', at: '09:42', disabled: true },
  { value: 'upload', label: 'Upload failed', at: '09:43' },
  { value: 'restored', label: 'Restored', at: '09:44' },
]
const state = shallowRef({})
let app

const views = {
  /** A cut-off name in a scrolling column that clips it, next to a button it may cover, and a name that fits. */
  text: ({ motion, disabled }) => h('div', {
    id: 'column', style: { width: '200px', height: '240px', overflow: 'auto', padding: '40px 0 0 20px', ...(motion && { '--opus-motion-standard': motion }) },
  }, [
    h('div', { style: { display: 'flex' } }, [
      h('button', { id: 'long', style: { flex: 'none', width: '160px' } }, h(OverflowText, { trigger: 'parent', text: long, suffix: '.pdf', disabled })),
      h('button', { id: 'next' }, 'Next'),
    ]),
    h('button', { id: 'short', style: { width: '160px' } }, h(OverflowText, { trigger: 'parent', text: 'Report' })),
    h('div', { style: { height: '600px' } }),
  ]),
  list: ({ rendered }) => h(Listbox, {
    label: 'Events', options: events, selectionMode: 'single', modelValue: state.value.selected ?? [],
    ...(rendered && { renderedItems: rendered }), 'onUpdate:modelValue': (selected) => { state.value = { selected } },
  }, { option: ({ option, selected, disabled }) => [h('time', option.at), h('strong', { 'data-selected': selected, 'data-disabled': disabled }, option.label)] }),
  rulers: () => h('div', { style: { width: '640px' } }, [
    ['plain', { end: 315 }], ['reversed', { end: 315, reverse: true }], ['descending', { start: 315, end: 0 }],
  ].map(([id, props]) => h('div', { id, style: { paddingTop: '20px' } }, h(Ruler, props)))),
  canvas: ({ reverse, view }) => h('div', { style: { width: '480px' } }, h(CanvasViewport, {
    'width': 315, 'height': 410, 'grid': true, 'view': state.value.view ?? view ?? null, 'onUpdate:view': (next) => { state.value = { view: next } },
    'rulers': { x: { reverse: reverse.includes('x') }, y: { reverse: reverse.includes('y') } },
  })),
}

window.opusContent = {
  long: `${long}.pdf`,
  async mount(kind, options = {}) {
    app?.unmount()
    state.value = {}
    app = createApp({ render: () => views[kind](options) })
    app.mount('#app')
    await nextTick()
  },
}
