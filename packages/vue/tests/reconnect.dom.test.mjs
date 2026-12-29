// Controls whose owner renders again while they are in use, with options written inline and therefore new in every render.
import assert from 'node:assert/strict'
import test from 'node:test'
import { createTestWindow } from './happy-dom.mjs'

const browserWindow = createTestWindow({ url: 'https://sectile.dev/' })
Object.assign(globalThis, {
  window: browserWindow, document: browserWindow.document, Node: browserWindow.Node,
  Element: browserWindow.Element, HTMLElement: browserWindow.HTMLElement, HTMLFormElement: browserWindow.HTMLFormElement,
  HTMLButtonElement: browserWindow.HTMLButtonElement, HTMLInputElement: browserWindow.HTMLInputElement,
  HTMLSelectElement: browserWindow.HTMLSelectElement, HTMLTextAreaElement: browserWindow.HTMLTextAreaElement,
  SVGElement: browserWindow.SVGElement, Event: browserWindow.Event, InputEvent: browserWindow.InputEvent, MutationObserver: browserWindow.MutationObserver,
  getComputedStyle: browserWindow.getComputedStyle.bind(browserWindow),
})

const { createApp, h, nextTick, shallowRef } = await import('vue')
const load = (name) => import(`../.verification-dist/${name}.js`)
const [carousel, cascade, checkboxTree, combobox, feed, grid, menu, menubar, multi, number, pagination, pin, quantity, reorder,
  slider, spin, splitter, tags, toolbar, transfer, treeGrid, treeSelect, treeView, dateField, dateRange] = await Promise.all([
  'carousel', 'cascade-list', 'checkbox-tree', 'combobox', 'feed', 'grid', 'menu', 'menubar', 'multi-thumb-slider', 'number-field',
  'pagination', 'pin-input', 'quantity-field', 'reorder', 'slider', 'spin-button', 'window-splitter', 'tags-input', 'toolbar',
  'transfer', 'tree-grid', 'tree-select', 'tree-view', 'temporal/date-field', 'temporal/date-range-field',
].map(load))

const ids = ['A', 'B', 'C']
const nodes = () => ids.map((id) => ({ id, parentID: null }))
const day = { year: 2026, month: 8, day: 1 }
const metric = quantity.createStandardQuantityPolicies('metre', 'metric')
const each = (Item) => () => ids.map((value) => h(Item, { key: value, value }, () => value))
const members = () => [{ id: 'src', parentID: null }, { id: 'dst', parentID: null }, ...ids.map((id) => ({ id, parentID: 'src' }))]

