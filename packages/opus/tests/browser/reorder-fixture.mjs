// Lists that are dragged with a real pointer: rows that are also buttons, a row that keeps its place, and lists that scroll.
import {
  ReorderFeedback, ReorderGroup, SequenceReorder, SequenceReorderHandle, SequenceReorderItem, Tabs, TagsInput, TreeReorder, TreeReorderDropTarget, TreeReorderItem,
  createDataTableComponents, createTabularSource, useDataTable,
} from '@sectile/opus'
import '@sectile/opus/styles.css'
import { createApp, h, nextTick, shallowRef } from 'vue'

const rows = count => Array.from({ length: count }, (_, index) => `r${index}`)
const block = style => ({ boxSizing: 'border-box', ...style })
let app, items, clicks

/**
 * A list whose rows are buttons, as in the reports: a click selects a row and a drag moves it. `size` puts it in a
 * container that scrolls, `before` and `after` leave room around the list inside it.
 */
function list({ count, orientation = 'vertical', fixed, size, before = 0, after = 0, edgeScroll = true }) {
  const horizontal = orientation === 'horizontal'
  items = shallowRef(rows(count))
  return () => h('div', {
    id: 'scroller',
    style: size && block({ [horizontal ? 'width' : 'height']: `${size}px`, [horizontal ? 'height' : 'width']: '240px', overflow: 'auto' }),
  }, [
    before > 0 && h('div', { style: { height: `${before}px` } }),
    h(SequenceReorder, {
      'items': items.value, 'onUpdate:items': (next) => { items.value = next }, 'handleOnly': true, 'semantics': 'none', 'activationDistance': 4, orientation, edgeScroll,
    }, { default: ({ interaction }) => [
      h('ul', { style: block({ display: 'flex', flexDirection: horizontal ? 'row' : 'column', width: horizontal ? 'max-content' : 'auto', margin: 0, padding: 0 }) },
        items.value.map(id => h(SequenceReorderItem, { key: id, value: id, as: 'li', fixed: id === fixed, style: block({ padding: 0, minHeight: 0, flex: 'none' }) }, () =>
          h(SequenceReorderHandle, { asChild: true, label: id }, () =>
            h('button', { style: block({ width: horizontal ? '80px' : '100%', height: '40px' }), onClick: () => clicks.push(id) }, id))))),
      h(ReorderFeedback, { interaction }),
    ] }),
    after > 0 && h('div', { style: { height: `${after}px` } }),
  ])
}

/** Two columns that scroll on their own. */
function board() {
  const ids = side => rows(12).map(id => `${side}-${id}`)
  items = shallowRef([...['left', 'right'].map(id => ({ id, parentID: null })), ...['left', 'right'].flatMap(parentID => ids(parentID).map(id => ({ id, parentID })))])
  return () => h(TreeReorder, {
    'nodes': items.value, 'onUpdate:nodes': (next) => { items.value = next }, 'layout': 'columns', 'label': 'Board', 'style': { display: 'flex' },
  }, { default: ({ getChildren, interaction, getPreviewState }) => [
    ...['left', 'right'].map(side => h('div', {
      id: side, key: side, style: block({ width: '200px', height: '200px', overflowY: 'auto' }),
    }, [h(ReorderGroup, { parentId: side, interaction, getPreviewState }, () => getChildren(side).map(id => h(TreeReorderItem, { key: id, value: id }, () => id)))])),
    h(ReorderFeedback, { interaction }),
  ] })
}

/** Cards that show their number, in columns with a gap between and around the cards. The second column is empty. */
function numbered({ target }) {
  items = shallowRef([{ id: 'left', parentID: null }, { id: 'right', parentID: null }, ...rows(4).map(id => ({ id, parentID: 'left' }))])
  const card = ({ id, position }) => h('span', { 'data-number': position }, `${position} ${id}`)
  const cards = (side, { getChildren, interaction, getPreviewState }) => [h(ReorderGroup, { parentId: side, interaction, getPreviewState, style: { display: 'grid', gap: '12px' } }, {
    default: () => getChildren(side).map(id => h(TreeReorderItem, { key: id, value: id }, { default: ({ position }) => card({ id, position }) })),
    preview: card,
  })]
  return () => h(TreeReorder, {
    'nodes': items.value, 'onUpdate:nodes': (next) => { items.value = next }, 'layout': 'columns', 'label': 'Board', 'style': { display: 'flex', gap: '40px', alignItems: 'start' },
  }, { default: scope => [
    ...['left', 'right'].map(side => h(target ? TreeReorderDropTarget : 'div', {
      ...target && { parentId: side }, id: side, key: side, style: block({ width: '200px', padding: '12px' }),
    }, () => cards(side, scope))),
    h(ReorderFeedback, { interaction: scope.interaction, getPreviewState: scope.getPreviewState }, { lift: card }),
  ] })
}

