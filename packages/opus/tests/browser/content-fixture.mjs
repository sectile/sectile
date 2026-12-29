// Shows content that depends on a real layout or a real press: cut-off text, options with content of their own, rulers, steps, menus, panels, the rows and pages of a server, content that is waited for, and pictures.
import {
  AsyncContent, BarChart, CanvasViewport, DataGrid, DataTable, Dialog, Drawer, FileUpload, Image, ImageGroup, Listbox, Menu, MenuButton, Menubar, OverflowText, Pagination,
  Popover, Ruler, SpinButton, StatusBarProgress, TabularFilterPopover, TreeSelect, createChartData, createRemoteTableData, createTableData, useControlledOverlay, usePagedSource,
} from '@sectile/opus'
import '@sectile/opus/styles.css'
import { createApp, h, nextTick, onMounted, shallowRef } from 'vue'

const long = 'A report name that is far too long for this row, final version'
const events = [
  { value: 'saved', label: 'Saved', at: '09:41' },
  { value: 'locked', label: 'Locked', at: '09:42', disabled: true },
  { value: 'upload', label: 'Upload failed', at: '09:43' },
  { value: 'restored', label: 'Restored', at: '09:44' },
]
const Dot = () => h('svg', { viewBox: '0 0 16 16' }, h('circle', { cx: 8, cy: 8, r: 4, fill: 'currentColor' }))
const state = shallowRef({})
let app
const panels = { popover: Popover, dialog: Dialog, drawer: Drawer }
/** A panel whose open state the page sets. It hears what the user asked for, and counts the bodies it was given. */
const Owned = {
  props: ['family'],
  setup(props) {
    const controller = useControlledOverlay({ open: () => state.value.open === true, requestChange: (open) => { window.opusContent.invoked.push(open) } })
    const Body = { setup() { onMounted(() => { window.opusContent.bodies++ }); return () => h('input', { 'aria-label': 'Reason' }) } }
    return () => h('div', { style: { padding: '40px', display: state.value.hidden ? 'none' : undefined } }, h(panels[props.family], {
      controller, title: 'Release', triggerLabel: 'Ask', showClose: true,
    }, { body: () => h(Body) }))
  },
}

const sales = createChartData('bar', {
  data: [{ id: 'apr', month: 'April', sold: 24 }, { id: 'may', month: 'May', sold: 31 }], category: 'month', series: [{ field: 'sold', label: 'Sold' }],
})
const cutRows = createTableData({ columns: [{ id: 'name', label: 'Name', size: 200 }], rows: [{ id: 'a', cells: { name: long } }] })
const bookColumns = [{ id: 'title', label: 'Title' }, { id: 'loans', label: 'Loans', type: 'number', filterable: false }]
const books = Array.from({ length: 23 }, (_, index) => ({ id: `b${index + 1}`, cells: { title: `Book ${index + 1}`, loans: index } }))
const answers = {
  cursors({ cursor, itemsPerPage }, rows) {
    const start = cursor === null ? 0 : Number(cursor)
    return { rows: rows.slice(start, start + itemsPerPage), nextCursor: start + itemsPerPage < rows.length ? String(start + itemsPerPage) : null }
  },
  total: ({ page, itemsPerPage }, rows) => ({ rows: rows.slice((page - 1) * itemsPerPage, page * itemsPerPage), total: rows.length }),
}
/** Keeps a request until the page answers it, also after it was given up. */
const hold = ({ page, cursor }, signal, answer) => new Promise((resolve, reject) => {
  window.opusContent.requests.push({ signal, page, cursor, answer: () => resolve(answer()), fail: () => reject(new Error('The server is away.')) })
})
/** The same books for a table or a grid, and for a list that has only pages. */
const servers = Object.fromEntries(Object.entries(answers).map(([kind, answer]) => [kind, {
  data: createRemoteTableData({ columns: bookColumns, source: {
    read({ access, query }, { signal }) {
      const rows = books.filter(({ cells }) => query.filters.every(({ value }) => cells.title.includes(value)))
      if (query.sort[0]?.direction === 'descending') rows.reverse()
      return hold(access, signal, () => answer(access, rows))
    },
  } }),
  pages: { read: (request, { signal }) => hold(request, signal, () => { const { rows, ...rest } = answer(request, books); return { items: rows, ...rest } }) },
}]))
/** A list of the books with the pager that belongs to it. */
const Pages = {
  props: ['kind'],
  setup({ kind }) {
    const { content, pagination } = usePagedSource(servers[kind].pages, { itemsPerPage: 5 })
    return () => [
      h(AsyncContent, { state: content.value }, { default: ({ data }) => h('ul', data.map(book => h('li', { key: book.id }, book.cells.title))) }),
      h(Pagination, pagination.value),
    ]
  },
}

