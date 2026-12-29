// Measures the layout of Opus components: preferred widths, control sizes, and the columns of a table and a grid.
import {
  Accordion, Calendar, CascadeSelect, CheckboxGroup, CheckboxTree, ColorPicker, Combobox, CommandPalette, DateField, DateRangeField, DateTimeField, Disclosure,
  AlertDialog, Carousel, Dialog, DisclosureTrigger, Drawer, Feed, FileInput, FileUpload, FormField, HostProvider, IconButton, Listbox, Menu, MenuButton, Menubar, Meter, MultiThumbSlider, NumberField,
  Pagination, Popover, QuantityField, RadioGroup, SearchField, Select, Sheet, Slider, SpinButton, Stepper, Switch, Tabs, TagsInput, TextField, ThemeProvider,
  TimeRangeField, Timer, ToggleGroup, TreeSelect, TreeView, VirtualGrid, VirtualList, createDataGridComponents,
  createDataTableComponents, useDataGrid, useDataTable,
} from '@sectile/opus'
import { CanvasViewport } from '@sectile/opus/canvas'
import { WorkspaceInspectorSection } from '@sectile/opus/workspace'
import '@sectile/opus/styles.css'
import { createApp, h, nextTick, shallowRef } from 'vue'
import { edged, edgedButtons, sized, withoutDefault } from './sized-controls.mjs'
import { foreignText } from './theme-text.mjs'

