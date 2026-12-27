/* What every control with a highlight does alike once its application holds it, or says where the person starts. */
import assert from 'node:assert/strict'
import test from 'node:test'
import { createTestWindow } from './happy-dom.mjs'

const window = createTestWindow({ url: 'https://sectile.dev/' })
const { document } = window
Object.assign(globalThis, {
  window, document, Node: window.Node, Element: window.Element, HTMLElement: window.HTMLElement,
  HTMLButtonElement: window.HTMLButtonElement, HTMLInputElement: window.HTMLInputElement, HTMLSelectElement: window.HTMLSelectElement,
  SVGElement: window.SVGElement, Event: window.Event, MutationObserver: window.MutationObserver,
})

const { createApp, h, nextTick, shallowRef } = await import('vue')
const { CascadeListColumn, CascadeListItem, CascadeListRoot } = await import('../.verification-dist/cascade-list.js')
const { CascadeSelectColumn, CascadeSelectContent, CascadeSelectItem, CascadeSelectRoot, CascadeSelectTrigger } = await import('../.verification-dist/cascade-select.js')
const { CheckboxTreeItem, CheckboxTreeRoot } = await import('../.verification-dist/checkbox-tree.js')
const { ComboboxContent, ComboboxInput, ComboboxItem, ComboboxRoot } = await import('../.verification-dist/combobox.js')
const { FeedItem, FeedRoot } = await import('../.verification-dist/feed.js')
const { GridCell, GridRoot, GridRow } = await import('../.verification-dist/grid.js')
const { ListboxItem, ListboxRoot } = await import('../.verification-dist/listbox.js')
const { RadioGroupItem, RadioGroupRoot } = await import('../.verification-dist/radio-group.js')
const { SelectContent, SelectItem, SelectRoot, SelectTrigger, SelectViewport } = await import('../.verification-dist/select.js')
const { TabsList, TabsRoot, TabsTrigger } = await import('../.verification-dist/tabs.js')
const { ToggleGroupItem, ToggleGroupRoot } = await import('../.verification-dist/toggle-group.js')
const { ToolbarItem, ToolbarRoot } = await import('../.verification-dist/toolbar.js')
const { TreeGridCell, TreeGridRoot, TreeGridRow } = await import('../.verification-dist/tree-grid.js')
const { TreeSelectContent, TreeSelectInput, TreeSelectItem, TreeSelectRoot } = await import('../.verification-dist/tree-select.js')
const { TreeViewItem, TreeViewRoot } = await import('../.verification-dist/tree-view.js')

const settle = async () => { for (let turn = 0; turn < 6; turn += 1) await nextTick() }
const probes = (Item, items) => items.map(id => h(Item, { key: id, value: id, 'data-probe': id }, () => id))
const columns = (state, Column, Item) => state.columns.map((_, depth) => h(Column, { key: depth, depth }, { default: ({ items }) => probes(Item, items) }))
const flat = items => items.map(id => ({ id, parentID: null }))
const popup = { position: false, unmountOnExit: false }