/** Every view builds its options anew, as an inline object or function in a template does. */
const views = {
  Toolbar: () => h(toolbar.ToolbarRoot, { items: [...ids], label: 'Tools' }, each(toolbar.ToolbarItem)),
  Grid: () => h(grid.GridRoot, { rows: [[...ids]], disabledItems: ['B'], policies: { eligible: () => true } }, () => h(grid.GridRow, null, each(grid.GridCell))),
  TreeGrid: () => h(treeGrid.TreeGridRoot, {
    rows: ids.map((id) => ({ id, parentID: null, cells: [`${id}c`] })), getCellValue: () => '', disabledItems: ['Bc'], policies: { eligible: () => true },
  }, () => ids.map((id) => h(treeGrid.TreeGridRow, { key: id, value: id }, () => h(treeGrid.TreeGridCell, { value: `${id}c` }, () => id)))),
  TreeView: () => h(treeView.TreeViewRoot, { nodes: nodes(), disabledItems: ['B'], policies: { eligible: () => true } }, each(treeView.TreeViewItem)),
  CheckboxTree: () => h(checkboxTree.CheckboxTreeRoot, { nodes: nodes(), disabledItems: ['B'] }, each(checkboxTree.CheckboxTreeItem)),
  TreeSelect: () => h(treeSelect.TreeSelectRoot, {
    nodes: nodes(), disabledItems: ['B'], matches: [...ids], policies: { selectable: () => true }, defaultOpen: true, position: false,
  }, () => [h(treeSelect.TreeSelectInput), h(treeSelect.TreeSelectContent, null, each(treeSelect.TreeSelectItem))]),
  CascadeList: () => h(cascade.CascadeListRoot, { nodes: nodes() }, () => h(cascade.CascadeListColumn, { depth: 0 }, each(cascade.CascadeListItem))),
  Menu: () => h(menu.MenuRoot, { items: nodes(), label: 'Menu' }, each(menu.MenuItem)),
  Menubar: () => h(menubar.MenubarRoot, { items: nodes(), label: 'Menu' }, each(menubar.MenuItem ?? menu.MenuItem)),
  Carousel: () => h(carousel.CarouselRoot, { slides: [...ids], policies: {} }, each(carousel.CarouselSlide)),
  Feed: () => h(feed.FeedRoot, { items: [...ids], getPosition: () => 1 }, each(feed.FeedItem)),
  Pagination: () => h(pagination.PaginationRoot, { total: 90, getPageLabel: (page) => `Page ${page}` }, {
    default: ({ items }) => items.map((item, index) => h(pagination.PaginationItem, { key: index, item }, () => item.page)),
  }),
  Transfer: () => h(transfer.TransferRoot, { nodes: members(), sourceId: 'src', targetId: 'dst', policies: {} }, {
    default: ({ sourceItems, targetItems }) => [['source', sourceItems], ['target', targetItems]].map(([side, items]) =>
      h(transfer.TransferList, { side, label: side }, () => items.map((id) => h(transfer.TransferItem, { key: id, value: id }, () => id)))),
  }),
  TreeReorder: () => h(reorder.TreeReorderRoot, { nodes: nodes(), policies: { canMove: () => true } }, each(reorder.TreeReorderItem)),
  Combobox: () => h(combobox.ComboboxRoot, { items: ids.map((id) => ({ id, label: id })), policies: { matches: () => true }, defaultOpen: true, position: false }, () => [
    h(combobox.ComboboxInput), h(combobox.ComboboxContent, null, each(combobox.ComboboxItem)),
  ]),
  Slider: () => h(slider.SliderRoot, { defaultValue: 5, formatValue: (value) => `${value}%` }, () => h(slider.SliderTrack, null, () => h(slider.SliderThumb))),
  MultiThumbSlider: () => h(multi.MultiThumbSliderRoot, { thumbs: ['A', 'B'], defaultValue: [10, 90], policies: {} }, () => ['A', 'B'].map((value) =>
    h(multi.MultiThumbSliderThumb, { key: value, value }))),
  SpinButton: () => h(spin.SpinButtonRoot, { defaultValue: 1, min: 0, max: 9, policies: {} }, () => h(spin.SpinButtonInput)),
  PinInput: () => h(pin.PinInputRoot, { length: 3, policies: {} }, () => [0, 1, 2].map((index) => h(pin.PinInputInput, { key: index, index }))),
  TagsInput: () => h(tags.TagsInputRoot, { defaultValue: ['one'], policies: {} }, () => h(tags.TagsInputInput)),
  NumberField: () => h(number.NumberField, { defaultValue: '1', policies: {} }),
  QuantityField: () => h(quantity.QuantityFieldRoot, { defaultValue: { value: '1', unit: 'metre' }, policies: { ...metric } }, () => h(quantity.QuantityFieldInput)),
  DateField: () => h(dateField.DateField, { defaultValue: day, policies: {} }),
  DateRangeField: () => h(dateRange.DateRangeFieldRoot, { defaultValue: { start: day, end: { ...day, year: 2030 } }, policies: {} }, () => [
    h(dateRange.DateRangeFieldStartInput), h(dateRange.DateRangeFieldEndInput),
  ]),
}

async function settle() { for (let turn = 0; turn < 6; turn += 1) await nextTick() }
async function mount(view) {
  const host = document.createElement('div'), current = shallowRef(view), errors = []
  document.body.append(host)
  const app = createApp({ render: () => current.value() })
  app.config.errorHandler = (error) => { errors.push(error) }
  app.mount(host)
  await settle()
  return {
    host, errors,
    /** Renders the same view, or another one, in the place of the current one. */
    async render(next = current.value) { current.value = () => next(); await settle() },
    dispose() { app.unmount(); host.remove() },
  }
}