const label = 'Label'
const options = [{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta' }]
const nodes = [{ id: 'a', label: 'Alpha', parentID: null }, { id: 'b', label: 'Beta', parentID: 'a' }]
const metres = { label, unit: 'metre', unitSystem: 'metric', modelValue: { value: '1', unit: 'metre' } }

/** Controls that have a width of their own. */
const preferred = {
  'accordion': () => h(Accordion, { type: 'single', items: options }),
  'calendar': () => h(Calendar, { label }),
  'cascade-select': () => h(CascadeSelect, { inline: true, label, nodes }),
  'checkbox-group': () => h(CheckboxGroup, { label, options }),
  'checkbox-tree': () => h(CheckboxTree, { label, nodes }),
  'color-picker': () => h(ColorPicker, { label }),
  'combobox': () => h(Combobox, { label, options }),
  'combobox-clearable': () => h(Combobox, { label, options, clearable: true }),
  'command-palette': () => h(CommandPalette, { inline: true, label, groups: [{ id: 'g', label, items: [{ id: 'a', label: 'Alpha', description: 'A rather long description of a command' }] }] }),
  'date-field': () => h(DateField, { label }),
  'date-range-field': () => h(DateRangeField, { label }),
  'date-time-field': () => h(DateTimeField, { label }),
  'disclosure': () => h(Disclosure, { variant: 'outline' }, () => h(DisclosureTrigger, null, () => label)),
  'feed': () => h(Feed, { label, items: ['a'] }),
  'file-upload': () => h(FileUpload, { label }),
  'listbox': () => h(Listbox, { label, options: [{ value: 'a', label: 'A rather long document name.pdf' }] }),
  'menu': () => h(Menu, { label, items: [{ id: 'a', label: 'A command with a rather long name', parentID: null }] }),
  'meter': () => h(Meter, { label, value: '3' }),
  'multi-thumb-slider': () => h(MultiThumbSlider, { label, thumbs: ['a', 'b'], min: '0', max: '9', step: '1', modelValue: ['1', '2'] }),
  'number-field': () => h(NumberField, { label, modelValue: '1' }),
  'pagination': () => h(Pagination, { label, total: 200, pageSize: 10 }),
  'quantity-field': () => h(QuantityField, metres),
  'search-field': () => h(SearchField, { label }),
  'slider': () => h(Slider, { label }),
  'stepper': () => h(Stepper, { label, items: options }),
  'text-field': () => h(TextField, { label }, { trailing: () => 'mm' }),
  'time-range-field': () => h(TimeRangeField, { label }),
  'tree-select': () => h(TreeSelect, { label, nodes }),
  'tree-view': () => h(TreeView, { label, nodes }),
}

const long = 'A rather long text that no narrow place can show in one line'
const longNodes = [{ id: long, label: long, parentID: null }]
/** Fields that are as wide as their place, each empty with a long hint, and the pickers with a long value too. */
const filling = {
  'text-field': () => h(TextField, { label, placeholder: long }),
  'search-field': () => h(SearchField, { label, placeholder: long }),
  'tags-input': () => h(TagsInput, { label, placeholder: long }),
  'select': () => h(Select, { label, options, placeholder: long }),
  'select-value': () => h(Select, { label, options: [{ value: 'a', label: long }], modelValue: 'a', clearable: true }),
  'combobox': () => h(Combobox, { label, options, placeholder: long }),
  'combobox-value': () => h(Combobox, { label, options: [{ value: 'a', label: long }], modelValue: 'a', clearable: true }),
  'tree-select': () => h(TreeSelect, { label, nodes, placeholder: long }),
  'tree-select-value': () => h(TreeSelect, { label, nodes: longNodes, modelValue: long, clearable: true }),
  'cascade-select': () => h(CascadeSelect, { label, nodes, placeholder: long }),
  'cascade-select-value': () => h(CascadeSelect, { label, nodes: longNodes, modelValue: long, clearable: true }),
}

/** Sized controls without a frame. What they show starts where the text above and below them starts. */
const frameless = ['Avatar', 'Breadcrumb', 'Checkbox', 'CheckboxGroup', 'MultiThumbSlider', 'RadioGroup', 'Rating', 'Slider', 'Switch']

/** Frames around more than a row that take no size, with a part inside each. */
const framed = {
  'Calendar': [() => h(Calendar, { label }), '[role="grid"]'],
  'CanvasViewport': [() => h(CanvasViewport, { width: 100, height: 50 }, () => 'Sheet'), '.opus-canvas-viewport > *'],
}

/** Containers that hold the content of an application. */
const containers = {
  'stepper': content => h(Stepper, { label, items: options }, { panel: content }),
  'tabs': content => h(Tabs, { label, items: options }, { panel: content }),
  'workspace-inspector-section': content => h(WorkspaceInspectorSection, { title: label }, content),
}

/** An open popup, which stands outside the measured element. */
const shown = { defaultOpen: true }

/** Surfaces whose body scrolls, open, with the content of an application in them. */
const panel = (component, props) => (body, state) => h(component, { title: label, ...shown, ...props, ...state }, { body })
/** A panel that its button opens and that keeps its content while it is closed. */
const closed = { defaultOpen: false, triggerLabel: 'Open' }
const panels = {
  'alert-dialog': panel(AlertDialog), 'dialog': panel(Dialog), 'drawer': panel(Drawer, { side: 'right' }), 'popover': panel(Popover), 'sheet': panel(Sheet),
}

const steps = ['a', 'b', 'c'].map(value => ({ value, label: `${label} ${value}` }))
const slides = [{ id: 'a', title: 'Short' }, { id: 'c', title: 'Long', description: 'Some words. '.repeat(60) }]
/** Components that mark the selected part: how to draw one with a value, and how far the mark is from that part. */
const marks = {
  'tabs': [value => h(Tabs, { label, items: steps, modelValue: value }), () => {
    const rule = document.querySelector('.opus-tabs__indicator'), tab = document.querySelector('[role="tab"][aria-selected="true"]')
    return rule?.offsetWidth ? Math.abs(rule.offsetLeft - tab.offsetLeft) + Math.abs(rule.offsetWidth - tab.offsetWidth) : null
  }],
  'toggle-group': [value => h(ToggleGroup, { label, options: steps, modelValue: value }), () => {
    const thumb = document.querySelector('.opus-selection-thumb[data-active]'), segment = document.querySelector('[data-opus-segment][data-state="on"]')
    if (!thumb?.offsetWidth) return null
    const [top, right = top, , left = right] = getComputedStyle(thumb).clipPath.match(/[\d.]+(?=px)/g).map(Number)
    return Math.abs(left - segment.offsetLeft) + Math.abs(thumb.offsetWidth - left - right - segment.offsetWidth)
  }],
  'carousel': [value => h(Carousel, { label, slides, modelValue: value }), () => {
    const slide = document.querySelector('[data-scope="carousel"][data-part="slide"][data-state="active"]')
    return slide?.offsetWidth ? Math.abs(slide.parentElement.scrollLeft - slide.offsetLeft) : null
  }],
}

const sizes = { time: 100, a1: 160, a2: 300, b1: 200, z1: 120, z2: 140 }
const pins = { time: 'start', z1: 'end', z2: 'end' }
const column = id => ({ kind: 'column', id, columnID: id })
const group = (id, ...children) => ({ kind: 'group', id, children: children.map(column) })
const headers = [column('time'), group('A', 'a1', 'a2'), column('b1'), group('Z', 'z1', 'z2')]
const hide = columnID => ({ dispatch }) => dispatch({ type: 'set-column-visibility', columnID, visible: false })
/** What happens to the columns before the measurement. */
const changes = {
  'initial': () => {},
  'resized': ({ columnSizes }) => { columnSizes.value = { a1: 250 } },
  'first column hidden': hide('time'),
  'column of a group hidden': hide('a1'),
  'columns of a group swapped': ({ dispatch }) => dispatch({ type: 'move-column', columnID: 'a1', target: { after: 'a2' } }),
}

function table(kind) {
  const [use, create] = kind === 'grid' ? [useDataGrid, createDataGridComponents] : [useDataTable, createDataTableComponents]
  const columnSizes = shallowRef({})
  let connection
  const component = {
    setup() {
      connection = use({ columnSizeState: columnSizes, source: request => ({
        ...request, viewRevision: request.requestID, removedRowIDs: [], matchingLeafCount: { kind: 'known', value: 1 }, visibleRowCount: { kind: 'known', value: 1 },
        rows: [{ kind: 'leaf', id: 'row', cells: Object.fromEntries(Object.keys(sizes).map(id => [id, id])) }],
        columnSchema: { revision: request.columnSchemaRevision, headers, columns: Object.entries(sizes).map(([id, size]) => ({ id, size, ...(pins[id] ? { initialPin: pins[id] } : {}) })) },
      }) })
      const { Body, Cell, ColumnHeader, Header, HeaderRow, Provider, Root } = create(connection)
      return () => {
        const snapshot = connection.snapshot.value
        const state = (snapshot.tabular ?? snapshot).state?.columnState
        const shown = (state?.order ?? Object.keys(sizes)).filter(id => !state?.hidden.includes(id))
        const place = node => node.kind === 'group' ? Math.min(...node.children.map(place)) : shown.includes(node.id) ? shown.indexOf(node.id) : Infinity
        const visible = row => row.filter(node => place(node) !== Infinity).toSorted((left, right) => place(left) - place(right))
        const rows = [visible(headers), visible(headers.flatMap(node => node.children ?? []))]
        return h('div', { 'id': 'scroller', 'data-opus-tabular-scroll': '', 'style': 'inline-size: 600px' }, h(Provider, null, () => h(Root, { 'aria-label': label }, () => [
          h(Header, null, () => rows.map((row, index) => h(HeaderRow, { key: index }, () => row.map(node =>
            h(ColumnHeader, { key: node.id, ...(node.kind === 'group' ? { header: node.id } : { column: node.id }) }, () => node.id))))),
          h(Body, null, { default: ({ row }) => shown.map(id => h(Cell, { key: id, column: id }, () => row.cells[id])) }),
        ])))
      }
    },
  }
  return { component, columnSizes, dispatch: event => connection.dispatch(event) }
}

let app
async function mount(render, style = '') {
  app?.unmount()
  const errors = []
  app = createApp({ render: () => h('div', { id: 'subject', style }, [render()]) })
  app.config.errorHandler = error => errors.push(error)
  app.mount('#app')
  await nextTick()
  if (errors.length > 0) throw errors[0]
  return document.querySelector('#subject')
}
/** What an expression gives in every frame for a time, without the frames in which it gives nothing. */
async function framesOf(duration, read) {
  const seen = [], end = performance.now() + duration, { port1, port2 } = new MessageChannel()
  while (performance.now() < end) {
    await new Promise(requestAnimationFrame)
    // An observer of a size still answers in this frame. A message comes after that.
    await new Promise((resolve) => { port1.onmessage = resolve; port2.postMessage(null) })
    seen.push(read())
  }
  return seen.filter(value => value !== undefined && value !== null)
}
const frames = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
const box = (element) => {
  const { left, right, top, bottom } = element.getBoundingClientRect()
  return { left, right, top, bottom }
}

const hasFrame = (element, pseudo) => {
  const { borderBlockStartWidth, borderBlockStartColor } = getComputedStyle(element, pseudo)
  return borderBlockStartWidth !== '0px' && !/^(rgba\(.*, 0\)|transparent)$/.test(borderBlockStartColor)
}

/** The height of the tallest ground or frame that shows of a row: one in it, or one around it that is as high as the row. */
const seenHeight = (row) => {
  const around = []
  for (let at = row; at.id !== 'subject' && at !== document.body && at.offsetHeight === row.offsetHeight; at = at.parentElement) around.push(at)
  const heights = [...around, ...row.querySelectorAll('*')].flatMap(element => [undefined, '::before'].map((pseudo) => {
    const style = getComputedStyle(element, pseudo)
    if (pseudo && style.content === 'none' || !hasFrame(element, pseudo) && /^(rgba\(.*, 0\)|transparent)$/.test(style.backgroundColor)) return 0
    // A pseudo-element has no box to read, and its height may leave out its border.
    if (!pseudo) return element.offsetHeight ?? 0
    return ['height', ...style.boxSizing === 'border-box' ? [] : ['borderBlockStartWidth', 'borderBlockEndWidth']].reduce((sum, name) => sum + (Number.parseFloat(style[name]) || 0), 0)
  }))
  return Math.max(0, ...heights)
}

let pressed = []
const paint = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })
/** The mean of the channels of what shows behind the content of an element, with every ground and ink below it. */
const lightnessOf = (element) => {
  const layers = []
  for (let at = element; at; at = at.parentElement) {
    const { backgroundColor, backgroundImage } = getComputedStyle(at)
    // An ink over a ground is a gradient of one color.
    layers.unshift(backgroundColor, /^linear-gradient\((\w+\([^)]*\))/.exec(backgroundImage)?.[1] ?? 'transparent')
  }
  paint.fillStyle = 'rgb(255 255 255)'
  paint.fillRect(0, 0, 1, 1)
  for (const color of layers) {
    paint.fillStyle = color
    paint.fillRect(0, 0, 1, 1)
  }
  const [red, green, blue] = paint.getImageData(0, 0, 1, 1).data
  return (red + green + blue) / 3
}