/** `next` moves to the item below or beside. `field` is what takes the keys of a control whose items never have the focus. */
const CONTROLS = {
  'radio group': { next: 'ArrowDown', render: (props, items, see) => h(RadioGroupRoot, { items, ...props }, see(() => probes(RadioGroupItem, items))) },
  tabs: { next: 'ArrowRight', render: (props, items, see) => h(TabsRoot, { items, activationMode: 'manual', ...props }, see(() => h(TabsList, null, () => probes(TabsTrigger, items)))) },
  'toggle group': { next: 'ArrowRight', render: (props, items, see) => h(ToggleGroupRoot, { items, ...props }, see(() => probes(ToggleGroupItem, items))) },
  toolbar: { next: 'ArrowRight', render: (props, items, see) => h(ToolbarRoot, { items, ...props }, see(() => probes(ToolbarItem, items))) },
  listbox: { next: 'ArrowDown', field: '[role=listbox]', render: (props, items, see) => h(ListboxRoot, { items, ...props }, see(() => probes(ListboxItem, items))) },
  'cascade list': { next: 'ArrowDown', render: (props, items, see) => h(CascadeListRoot, { nodes: flat(items), ...props }, see(state => columns(state, CascadeListColumn, CascadeListItem))) },
  'tree view': { next: 'ArrowDown', render: (props, items, see) => h(TreeViewRoot, { nodes: flat(items), ...props }, see(() => probes(TreeViewItem, items))) },
  'checkbox tree': { next: 'ArrowDown', render: (props, items, see) => h(CheckboxTreeRoot, { nodes: flat(items), ...props }, see(() => probes(CheckboxTreeItem, items))) },
  grid: { next: 'ArrowRight', render: (props, items, see) => h(GridRoot, { rows: [items], ...props }, see(() => h(GridRow, null, () => probes(GridCell, items)))) },
  'tree grid': {
    next: 'ArrowDown',
    render: (props, items, see) => h(TreeGridRoot, { rows: items.map(id => ({ id: `row ${id}`, parentID: null, cells: [id] })), ...props },
      see(({ rows }) => rows.map(({ id }) => h(TreeGridRow, { key: id, value: id }, () => probes(TreeGridCell, [id.slice(4)]))))),
  },
  feed: { next: 'PageDown', render: (props, items, see) => h(FeedRoot, { items, ...props }, see(() => probes(FeedItem, items))) },
  select: {
    next: 'ArrowDown',
    render: (props, items, see) => h(SelectRoot, { items, ...popup, defaultOpen: true, ...props },
      see(() => [h(SelectTrigger), h(SelectContent, null, () => h(SelectViewport, null, () => probes(SelectItem, items)))])),
  },
  'cascade select': {
    next: 'ArrowDown',
    render: (props, items, see) => h(CascadeSelectRoot, { nodes: flat(items), ...popup, defaultOpen: true, ...props },
      see(state => [h(CascadeSelectTrigger), h(CascadeSelectContent, null, () => columns(state, CascadeSelectColumn, CascadeSelectItem))])),
  },
  combobox: {
    next: 'ArrowDown', field: 'input',
    render: (props, items, see) => h(ComboboxRoot, { items: items.map(id => ({ id, label: id })), label: 'Pick', ...popup, defaultOpen: true, ...props },
      see(() => [h(ComboboxInput), h(ComboboxContent, null, () => probes(ComboboxItem, items))])),
  },
  'tree select': {
    next: 'ArrowDown', field: 'input',
    render: (props, items, see) => h(TreeSelectRoot, { nodes: flat(items), ...popup, defaultOpen: true, ...props },
      see(() => [h(TreeSelectInput), h(TreeSelectContent, null, () => probes(TreeSelectItem, items))])),
  },
}
const ALL = Object.entries(CONTROLS)
/** The popups that a person enters with their focus, so an open one always asks for an item to stand on. */
const ENTERED = ['select', 'cascade select']
const STANDING = ALL.filter(([name]) => !ENTERED.includes(name))

/** Mounts a control whose owner takes what it is asked for when `agrees` says so. */
async function mount(control, props, items, agrees = () => true) {
  const host = document.createElement('div'), given = shallowRef(props), list = shallowRef(items), told = [], errors = []
  let state
  const app = createApp({ render: () => control.render({
    ...given.value,
    'onUpdate:highlightedValue': (highlightedValue) => {
      told.push(highlightedValue)
      if ('highlightedValue' in given.value && agrees()) given.value = { ...given.value, highlightedValue }
    },
  }, list.value, slot => ({ default: (value) => { state = value; return slot(value) } })) })
  app.config.errorHandler = error => { errors.push(error) }
  app.config.warnHandler = message => { errors.push(new Error(message)) }
  document.body.append(host)
  app.mount(host)
  await settle()
  const probe = id => host.querySelector(`[data-probe="${id}"]`)
  return {
    told, errors, probe,
    shown: () => state.highlightedValue,
    heard: () => told.splice(0),
    /** Where the focus is, for a control that gives it to its items. */
    focus: () => control.field === undefined ? document.activeElement.dataset.probe : state.highlightedValue,
    stops: () => host.querySelectorAll('[tabindex="0"]').length,
    give: async (next) => { given.value = { ...given.value, ...next }; await settle() },
    replace: async (next) => { list.value = next; await settle() },
    async next() {
      const target = control.field === undefined ? probe(state.highlightedValue) : host.querySelector(control.field)
      if (document.activeElement !== target) target.focus()
      target.dispatchEvent(new window.KeyboardEvent('keydown', { key: control.next, bubbles: true, cancelable: true }))
      await settle()
    },
    dispose() { app.unmount(); host.remove() },
  }
}