for (const [name, view] of Object.entries(views)) test(`${name} keeps its native listeners when its owner renders again`, async () => {
  const fixture = await mount(view), removed = []
  let prototype = fixture.host
  while (!Object.hasOwn(prototype, 'removeEventListener')) prototype = Object.getPrototypeOf(prototype)
  const { addEventListener, removeEventListener } = prototype, later = new Set()
  prototype.addEventListener = function (type, listener, ...rest) {
    later.add(listener)
    return addEventListener.call(this, type, listener, ...rest)
  }
  // A browser runs the listeners it found when an event arrived, so an event is lost with a listener that was there.
  prototype.removeEventListener = function (type, listener, ...rest) {
    if (fixture.host.contains(this) && !later.has(listener)) removed.push(type)
    return removeEventListener.call(this, type, listener, ...rest)
  }
  try {
    for (let turn = 0; turn < 3; turn += 1) await fixture.render()
    assert.deepEqual(removed, [])
    assert.deepEqual(fixture.errors, [])
  } finally { Object.assign(prototype, { addEventListener, removeEventListener }); fixture.dispose() }
})

const pointer = (target, type, clientX, clientY = 5) => target.dispatchEvent(new window.PointerEvent(type, {
  pointerId: 7, button: 0, buttons: 1, isPrimary: true, clientX, clientY, bubbles: true, cancelable: true,
}))
/** Gives an element a width of 100 pixels and a pointer capture, which the test DOM does not have. */
function surface(element) {
  const captured = new Set()
  element.getBoundingClientRect = () => ({ x: 0, y: 0, left: 0, top: 0, right: 100, bottom: 10, width: 100, height: 10, toJSON: () => ({}) })
  element.setPointerCapture = (id) => { captured.add(id) }
  element.hasPointerCapture = (id) => captured.has(id)
  element.releasePointerCapture = (id) => { captured.delete(id) }
  return captured
}

for (const [name, view, track, thumb] of [
  ['Slider', (moved) => h(slider.SliderRoot, { defaultValue: 0, formatValue: (value) => `${value}%`, 'onUpdate:modelValue': moved },
    () => h(slider.SliderTrack, null, () => h(slider.SliderThumb))), '[data-part="track"]'],
  ['MultiThumbSlider', (moved) => h(multi.MultiThumbSliderRoot, {
    thumbs: ['A', 'B'], defaultValue: [0, 100], formatValue: (value) => `${value}%`, policies: {}, 'onUpdate:modelValue': (values) => moved(values[0]),
  }, () => ['A', 'B'].map((value) => h(multi.MultiThumbSliderThumb, { key: value, value }))), '[data-part="root"]'],
  ['WindowSplitter', (moved) => h(splitter.WindowSplitterRoot, { defaultValue: 0, formatValue: (value) => `${value}%`, 'onUpdate:modelValue': moved }, () => [
    h(splitter.WindowSplitterPane, { side: 'before' }), h(splitter.WindowSplitterHandle), h(splitter.WindowSplitterPane, { side: 'after' }),
  ]), '[data-constraint-track]', '[data-part="handle"]'],
]) test(`${name} goes on with a drag when every move renders its owner`, async () => {
  const values = [], fixture = await mount(() => view((value) => { values.push(Number(value)) }))
  try {
    const target = fixture.host.querySelector(thumb ?? track), captured = [track, thumb ?? track].map((part) => surface(fixture.host.querySelector(part)))
    // The handle of a splitter is where its value is, so a press on it moves nothing.
    pointer(target, 'pointerdown', thumb === undefined ? 10 : 0)
    for (const x of [20, 30, 40]) { await fixture.render(); pointer(target, 'pointermove', x) }
    const expected = thumb === undefined ? [10, 20, 30, 40] : [20, 30, 40]
    assert.deepEqual(values, expected)
    pointer(target, 'pointerup', 40)
    await fixture.render()
    pointer(target, 'pointermove', 80)
    assert.deepEqual(values, expected)
    assert.deepEqual(captured.map(({ size }) => size), [0, 0])
    assert.deepEqual(fixture.errors, [])
  } finally { fixture.dispose() }
})