/** Lists whose text, size or own property differs from the page. The copy under the pointer has to look the same. */
function styled({ kind }) {
  items = shallowRef(rows(3))
  const lists = {
    list: () => h(SequenceReorder, { items: items.value, label: 'List' }, { default: ({ interaction, getPreviewState }) => [
      h(ReorderGroup, { as: 'ul', interaction, getPreviewState }, {
        default: () => items.value.map(id => h(SequenceReorderItem, { key: id, value: id, as: 'li' }, () => h('span', { style: 'text-indent: var(--row-indent)' }, id))),
        preview: ({ id }) => h('span', id),
      }),
      h(ReorderFeedback, { interaction, liftProperties: ['--row-indent'] }, { lift: ({ id }) => h('span', { style: 'text-indent: var(--row-indent)' }, id) }),
    ] }),
    tabs: () => h(Tabs, { items: items.value.map(value => ({ value, label: value })), defaultValue: 'r0', label: 'Tabs', size: 'xl', reorderable: true }),
    tags: () => h(TagsInput, { modelValue: items.value, label: 'Tags', size: 'xs', reorderable: true }),
  }
  return () => h('div', { style: { 'font': '700 13px/1.4 serif', 'letterSpacing': '1px', 'color': 'rgb(200, 0, 0)', '--row-indent': '7px' } }, [lists[kind]()])
}

function tabs() {
  items = shallowRef(rows(20))
  return () => h('div', { style: { width: '320px' } }, [h(Tabs, {
    items: items.value.map(value => ({ value, label: `Tab ${value}` })), defaultValue: 'r0', label: 'Tabs', reorderable: true, onReorderRequest: (next) => { items.value = [...next] },
  })])
}

/** A table that is wider and taller than its place, whose first column is pinned and whose columns move by their headers. */
function table() {
  const ids = rows(12)
  const columns = ids.map((id, index) => ({ id, size: 140, minSize: 140, ...index === 0 && { initialPin: 'start' } }))
  const Table = createDataTableComponents(useDataTable({
    source: createTabularSource({ columns, source: { read: () => ({
      rows: Array.from({ length: 30 }, (_, row) => ({ kind: 'leaf', id: `row-${row}`, parentGroupID: null, depth: 0, cells: Object.fromEntries(ids.map(id => [id, `${id} ${row}`])) })),
    }) } }),
    defaultAccessState: { kind: 'page', page: 1, itemsPerPage: 30, cursor: null, visibleRowCount: null, pagination: null },
  }))
  items = shallowRef(ids)
  return () => h('div', { 'id': 'scroller', 'data-opus-tabular-scroll': '', 'style': block({ width: '480px', height: '240px', overflow: 'auto' }) }, [
    h(Table.Provider, () => h(Table.Root, { 'aria-label': 'Table' }, { default: ({ columns: shown }) => {
      items.value = [...shown]
      return [
        h(Table.Header, () => h(Table.HeaderRow, () => shown.map(id => h(Table.ColumnHeader, { key: id, column: id, reorderable: true }, () => id)))),
        h(Table.Body, null, { default: ({ row }) => shown.map(id => h(Table.Cell, { key: id, column: id }, () => row.cells[id])) }),
      ]
    } })),
  ])
}

window.opusReorder = {
  async mount(kind, options) {
    app?.unmount()
    clicks = []
    window.scrollTo(0, 0)
    app = createApp({ setup: () => ({ list, board, numbered, styled, tabs, table }[kind](options ?? {})) })
    app.mount('#app')
    await nextTick()
    // Tabs, tags and the columns of a table fetch reordering once they have appeared.
    while (document.querySelector('[data-reorder-id]') === null) await new Promise(requestAnimationFrame)
  },
  read: () => ({ order: items.value.map(item => item.id ?? item), clicks: [...clicks] }),
}