for (const [name, control] of ALL) {
  test(`${name}: the highlight is where its owner says, and a key only asks for the next one`, async () => {
    let agrees = false
    const view = await mount(control, { highlightedValue: 'b' }, ['a', 'b', 'c'], () => agrees)
    try {
      assert.deepEqual([view.shown(), view.heard()], ['b', []])
      await view.next()
      assert.deepEqual([view.shown(), view.focus(), view.heard()], ['b', 'b', ['c']], 'an owner that keeps it keeps the person there')
      agrees = true
      await view.next()
      assert.deepEqual([view.shown(), view.focus(), view.heard()], ['c', 'c', ['c']])
      await view.give({ highlightedValue: 'a' })
      assert.deepEqual([view.shown(), view.focus(), view.heard()], ['a', 'a', []], 'a person inside goes along, and its owner knows already')
      assert.deepEqual(view.errors, [])
    } finally { view.dispose() }
  })

  test(`${name}: the default says where the person starts, and the control goes on by itself`, async () => {
    const view = await mount(control, { defaultHighlightedValue: 'b' }, ['a', 'b', 'c'])
    try {
      assert.deepEqual([view.shown(), view.heard()], ['b', []])
      await view.next()
      assert.deepEqual([view.shown(), view.heard(), view.errors], ['c', ['c'], []])
    } finally { view.dispose() }
  })
}

for (const [name, control] of STANDING) {
  test(`${name}: a highlight may come before its item, and one that leaves passes it on`, async () => {
    const view = await mount(control, { highlightedValue: 'late' }, ['a', 'b'])
    try {
      assert.deepEqual([view.shown(), view.heard()], [null, []])
      await view.replace(['a', 'b', 'c'])
      assert.deepEqual([view.shown(), view.heard()], [null, []], 'other items say nothing about it')
      await view.replace(['a', 'late', 'c'])
      assert.deepEqual([view.shown(), view.heard()], ['late', []])
      await view.replace(['a', 'c'])
      const [taken, ...more] = view.heard()
      // A cascade goes back to the branch that held the item, and a first column has none.
      const places = name === 'cascade list' ? [null] : ['a', 'c']
      assert.deepEqual([places.includes(taken), more, view.shown()], [true, [], taken], 'its owner hears once of what takes its place')
      assert.deepEqual(view.errors, [])
    } finally { view.dispose() }
  })

  test(`${name}: an owner may name no item, and the person still finds a way in`, async () => {
    const view = await mount(control, { highlightedValue: null }, ['a', 'b'])
    try {
      assert.deepEqual([view.shown(), view.heard()], [null, []])
      if (control.field === undefined) assert.equal(view.stops(), 1, 'one element is in the tab order')
      await view.give({ highlightedValue: 'b' })
      assert.deepEqual([view.shown(), view.heard()], ['b', []])
      await view.give({ highlightedValue: null })
      assert.deepEqual([view.shown(), view.heard(), view.errors], [null, [], []])
    } finally { view.dispose() }
  })
}

test('an item that nobody can use for now keeps the highlight that its owner gives it', async () => {
  for (const [name, control] of ALL) {
    if (name === 'feed') continue // A feed has no disabled items.
    const view = await mount(control, { highlightedValue: 'b', disabledItems: ['b'] }, ['a', 'b', 'c'])
    try {
      // Enter takes the candidate that a combobox shows, so it goes on to one that can be taken.
      assert.deepEqual([view.shown(), view.heard(), view.errors], name === 'combobox' ? ['a', ['a'], []] : ['b', [], []], name)
    } finally { view.dispose() }
  }
})

for (const name of ENTERED) test(`${name}: a visit starts at the highlight of the owner, and leaves it on the value`, async () => {
  const view = await mount(CONTROLS[name], { defaultOpen: false, open: false, highlightedValue: 'late', modelValue: 'b' }, ['a', 'b'])
  try {
    assert.deepEqual([view.shown(), view.heard()], [null, []])
    await view.replace(['a', 'b', 'late'])
    assert.deepEqual([view.shown(), view.heard()], ['late', []])
    await view.give({ open: true })
    assert.deepEqual([view.shown(), view.heard(), view.focus()], ['late', [], 'late'], 'a visit starts where the owner says')
    await view.give({ open: false })
    assert.deepEqual([view.shown(), view.heard()], ['b', ['b']], 'the next one starts at the value')
    await view.give({ highlightedValue: null })
    assert.deepEqual([view.shown(), view.heard()], [null, []])
    await view.give({ open: true })
    assert.deepEqual([view.shown(), view.heard(), view.focus()], ['b', ['b'], 'b'], 'a visit has to start somewhere')
    await view.replace(['a', 'late'])
    const taken = view.heard().at(-1)
    assert.deepEqual([view.shown(), ['a', 'late'].includes(taken), view.focus(), view.errors], [taken, true, taken, []], 'a person inside goes on to another item')
  } finally { view.dispose() }
})