test('TreeReorder goes on with a move when every step renders its owner, and reads the latest policies', async () => {
  const changes = []
  let accepts = true, accepted = nodes()
  const view = () => h(reorder.TreeReorderRoot, {
    nodes: accepted.map((node) => ({ ...node })), keyboardMode: 'preview', policies: { canMove: () => accepts },
    onInteractionChange: ({ type }) => { changes.push(type) }, 'onUpdate:nodes': (next) => { accepted = next },
  }, { default: ({ getChildren }) => getChildren(null).map((value) => h(reorder.TreeReorderItem, { key: value, value }, () => value)) })
  const fixture = await mount(view)
  try {
    const order = () => [...fixture.host.querySelectorAll('[data-value]')].map(({ dataset }) => dataset.value).join('')
    const press = async (key) => {
      document.activeElement.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
      await fixture.render()
    }
    fixture.host.querySelector('[data-value="A"]').focus()
    await press(' '); await press('ArrowDown')
    assert.equal(changes.includes('cancel'), false)
    await press(' ')
    assert.deepEqual(changes.slice(-2), ['commit', 'end'])
    assert.equal(order(), 'BAC')
    // The connection still has the policies object it started with; the owner's current answer decides.
    accepts = false; changes.length = 0
    await press(' '); await press('ArrowDown'); await press(' ')
    assert.equal(order(), 'BAC')
    accepts = true
    await press('Escape'); await press(' ')
    changes.length = 0
    accepted = nodes().reverse()
    await fixture.render()
    assert.equal(changes.includes('cancel'), true, 'another order ends the move')
    assert.equal(order(), 'CBA')
    assert.deepEqual(fixture.errors, [])
  } finally { fixture.dispose() }
})

// The owner renders in its own handler of the input event, before the control has seen that event.
for (const [name, view, typed, answer] of [
  ['SpinButton', (props) => h(spin.SpinButtonRoot, { min: 0, max: 99, policies: {}, ...props }, () => h(spin.SpinButtonInput)), '7', { draft: '8' }],
  ['PinInput', (props) => h(pin.PinInputRoot, { length: 2, policies: {}, ...props }, () => [0, 1].map((index) => h(pin.PinInputInput, { key: index, index }))), '7', { modelValue: '8' }],
  ['TagsInput', (props) => h(tags.TagsInputRoot, { policies: {}, ...props }, () => h(tags.TagsInputInput)), 'x', { inputValue: 'y' }],
]) test(`${name} keeps text that its owner's render finds in the input alone, unless the owner answered with another`, async () => {
  const [[prop, answered]] = Object.entries(answer)
  const timers = async () => { await new Promise((resolve) => setTimeout(resolve, 2)); await settle() }
  for (const controlled of [false, true]) {
    const proposals = [], update = { [`onUpdate:${prop}`]: (value) => { proposals.push(value) } }
    const shows = (value) => () => view(controlled ? { ...update, [prop]: value } : update)
    const fixture = await mount(shows(''))
    try {
      const input = fixture.host.querySelector('input')
      const type = (value) => { input.value = value; return new InputEvent('input', { bubbles: true, data: value, inputType: 'insertText' }) }
      input.focus()
      const event = type(typed)
      await fixture.render()
      assert.equal(input.value, typed)
      input.dispatchEvent(event)
      assert.deepEqual(proposals, [typed])
      await fixture.render(shows(typed)); await timers()
      assert.equal(input.value, typed)
      if (controlled) {
        type(`${typed}${typed}`)
        await fixture.render(shows(answered)); await timers()
        assert.equal(input.value, answered)
      }
      assert.deepEqual(fixture.errors, [])
    } finally { fixture.dispose() }
  }
})
