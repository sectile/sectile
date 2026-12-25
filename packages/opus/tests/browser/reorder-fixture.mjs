// Lists that are dragged with a real pointer: rows that are also buttons, a row that keeps its place, and lists that scroll.
import {
  ReorderEdgeScroll, ReorderFeedback, ReorderGroup, SequenceReorder, SequenceReorderHandle, SequenceReorderItem, Tabs, TreeReorder, TreeReorderItem,
} from '@sectile/opus'
import '@sectile/opus/styles.css'
import { createApp, h, nextTick, shallowRef } from 'vue'

const rows = count => Array.from({ length: count }, (_, index) => `r${index}`)
const block = style => ({ boxSizing: 'border-box', ...style })
let app, items, clicks, scroller

/** A list whose rows are buttons, as in the reports: a click selects a row and a drag moves it. */
function list({ count, orientation = 'vertical', fixed, size }) {
  const horizontal = orientation === 'horizontal'
  items = shallowRef(rows(count))
  return () => h('div', {
    id: 'scroller', ref: (element) => { scroller = element },
    style: size && block({ [horizontal ? 'width' : 'height']: `${size}px`, [horizontal ? 'height' : 'width']: '240px', overflow: 'auto' }),
  }, [h(SequenceReorder, {
    'items': items.value, 'onUpdate:items': (next) => { items.value = next }, 'handleOnly': true, 'semantics': 'none', 'activationDistance': 4, orientation,
  }, { default: ({ interaction, refreshDropTarget }) => [
    h('ul', { style: block({ display: 'flex', flexDirection: horizontal ? 'row' : 'column', width: horizontal ? 'max-content' : 'auto', margin: 0, padding: 0 }) },
      items.value.map(id => h(SequenceReorderItem, { key: id, value: id, as: 'li', fixed: id === fixed, style: block({ padding: 0, minHeight: 0, flex: 'none' }) }, () =>
        h(SequenceReorderHandle, { asChild: true, label: id }, () =>
          h('button', { style: block({ width: horizontal ? '80px' : '100%', height: '40px' }), onClick: () => clicks.push(id) }, id))))),
    size && h(ReorderEdgeScroll, { viewport: scroller ?? null, interaction, refreshDropTarget }),
    h(ReorderFeedback, { interaction }),
  ] })])
}

/** Two columns that scroll on their own, with one part for each. */
function board() {
  const ids = side => rows(12).map(id => `${side}-${id}`)
  items = shallowRef([...['left', 'right'].map(id => ({ id, parentID: null })), ...['left', 'right'].flatMap(parentID => ids(parentID).map(id => ({ id, parentID })))])
  const columns = shallowRef({})
  return () => h(TreeReorder, {
    'nodes': items.value, 'onUpdate:nodes': (next) => { items.value = next }, 'layout': 'columns', 'label': 'Board', 'style': { display: 'flex' },
  }, { default: ({ getChildren, interaction, getPreviewState, refreshDropTarget }) => [
    ...['left', 'right'].map(side => h('div', {
      id: side, key: side, style: block({ width: '200px', height: '200px', overflowY: 'auto' }),
      ref: (element) => { if (columns.value[side] !== element) columns.value = { ...columns.value, [side]: element } },
    }, [h(ReorderGroup, { parentID: side, interaction, getPreviewState }, () => getChildren(side).map(id => h(TreeReorderItem, { key: id, value: id }, () => id)))])),
    ...['left', 'right'].map(side => h(ReorderEdgeScroll, { key: `${side} edge`, viewport: columns.value[side] ?? null, interaction, refreshDropTarget })),
    h(ReorderFeedback, { interaction }),
  ] })
}

function tabs() {
  items = shallowRef(rows(20))
  return () => h('div', { style: { width: '320px' } }, [h(Tabs, {
    items: items.value.map(value => ({ value, label: `Tab ${value}` })), defaultValue: 'r0', label: 'Tabs', reorderable: true, onReorderRequest: (next) => { items.value = [...next] },
  })])
}

window.opusReorder = {
  async mount(kind, options) {
    app?.unmount()
    clicks = []
    scroller = undefined
    const view = { list, board, tabs }[kind](options ?? {}), started = shallowRef(0)
    app = createApp({ render: () => (started.value, view()) })
    app.mount('#app')
    // The first render has no scroll container yet.
    started.value = 1
    await nextTick()
  },
  read: () => ({ order: items.value.map(item => item.id ?? item), clicks: [...clicks] }),
}