window.opusLayout = {
  controls: Object.keys(preferred),
  filling: Object.keys(filling),
  containers: Object.keys(containers),
  sized: Object.keys(sized),
  framed: Object.keys(framed),
  withoutDefault: Object.keys(withoutDefault),
  panels: Object.keys(panels),
  /** How far the body of a panel stands from both sides of the surface, and its width, before and after it scrolls. */
  async insets(name) {
    const measured = []
    for (const height of ['80px', '2000px']) {
      await mount(() => panels[name](() => h('div', { id: 'block', style: { height } }, 'Body')))
      await frames()
      const block = document.querySelector('#block')
      const { left, right } = box(block.closest('.opus-dialog__surface, .opus-overlay-part-frame'))
      const inner = box(block)
      const viewport = block.closest('.opus-scroll-area__viewport')
      measured.push({ start: inner.left - left, end: right - inner.right, width: block.offsetWidth, scrolls: viewport.scrollHeight > viewport.clientHeight })
    }
    return measured
  },
  frameless,
  /** How far the first thing that a control without a frame shows is from the start of its place, and what an avatar shows from its middle. */
  async edges(name, size) {
    const subject = await mount(() => sized[name][0]({ size }), 'inline-size: 480px')
    await frames()
    const control = subject.firstElementChild, { left, right } = box(control)
    const seen = [...control.querySelectorAll('*')].filter((element) => {
      const { backgroundColor, borderInlineStartWidth, visibility } = getComputedStyle(element)
      return visibility === 'visible' && (['svg', 'img'].includes(element.localName) || backgroundColor !== 'rgba(0, 0, 0, 0)' || borderInlineStartWidth !== '0px')
    }).map(box)
    for (const texts = document.createTreeWalker(control, NodeFilter.SHOW_TEXT); texts.nextNode();) {
      const range = document.createRange()
      range.selectNodeContents(texts.currentNode)
      seen.push(box(range))
    }
    // A name for a screen reader alone is a pixel wide.
    const shown = seen.filter(part => part.right - part.left > 1)
    const start = Math.min(...shown.map(part => part.left)), end = Math.max(...shown.map(part => part.right))
    return name === 'Avatar' ? (start + end) / 2 - (left + right) / 2 : start - box(subject).left
  },
  /** What a control without a frame paints behind its row while it is read-only. */
  async grounds(name) {
    const subject = await mount(() => sized[name][0]({ readonly: true }), 'inline-size: 480px')
    const { offsetHeight } = document.querySelector(sized[name][1])
    return [...subject.querySelectorAll('*')].filter(element => element.offsetHeight >= offsetHeight && getComputedStyle(element).backgroundColor !== 'rgba(0, 0, 0, 0)')
      .map(element => element.className || element.localName)
  },
  pressable: [...Object.keys(sized), 'Timer'],
  /** Draws a control and tells where the parts are that take a press. */
  async parts(name) {
    await mount(() => name === 'Timer' ? h(Timer, { label }) : sized[name][0]({}), 'inline-size: 480px')
    await frames()
    pressed = [...document.querySelectorAll('button, a, [role="option"], [role="tab"], [role="menuitem"], [role="treeitem"], [role="radio"]')]
      .filter(element => element.offsetHeight > 1 && !element.disabled).slice(0, 4)
    return pressed.map((element) => { const { left, right, top, bottom } = box(element); return { x: (left + right) / 2, y: (top + bottom) / 2 } })
  },
  /** How light the ground is behind each layer of a part, from the page up. */
  async lightness(index) {
    await frames()
    return [pressed[index], ...pressed[index].querySelectorAll('span')].map(lightnessOf)
  },
  /** Draws a control with the focus right before it, and tells where to press it. */
  async focusable(name) {
    const subject = await mount(() => [h('button', { id: 'before' }, 'Before'), sized[name][0]({})], 'inline-size: 480px')
    await frames()
    subject.querySelector('#before').focus()
    const { left, right, top, bottom } = box([...document.querySelectorAll(sized[name][1])].find(element => element.offsetHeight > 1))
    return { x: (left + right) / 2, y: (top + bottom) / 2 }
  },
  leave() { document.activeElement?.blur() },
  /** The rings that show beside the focused element, how far each one reaches out of its element, and whether the element takes a text. */
  async rings() {
    await frames()
    const active = document.activeElement
    if (active === document.body || active.id === 'before') return
    return {
      text: active.matches('textarea, input:not([type="checkbox"], [type="radio"], [type="range"], [type="file"]), [contenteditable]'),
      marked: active.matches('input:is([type="checkbox"], [type="radio"]), [role="checkbox"], [role="radio"], [role="switch"], [role="slider"]'),
      rings: [...document.querySelectorAll('#subject *, body > :not(#app) *')].flatMap((element) => {
        const { outlineStyle, outlineWidth, outlineOffset, outlineColor } = getComputedStyle(element)
        return outlineStyle === 'none' || outlineWidth === '0px' || /^(rgba\(.*, 0\)|transparent)$/.test(outlineColor) || !element.checkVisibility() ? []
          : [{ part: element.className || element.dataset.part || element.localName, reach: Number.parseFloat(outlineWidth) + Number.parseFloat(outlineOffset) }]
      }),
    }
  },
  /** The corners of a control at each size:of its row, or of the outermost frame around that, and whether the frame holds more than the row. */
  async corners(name, sizes, density) {
    const [render, row] = sized[name] ?? framed[name], measured = []
    for (const size of sizes) {
      await mount(() => h(ThemeProvider, { theme: { density } }, () => render({ size })), 'inline-size: 700px')
      const part = document.querySelector(row), around = [part]
      for (let parent = part.parentElement; parent && parent.id !== 'subject' && parent !== document.body; parent = parent.parentElement) around.push(parent)
      const outer = around.findLast(element => hasFrame(element)) ?? part, style = getComputedStyle(outer)
      const corners = ['borderStartStartRadius', 'borderStartEndRadius', 'borderEndStartRadius', 'borderEndEndRadius'].map(corner => Number.parseFloat(style[corner]))
      measured.push({ corners: [...new Set(corners)], holds: outer.offsetHeight > part.offsetHeight })
    }
    return measured
  },
  marks: Object.keys(marks),
  /** How far the mark of a component is from the selected part in every frame: while a panel opens with it, in a narrower page, and after a new selection. */
  async marked(name, place) {
    const [draw, distance] = marks[name], value = shallowRef('c'), width = shallowRef('100%')
    const body = () => h('div', { style: { width: width.value } }, [draw(value.value)])
    await mount(() => place === 'page' ? body() : panels[place](body, closed), 'inline-size: 500px')
    const measured = {}
    if (place === 'page') {
      await framesOf(200, distance)
      width.value = '60%'
      measured.narrower = await framesOf(300, distance)
    } else {
      document.querySelector('#subject button').click()
      measured.opened = await framesOf(400, distance)
    }
    // A busy machine can draw the next frame after the whole way, which shows nothing of it. Another selection has its own frames.
    for (const next of ['a', 'c', 'a', 'c', 'a']) {
      value.value = next
      measured.selected = await framesOf(900, distance)
      if (measured.selected.some(away => away > 4)) break
    }
    return measured
  },
  /** Where the first visible item of a virtual collection is before its dialog closes and when it is open again, how far rows are off each other, and the items that slid. */
  async reopened(name) {
    const items = Array.from({ length: 300 }, (_, id) => ({ id, text: 'Some words. '.repeat(id % 7 * 4 + 1) }))
    const props = { items, label, 'estimateItemSize': () => 40, 'data-opus-virtual-layout-motion': '', 'style': 'block-size: 300px' }
    const slot = { item: ({ value }) => h('div', { 'data-item': value.id, 'style': 'padding: 8px' }, value.text) }
    await mount(() => panels.dialog(() => name === 'grid' ? h(VirtualGrid, { ...props, minLaneSize: 120, maxLanes: 3 }, slot) : h(VirtualList, props, slot), closed))
    let slid = 0
    const count = event => { if (event.propertyName === 'transform' && event.target.dataset.part === 'item') slid += 1 }
    document.addEventListener('transitionrun', count, true)
    const wait = duration => framesOf(duration, () => null)
    const items_ = () => [...document.querySelectorAll('[data-item]')].map(item => ({ id: item.dataset.item, ...box(item.closest('[data-part="item"]')) }))
      .toSorted((left, right) => left.top - right.top || left.left - right.left)
    const scroller = () => [...document.querySelectorAll('[data-scope="virtualizer"], [data-scope^="virtual-"]')].find(element => element.scrollHeight > element.clientHeight + 1000 && getComputedStyle(element).overflowY !== 'visible')
    /** How far below the edge of the collection an item is, or the first visible one. */
    const place = (id) => { const { top } = box(scroller()), item = items_().find(row => id === undefined ? row.bottom > top + 1 : row.id === id); return item && { id: item.id, at: item.top - top } }
    const press = () => document.querySelector('#subject button').click()
    press()
    await wait(500)
    scroller().scrollTop = 2000
    await wait(300)
    const before = place()
    const rows = items_().filter(({ left }, _, all) => Math.abs(left - all[0].left) < 1)
    const apart = rows.slice(1).map((row, index) => Math.abs(row.top - rows[index].bottom))
    document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    await wait(400)
    press()
    await wait(500)
    document.removeEventListener('transitionrun', count, true)
    return { before, after: place(before.id), apart: name === 'grid' ? 0 : Math.max(...apart), slid }
  },
  /** The height and the padding of controls in the page and in the body of each panel. */
  async nested() {
    const controls = () => [h(ToggleGroup, { size: 'xs', label, options }), h(TextField, { size: 'sm', label })]
    const read = async (render) => {
      await mount(render)
      await frames()
      return [...document.querySelectorAll('[data-scope="toggle-group"][data-part="root"], .opus-field-control')].map(control =>
        `${control.offsetHeight}px with ${getComputedStyle(control).padding}`).join(', ')
    }
    const measured = { page: await read(() => h('div', controls())) }
    for (const name of Object.keys(panels)) measured[name] = await read(() => panels[name](controls))
    return measured
  },
  /** Where a file input with files has its picker, its list and its clear buttons, whether the picker shows the focus of the native input, and what clearing leaves. */
  async picked(variant, multiple) {
    const defaultValue = (multiple ? ['a', 'b'] : ['a']).map(name => new File([name], `${name}.txt`))
    const subject = await mount(() => h(FileInput, { label, variant, multiple, defaultValue }), 'inline-size: 480px')
    await frames()
    const picker = subject.querySelector('.opus-file-input__card, .opus-file-row'), trigger = subject.querySelector('[data-part="trigger"]')
    // A list that fades out is inert at once.
    const clear = () => [...subject.querySelectorAll('.opus-clear-button')].filter(button => !button.closest('[inert]'))
    const measured = { picker: box(picker), files: [...subject.querySelectorAll('.opus-file-input__files > *')].map(box), clear: clear().map(box) }
    subject.querySelector('input[type="file"]').focus()
    const ring = [picker, trigger].some(element => getComputedStyle(element).outlineStyle === 'solid')
    clear()[0].click()
    await frames()
    return { ...measured, ring, focused: document.activeElement === trigger, left: clear().length }
  },
  /** The room before the first and after the last button of a number control that is wider than its content. */
  async stretched(width) {
    const subject = await mount(() => h(SpinButton, { label, min: '0', max: '9', modelValue: '1', style: { width: `${width}px` } }))
    const [root, first, last] = ['[data-part="root"]', '[data-part="decrement"]', '[data-part="increment"]'].map(part => box(subject.querySelector(part)))
    return { width: root.right - root.left, before: first.left - root.left, after: root.right - last.right }
  },
  /** How the arrow of a popover stands in every frame while the popover opens at a side. */
  async arrow(side) {
    await mount(() => h('div', { style: 'position: fixed; inset: 50% auto auto 50%' }, [h(Popover, { side, triggerLabel: 'Open', title: label })]))
    document.querySelector('#subject [data-part="trigger"]').click()
    return framesOf(600, () => {
      const arrow = document.querySelector('[data-part="arrow"][data-side]')
      return arrow && `${arrow.dataset.side} ${getComputedStyle(arrow).rotate}`
    })
  },
  /** Where the panel of a menubar stands in every frame while the next menu takes over. */
  async switched() {
    const items = ['File', 'Edit', 'View', 'Help'].flatMap(id => [{ id, label: id, parentID: null }, { id: `${id}-1`, label: `${id} something`, parentID: id }])
    await mount(() => h(Menubar, { label, items }))
    const press = index => document.querySelectorAll('[role="menubar"] > [role="menuitem"]')[index].click()
    const left = () => document.querySelector('[data-part="sub-content"][data-state="open"] .opus-overlay-part-frame')?.getBoundingClientRect().left
    press(0)
    const before = (await framesOf(500, left)).at(-1)
    press(3)
    return { before, after: await framesOf(600, left) }
  },
  /** What a list of ten rows hides although the window has room for all of them. */
  async hidden(name) {
    const ids = Array.from({ length: 10 }, (_, index) => `r${index}`)
    await mount(() => name === 'menu'
      ? h(MenuButton, { ...shown, label, items: ids.map(id => ({ id, label: id, parentID: null })) })
      : h(Select, { ...shown, label, options: ids.map(value => ({ value, label: value })) }))
    await frames()
    return Math.max(...[...document.querySelectorAll('.opus-overlay-part-frame, .opus-overlay-part-frame *')].map(element => element.scrollHeight - element.clientHeight))
  },
  /** A container of 237 pixels, the width of a default inspector section, and the unit at the end of a field inside it. */
  async held(name) {
    const field = () => h(TextField, { label, size: 'xs', modelValue: '10' }, { trailing: () => h('span', { id: 'unit' }, 'mm') })
    const subject = await mount(() => containers[name](field), 'inline-size: 237px')
    return { container: box(subject.firstElementChild), unit: box(subject.querySelector('#unit')) }
  },
  /** A calendar and the time it holds, in a container of a width. */
  async timed(width) {
    const subject = await mount(() => h(Calendar, { label, time: null }), `inline-size: ${width}px`)
    const [frame, calendar, time] = ['[data-part="content"]', '[data-part="grid"]', '[role="listbox"]'].map(part => box(subject.querySelector(part)))
    return { container: box(subject), frame, calendar, time }
  },
  /** The width of a control where the container has room, where it fits its content, and in an `auto` track of 200 pixels. */
  async width(name) {
    const measured = {}
    for (const [place, style] of Object.entries({ room: 'inline-size: 1100px', content: 'display: inline-block; max-inline-size: 1100px', track: 'display: grid; inline-size: 200px' })) {
      const subject = await mount(preferred[name], style)
      const control = subject.firstElementChild.getBoundingClientRect()
      // A native input can stick out of a root that has the right width.
      const inputs = [...subject.querySelectorAll('input[data-part="input"]')].map(input => input.getBoundingClientRect().right)
      measured[place] = Math.max(control.right, ...inputs) - control.left
    }
    return measured
  },
  /** The box of a field in a wide place, in a narrow one, and in a row beside a button. */
  async filled(name) {
    const measured = {}
    for (const [place, style] of Object.entries({ room: 'inline-size: 700px', narrow: 'inline-size: 160px', row: 'display: flex; inline-size: 1100px' })) {
      const subject = await mount(filling[name], style), { width, height } = subject.firstElementChild.getBoundingClientRect()
      // The line in the viewport of an OverflowText is longer than what shows of it.
      const inside = [subject.firstElementChild, ...subject.firstElementChild.querySelectorAll('*')]
        .filter(element => element.checkVisibility() && !element.closest('[aria-hidden="true"], .opus-overflow-text__viewport > *'))
      measured[place] = { width, height, right: Math.max(...inside.map(element => element.getBoundingClientRect().right)) - subject.getBoundingClientRect().left }
    }
    return measured
  },
  /** The height of one row of a control at each size, or without one where the size is null, on a page without a density or in a theme with one. */
  async heights(name, sizes, density) {
    const [render, row] = sized[name] ?? withoutDefault[name]
    const measured = []
    for (const size of sizes) {
      const control = () => render(size === null ? {} : { size })
      await mount(() => density ? h(ThemeProvider, { theme: { density } }, control) : control(), 'inline-size: 700px')
      // An opening popup is drawn a little smaller, which its layout does not show.
      const part = document.querySelector(row)
      measured.push({ height: part?.offsetHeight, seen: part && seenHeight(part) })
    }
    return measured
  },
  edged: [...edged, ...edgedButtons],
  /**
   * At each size, how far the outermost icon at each end of a control is from that end and from the top, and how far its
   * text starts from the start: with icons, with a button in the place of each, and beside a clear button.
   */
  async ends(name, sizes, density, direction) {
    const [render, row] = sized[name], measured = []
    const icon = () => h('svg', { 'viewBox': '0 0 24 24', 'data-end': '' })
    const button = () => h(IconButton, { icon, label, size: 'xs' })
    const cases = {
      icons: [name === 'MenuButtonTrigger' ? { icon } : { icon, trailingIcon: icon }],
      ...edged.includes(name) ? { buttons: [{}, { leading: button, trailing: button }] } : {},
      // A tag is removed by itself, and a password shows its characters there.
      ...edged.includes(name) && !['PasswordField', 'TagsInput'].includes(name) ? { cleared: [{ icon, trailingIcon: icon, clearable: true }] } : {},
    }
    // A chosen value stands in a part of its own. A chip of a tag has an inset before its text, so there is none.
    const values = { CascadeSelect: 'b', Combobox: 'a', Select: 'a', TagsInput: [], TreeSelect: 'a' }, given = Object.hasOwn(values, name) ? { modelValue: values[name] } : {}
    /** Where the value or the hint of an input starts in its box, which has no text that can be measured. */
    const written = (input) => {
      const style = getComputedStyle(input), room = input.clientWidth - Number.parseFloat(style.paddingInlineStart) - Number.parseFloat(style.paddingInlineEnd)
      paint.font = style.font
      const slack = style.textAlign === 'center' ? Math.max(0, room - paint.measureText(input.value || input.placeholder).width) / 2 : 0
      return Number.parseFloat(style.borderInlineStartWidth) + Number.parseFloat(style.paddingInlineStart) + slack
    }
    for (const size of sizes) {
      const seen = {}
      for (const [kind, [props, parts]] of Object.entries(cases)) {
        const themed = () => h(ThemeProvider, { theme: { density } }, () => render({ size, ...given, ...props }, parts))
        const subject = await mount(() => h('div', { dir: direction }, h(HostProvider, { direction }, themed)), 'inline-size: 900px')
        const around = [[...document.querySelectorAll(row)].find(element => !element.closest('.opus-control-edge'))]
        for (let parent = around[0].parentElement; parent.id !== 'subject'; parent = parent.parentElement) around.push(parent)
        const control = around.findLast(element => hasFrame(element)) ?? around[0], frame = box(control)
        const from = part => direction === 'rtl' ? { start: frame.right - part.right, end: part.left - frame.left } : { start: part.left - frame.left, end: frame.right - part.right }
        // The marks that the control draws itself stand at an end too, and those that do not show have no part in it.
        const icons = [...subject.querySelectorAll('svg')].filter(element => element.checkVisibility({ visibilityProperty: true, opacityProperty: true })).map(box)
          .filter(part => part.top >= frame.top && part.bottom <= frame.bottom && part.right > part.left)
        const start = icons.toSorted((left, right) => from(left).start - from(right).start)[0], end = icons.toSorted((left, right) => from(left).end - from(right).end)[0]
        const own = [...subject.querySelectorAll('svg[data-end]')].map(box)
        // An indent hides the text of a search under the chosen value.
        const input = [...subject.querySelectorAll('input, textarea')].find(element => element.offsetWidth > 1 && getComputedStyle(element).textIndent === '0px')
        const texts = []
        for (const nodes = document.createTreeWalker(subject, NodeFilter.SHOW_TEXT); nodes.nextNode();) {
          const range = document.createRange()
          range.selectNodeContents(nodes.currentNode)
          if (nodes.currentNode.data.trim() && range.getBoundingClientRect().width > 1) texts.push(from(box(range)).start)
        }
        if (input) texts.push(from(box(input)).start + written(input))
        seen[kind] = {
          drawn: own.length, given: Object.keys(parts ?? props).filter(part => part !== 'clearable').length, start: from(start).start, end: from(end).end, top: [start, end].map(part => part.top - frame.top),
          // The place of what the application gave at the end, which a button of the control can stand beyond.
          last: Math.min(...own.map(part => from(part).end)), text: Math.min(...texts), height: control.offsetHeight,
        }
      }
      measured.push(seen)
    }
    return measured
  },
  /** How far the content of a card with a choice is from the sides of the card. The text of a radio does not reach the end. */
  async cards(size, density) {
    const cards = {
      Switch: () => h(Switch, { variant: 'card', size, label }),
      RadioGroup: () => h(RadioGroup, { variant: 'card', size, label, options: [{ value: 'a', label: 'Alpha', description: 'First' }] }),
    }
    const measured = {}
    for (const [name, render] of Object.entries(cards)) {
      await mount(() => h(ThemeProvider, { theme: { density } }, render), 'inline-size: 480px')
      const card = document.querySelector('.opus-choice[data-variant="card"]'), frame = box(card)
      const parts = [...card.children].filter(part => part.offsetWidth > 1).map(box)
      measured[name] = {
        start: Math.min(...parts.map(part => part.left)) - frame.left,
        top: Math.min(...parts.map(part => part.top)) - frame.top,
        bottom: frame.bottom - Math.max(...parts.map(part => part.bottom)),
        ...name === 'Switch' ? { end: frame.right - Math.max(...parts.map(part => part.right)) } : {},
      }
    }
    return measured
  },
  /** How far a thumb, or the chosen one of a row, is from the edge of its ground, and the corners of both. */
  async thumbs(size, density) {
    const chosen = { label, options, modelValue: 'a' }
    const grounds = {
      'MultiThumbSlider': [() => h(MultiThumbSlider, { size, label, thumbs: ['a', 'b'], min: '0', max: '9', step: '1', modelValue: ['0', '2'] }), '[data-part="track"]', '[data-part="thumb"]'],
      'RadioGroup of segments': [() => h(RadioGroup, { ...chosen, size, variant: 'segmented' }), '.opus-segmented', '[aria-checked="true"]'],
      'Slider': [() => h(Slider, { size, label, min: '0', max: '9', step: '1', modelValue: '0' }), '[data-part="track"]', '[data-part="thumb"]'],
      'Switch': [() => h(Switch, { size, label, modelValue: true }), '.opus-switch__track', '.opus-switch__thumb'],
      'Switch in a card': [() => h(Switch, { size, label, variant: 'card', modelValue: true }), '.opus-switch__track', '.opus-switch__thumb'],
      'Tabs in a tray': [() => h(Tabs, { size, label, items: options, variant: 'soft', modelValue: 'a' }), '.opus-tabs__strip', '[role="tab"][aria-selected="true"]'],
      'ToggleGroup': [() => h(ToggleGroup, { size, label, options, type: 'single', modelValue: 'a' }), '.opus-segmented', '[aria-checked="true"], [aria-pressed="true"]'],
    }
    const measured = {}
    for (const [name, [render, around, part]] of Object.entries(grounds)) {
      await mount(() => h(ThemeProvider, { theme: { density } }, render), 'inline-size: 480px')
      const ground = document.querySelector(around), thumb = document.querySelector(part), outer = box(ground), inner = box(thumb)
      const corner = element => Number.parseFloat(getComputedStyle(element).borderStartStartRadius)
      // The ground of a slider reaches past its track, which is the way of the middle of the thumb.
      const start = name.endsWith('Slider') ? inner.top - outer.top : name.startsWith('Switch') ? outer.right - inner.right : inner.left - outer.left
      measured[name] = { distances: [start, inner.top - outer.top, outer.bottom - inner.bottom], outer: corner(ground), inner: corner(thumb) }
    }
    return measured
  },
  /** Whether the control of a row is beside its text, for a label alone and one with a description, in a place of a given width. */
  async rows(width) {
    const long = 'A rather long label that needs more than the place beside the control'
    const measured = {}
    for (const [name, props] of Object.entries({ word: { label }, long: { label: long }, described: { label, description: long } })) {
      await mount(() => h(FormField, { ...props, layout: 'row' }, () => h('div', { id: 'block', style: 'inline-size: 200px; block-size: 24px' })), `inline-size: ${width}px`)
      const row = box(document.querySelector('.opus-form-field')), text = box(document.querySelector('.opus-form-field__label')), block = box(document.querySelector('#block'))
      measured[name] = { beside: block.top < text.bottom, start: text.left - row.left, end: row.right - block.right, text: text.right - text.left }
    }
    return measured
  },
  /** Whether a tab was chosen by the press on it. */
  chosen: index => pressed[index].matches('[role="tab"][aria-selected="true"]'),
  /** How far the content of a panel is inside the bar of its tabs on both sides. */
  async tabPanel() {
    await mount(() => h(Tabs, { label, items: options }, { panel: () => h('div', { id: 'block' }, 'Panel') }), 'inline-size: 480px')
    const bar = box(document.querySelector('.opus-tabs__bar')), block = box(document.querySelector('#block'))
    return { start: block.left - bar.left, end: bar.right - block.right }
  },
  /** Where the parts of a command palette start in its dialog, the boxes that end a row of it, and the buttons that show. */
  async palette() {
    const groups = [{ id: 'g', label, items: [{ id: 'a', label: 'Alpha', description: 'First', icon: () => h('svg') }] }]
    await mount(() => h(CommandPalette, { ...shown, shortcut: false, label, modelValue: 'a', groups }))
    await frames()
    const dialog = document.querySelector('[role="dialog"]'), part = name => dialog.querySelector(`.opus-command-palette__${name}`)
    const text = document.createRange()
    text.selectNodeContents(part('label'))
    const field = part('input'), row = dialog.querySelector('[role="option"]'), hint = part('hint')
    const icon = [field, row].map(element => box(element.querySelector('.opus-item-icon')).left)
    return {
      starts: [...icon, box(text).left, ...hint.checkVisibility() ? [box(hint).left] : []],
      clear: box(field.querySelector('.opus-clear-button')), row: box(row), panel: box(dialog), list: box(part('viewport')),
      buttons: [...dialog.querySelectorAll('button:not(.opus-clear-button)')].filter(button => button.checkVisibility()).map(button => ({ name: button.textContent.trim(), ...box(button) })),
    }
  },
  /** What the texts of a control have from the page around it instead of the theme. */
  async foreignText(name) {
    const [render, row] = sized[name]
    const subject = await mount(() => render({}), 'inline-size: 700px')
    // The whole control with its label, and the list that it opens elsewhere.
    return foreignText([subject.firstElementChild, document.querySelector(row).closest('[data-opus-control-size]')])
  },
  /** Every header and body cell of a table with groups and pinned columns, at both ends of its scroll. */
  async columns(kind, change, direction) {
    const shown = table(kind)
    const subject = await mount(() => h('div', { dir: direction }, h(shown.component)))
    await frames()
    changes[change](shown)
    await frames()
    const scroller = subject.querySelector('#scroller')
    const measured = []
    for (const offset of [0, 9999]) {
      scroller.scrollLeft = direction === 'rtl' ? -offset : offset
      await frames()
      measured.push({
        scrolled: Math.abs(scroller.scrollLeft), view: box(scroller),
        heads: Object.fromEntries([...subject.querySelectorAll('[data-part="column-header"]')].map(head => [head.textContent, box(head)])),
        cells: Object.fromEntries([...subject.querySelectorAll('[data-part="cell"]')].map(cell => [cell.textContent, box(cell)])),
      })
    }
    return measured
  },
}