const views = {
  /**
   * A cut-off name in a scrolling column that clips it, next to a button it may cover, and a name that fits. The column
   * holds both buttons whole, because Safari scrolls it sideways otherwise when one takes the focus.
   */
  text: ({ motion, disabled }) => h('div', {
    id: 'column', style: { width: '260px', height: '240px', overflow: 'auto', padding: '40px 0 0 20px', ...(motion && { '--opus-motion-standard': motion }) },
  }, [
    h('div', { style: { display: 'flex' } }, [
      h('button', { id: 'long', style: { flex: 'none', width: '160px' } }, h(OverflowText, { trigger: 'parent', text: long, suffix: '.pdf', disabled })),
      h('button', { id: 'next' }, 'Next'),
    ]),
    h('button', { id: 'short', style: { width: '160px' } }, h(OverflowText, { trigger: 'parent', text: 'Report' })),
    h('div', { style: { height: '600px' } }),
  ]),
  /** Every kind of place that cuts a text, too narrow for it. */
  cuts: () => h('div', { style: { display: 'grid', gap: '24px', width: '220px', padding: '20px' } }, Object.entries({
    text: () => h(OverflowText, { text: long }),
    tree: () => h(TreeSelect, { label: 'Report', nodes: [{ id: 'long', parentID: null, label: long }], modelValue: 'long' }),
    progress: () => h(StatusBarProgress, { label: long, value: 40 }),
    status: () => h(FileUpload, { file: new File(['a'], 'a.pdf'), adapter: { upload: () => new Promise(() => {}) } }, { status: () => long }),
    table: () => h(DataTable, { label: 'Reports', data: cutRows }),
    grid: () => h(DataGrid, { label: 'Report grid', data: cutRows }),
  }).map(([id, render]) => h('div', { id, style: { minWidth: 0 } }, render()))),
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
  /** The same commands in a popup menu, a menubar's submenu and an inline menu, with marks, icons, a submenu and plain rows. */
  menus: ({ sheet }) => {
    const { grid = true, size = 'small', inner = false } = state.value
    const rows = (parentID) => [
      { id: 'grid', label: 'Grid', shortcut: 'G', checked: grid }, { id: 'icon', label: 'Reset', icon: Dot },
      { id: 'small', label: 'Small', radio: true, checked: size === 'small', separatorBefore: true },
      { id: 'large', label: 'Large', radio: true, checked: size === 'large' },
      { id: 'plain', label: 'Close', separatorBefore: true }, { id: 'off', label: 'Snap', checked: true },
      { id: 'more', label: 'More' }, { id: 'inner', label: 'Guides', parentID: 'more', checked: inner },
    ].map((item) => ({ ...item, parentID: item.parentID ?? parentID }))
    const props = {
      disabledItems: ['off'], onInvoke: (id) => {
        window.opusContent.invoked.push(id)
        if (id === 'grid') state.value = { ...state.value, grid: !grid }
        if (id === 'inner') state.value = { ...state.value, inner: !inner }
        if (id === 'small' || id === 'large') state.value = { ...state.value, size: id }
      },
    }
    return h('div', { style: { display: 'flex', alignItems: 'start', gap: '180px' } }, [
      h(MenuButton, { ...props, id: 'button', label: 'View', triggerLabel: 'View', items: rows(null), sheet }),
      h('div', { id: 'bar' }, h(Menubar, { ...props, items: [{ id: 'view', label: 'View', parentID: null }, { id: 'pin', label: 'Pin', parentID: null, checked: grid }, ...rows('view')] })),
      h('div', { id: 'inline' }, h(Menu, { ...props, items: rows(null) })),
    ])
  },
  owned: ({ family }) => h(Owned, { family }),
  /** What the pointer shows for a moment in a dialog: the whole of a cut-off name, and the values of a chart. */
  covered: () => h(Dialog, { title: 'Release', triggerLabel: 'Ask', style: { '--opus-motion-standard': '0s' } }, { body: () => [
    h('button', { id: 'long', style: { width: '160px' } }, h(OverflowText, { trigger: 'parent', text: long })),
    h('div', { id: 'chart', style: { width: '320px' } }, h(BarChart, { ...sales, label: 'Sales', tooltip: true })),
  ] }),
  steps: ({ value, max }) => h(SpinButton, {
    'label': 'Copies', 'min': 0, max, 'modelValue': state.value.value ?? value, 'onUpdate:modelValue': (next) => { state.value = { value: next } },
  }),
  /** 23 books in a table, a grid or a list, whose server waits for the page to answer, with cursors or with a total. */
  books: ({ shape, kind }) => shape === 'list' ? h(Pages, { kind }) : h(shape === 'grid' ? DataGrid : DataTable, {
    label: 'Books', data: servers[kind].data, pageSize: 5, filterPopover: TabularFilterPopover,
  }),
  /** Content with a height of its own, whose state the page sets, above a paragraph that must not move. */
  content: ({ shaped }) => h('div', { style: 'inline-size: 400px;' }, [
    h('p', { id: 'before' }, 'Before'),
    h(AsyncContent, {
      id: 'content', style: 'min-block-size: 200px;', state: { status: 'idle', ...state.value, retry: () => { window.opusContent.invoked.push('retry') } },
    }, {
      default: ({ data }) => h('ul', { style: 'margin: 0; padding: 0; list-style: none;' }, data.map(item => h('li', [item, h('button', 'Open')]))),
      ...shaped && { loading: () => h('ul', { 'style': 'margin: 0; padding: 0; list-style: none;', 'aria-hidden': 'true' }, [h('li', 'Order'), h('li', 'Order')]) },
    }),
    h('p', { id: 'after' }, h('button', 'After')),
  ]),
  /** Pictures that a server answers later, each with a size of its own in a place of its own. */
  frames: ({ frames }) => frames.map(([props, place], index) => h('div', { class: 'place', style: place }, h(Image, { src: `/picture/${index}`, alt: 'Picture', ...props }))),
  /** Pictures that appear together. The page adds and removes some of them. */
  together: () => h('div', h(ImageGroup, () => (state.value.names ?? ['a', 'b', 'c']).map(name => h(Image, { key: name, src: `/picture/${name}`, alt: name, width: 90, height: 60 }, {
    loading: () => h('i', 'Loading'),
  })))),
}

window.opusContent = {
  long: `${long}.pdf`,
  /** Whether the box of a text shows an ellipsis where it cuts the line, and whether the line has moved. */
  line(box) {
    const { textOverflow, textIndent } = getComputedStyle(box)
    return { cut: textOverflow === 'ellipsis', moved: box.scrollLeft !== 0 || textIndent !== '0px' || box.closest('[data-revealed]') !== null }
  },
  invoked: [],
  requests: [],
  bodies: 0,
  set(next) { state.value = { ...state.value, ...next } },
  async mount(kind, options = {}) {
    app?.unmount()
    state.value = {}
    this.invoked = []
    this.requests = []
    this.bodies = 0
    app = createApp({ render: () => views[kind](options) })
    app.mount('#app')
    await nextTick()
  },
}
