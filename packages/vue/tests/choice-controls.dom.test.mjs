/* What every choice control of this package does alike: its value and its items change apart, and the focus is a person's. */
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

const { createApp, createSSRApp, h, nextTick, ref, shallowRef } = await import('vue')
const { renderToString } = await import('@vue/server-renderer')
const { AccordionContent, AccordionItem, AccordionRoot, AccordionTrigger } = await import('../.verification-dist/accordion.js')
const { CascadeListColumn, CascadeListItem, CascadeListRoot } = await import('../.verification-dist/cascade-list.js')
const { CascadeSelectColumn, CascadeSelectContent, CascadeSelectItem, CascadeSelectRoot, CascadeSelectTrigger } = await import('../.verification-dist/cascade-select.js')
const { CheckboxGroupItem, CheckboxGroupRoot } = await import('../.verification-dist/checkbox-group.js')
const { CheckboxTreeItem, CheckboxTreeRoot } = await import('../.verification-dist/checkbox-tree.js')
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

const settle = async () => { for (let turn = 0; turn < 4; turn += 1) await nextTick() }
const probes = (Item, items) => items.map(id => h(Item, { key: id, value: id, 'data-probe': id }, () => id))
const columns = (Column, Item) => state => state.columns.map((_, depth) =>
  h(Column, { key: depth, depth }, { default: ({ items }) => probes(Item, items) }))
const flat = items => items.map(id => ({ id, parentID: null }))

const accordion = (props, items) => h(AccordionRoot, { items, ...props }, () => items.map(id =>
  h(AccordionItem, { key: id, value: id }, () => h(AccordionTrigger, { 'data-probe': id }, () => id))))

/** Each control under one shape. `several` holds a list, the others one value and null for none. */
const CONTROLS = {
  'radio group': { state: 'aria-checked',render: (props, items) => h(RadioGroupRoot, { items, ...props }, () => probes(RadioGroupItem, items)) },
  tabs: { state: 'aria-selected', always: true, render: (props, items) => h(TabsRoot, { items, activationMode: 'manual', ...props }, () => h(TabsList, null, () => probes(TabsTrigger, items))) },
  listbox: { state: 'aria-selected', rootHoldsFocus: true, render: (props, items) => h(ListboxRoot, { items, ...props }, () => probes(ListboxItem, items)) },
  'listbox of several': { several: true, state: 'aria-selected', rootHoldsFocus: true, render: (props, items) => h(ListboxRoot, { items, selectionMode: 'multiple', ...props }, () => probes(ListboxItem, items)) },
  select: {
    state: 'aria-selected', popup: true,
    render: (props, items) => h(SelectRoot, { items, position: false, unmountOnExit: false, defaultOpen: true, ...props }, () => [
      h(SelectTrigger), h(SelectContent, null, () => h(SelectViewport, null, () => probes(SelectItem, items))),
    ]),
  },
  'cascade list': { state: 'aria-selected', render: (props, items) => h(CascadeListRoot, { nodes: flat(items), ...props }, { default: columns(CascadeListColumn, CascadeListItem) }) },
  'cascade select': {
    state: 'aria-selected', popup: true,
    render: (props, items) => h(CascadeSelectRoot, { nodes: flat(items), position: false, unmountOnExit: false, defaultOpen: true, ...props }, {
      default: state => [h(CascadeSelectTrigger), h(CascadeSelectContent, null, () => columns(CascadeSelectColumn, CascadeSelectItem)(state))],
    }),
  },
  // The browser clicks the button of a checkbox for its keys.
  'checkbox group': { several: true, state: 'aria-checked', nativeKeys: true, render: (props, items) => h(CheckboxGroupRoot, { items, ...props }, () => probes(CheckboxGroupItem, items)) },
  'toggle group': { state: 'aria-pressed', render: (props, items) => h(ToggleGroupRoot, { items, ...props }, () => probes(ToggleGroupItem, items)) },
  'toggle group of several': { several: true, state: 'aria-pressed', render: (props, items) => h(ToggleGroupRoot, { items, selectionMode: 'multiple', ...props }, () => probes(ToggleGroupItem, items)) },
  accordion: { state: 'aria-expanded', render: accordion },
  'accordion of several': { several: true, state: 'aria-expanded', render: (props, items) => accordion({ type: 'multiple', ...props }, items) },
  'tree view': { state: 'aria-selected', render: (props, items) => h(TreeViewRoot, { nodes: flat(items), ...props }, () => probes(TreeViewItem, items)) },
  'tree view of several': { several: true, state: 'aria-selected', render: (props, items) => h(TreeViewRoot, { nodes: flat(items), selectionMode: 'multiple', ...props }, () => probes(TreeViewItem, items)) },
  'checkbox tree': { several: true, state: 'aria-checked', render: (props, items) => h(CheckboxTreeRoot, { nodes: flat(items), ...props }, () => probes(CheckboxTreeItem, items)) },
  'tree select': { state: 'aria-selected', popup: true, render: (props, items) => treeSelect(props, items) },
  'tree select of several': { several: true, state: 'aria-selected', popup: true, render: (props, items) => treeSelect({ selectionMode: 'multiple', ...props }, items) },
  grid: { state: 'aria-selected', render: (props, items) => h(GridRoot, { rows: [items], ...props }, () => h(GridRow, null, () => probes(GridCell, items))) },
  'tree grid': {
    state: 'aria-selected',
    render: (props, items) => h(TreeGridRoot, { rows: items.map(id => ({ id: `row ${id}`, parentID: null, cells: [id] })), ...props }, {
      default: ({ rows }) => rows.map(({ id }) => h(TreeGridRow, { key: id, value: id }, () => probes(TreeGridCell, [id.slice(4)]))),
    }),
  },
}
function treeSelect(props, items) {
  return h(TreeSelectRoot, { nodes: flat(items), position: false, unmountOnExit: false, defaultOpen: true, ...props }, () => [
    h(TreeSelectInput), h(TreeSelectContent, null, () => probes(TreeSelectItem, items)),
  ])
}
const ALL = Object.entries(CONTROLS)
const held = (control, ...ids) => control.several ? ids : ids[0] ?? null

async function mount(render) {
  const host = document.createElement('div'), outside = document.createElement('button'), errors = []
  document.body.append(outside, host)
  const app = createApp({ render })
  app.config.errorHandler = error => { errors.push(error) }
  app.config.warnHandler = message => { errors.push(new Error(message)) }
  app.mount(host)
  await settle()
  const probe = id => host.querySelector(`[data-probe="${id}"]`)
  return {
    host, outside, errors, probe,
    chosen: state => [...host.querySelectorAll(`[data-probe][${state}="true"]`)].map(element => element.dataset.probe),
    press: async (target, key) => {
      const event = new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
      target.dispatchEvent(event)
      await settle()
      return event.defaultPrevented
    },
    dispose() { app.unmount(); host.remove(); outside.remove() },
  }
}
/** Mounts a control whose owner takes what it is told, unless `refuses` says otherwise. */
async function owned(control, first, items) {
  const value = shallowRef(first), list = shallowRef(items), told = []
  const view = await mount(() => control.render({
    modelValue: value.value, 'onUpdate:modelValue': (next) => { told.push(next); value.value = next },
  }, list.value))
  return { ...view, value, list, told, chosen: () => view.chosen(control.state) }
}
const focusName = () => document.activeElement?.dataset.probe ?? document.activeElement?.getAttribute('role') ?? document.activeElement?.tagName

for (const [name, control] of ALL) {
  test(`${name}: a value may come before its item, and stays with its owner until then`, async () => {
    const view = await owned(control, held(control, 'late'), ['a', 'b'])
    try {
      assert.deepEqual([view.chosen(), view.told], [[], []])
      view.list.value = ['a', 'b', 'c']
      await settle()
      assert.deepEqual([view.chosen(), view.told], [[], []], 'other items say nothing about it')
      view.list.value = ['a', 'late']
      await settle()
      assert.deepEqual([view.chosen(), view.told], [['late'], []])
      view.list.value = ['a', 'b']
      await settle()
      assert.deepEqual(view.told, [held(control, ...(control.always ? ['a'] : []))], 'an item that leaves takes its value along')
      assert.deepEqual(view.errors, [])
    } finally { view.dispose() }
  })

  // A model of a form often starts with an empty text, which names no item.
  if (!control.several) test(`${name}: null and an empty text both are no choice`, async () => {
    for (const none of [null, '']) {
      const view = await owned(control, none, ['a', 'b'])
      try { assert.deepEqual([view.chosen(), view.told, view.errors], [[], [], []], JSON.stringify(none)) } finally { view.dispose() }
    }
  })

  test(`${name}: a first value that comes before its item is chosen once the item is there`, async () => {
    const list = shallowRef(['a', 'b']), told = []
    const view = await mount(() => control.render({ defaultValue: held(control, 'late'), 'onUpdate:modelValue': next => told.push(next) }, list.value))
    try {
      assert.deepEqual(view.chosen(control.state), [])
      list.value = ['a', 'late']
      await settle()
      assert.deepEqual([view.chosen(control.state), told, view.errors], [['late'], [], []])
    } finally { view.dispose() }
  })

  test(`${name}: a person who chooses replaces one awaited value and keeps several`, async () => {
    const view = await owned(control, held(control, 'late'), ['a', 'b'])
    try {
      view.probe('b').click()
      await settle()
      assert.deepEqual(view.told, [control.several ? ['b', 'late'] : held(control, 'b')])
      assert.deepEqual(view.chosen(), ['b'])
      view.list.value = ['a', 'b', 'late']
      await settle()
      assert.deepEqual(view.chosen(), control.several ? ['b', 'late'] : ['b'])
      assert.deepEqual([view.told.length, view.errors], [1, []])
    } finally { view.dispose() }
  })

  test(`${name}: new items and a value of theirs arrive together, in either order`, async () => {
    for (const valueFirst of [false, true]) {
      const state = shallowRef({ items: ['a', 'b'], value: held(control, 'a') }), told = []
      const view = await mount(() => {
        const { items, value } = state.value, report = { 'onUpdate:modelValue': next => told.push(next) }
        const vnode = control.render({ modelValue: value, ...report }, items)
        const { modelValue, ...rest } = vnode.props
        vnode.props = valueFirst ? { modelValue, ...rest } : { ...rest, modelValue }
        return vnode
      })
      try {
        state.value = { items: ['x', 'y'], value: held(control, 'y') }
        await settle()
        assert.deepEqual([view.chosen(control.state), told, view.errors], [['y'], [], []])
      } finally { view.dispose() }
    }
  })

  test(`${name}: the focus stays where the application put it, or where a click left it`, async () => {
    let target
    const value = shallowRef(held(control)), told = []
    const view = await mount(() => control.render({
      modelValue: value.value, 'onUpdate:modelValue': (next) => { told.push(next); value.value = next; target?.focus() },
    }, ['a', 'b', 'c']))
    try {
      if (!control.popup) {
        view.outside.focus()
        view.probe('b').click()
        await settle()
        assert.deepEqual([told.length, focusName()], [1, 'BUTTON'], 'an editor keeps the focus when a click takes none')
        assert.equal(document.activeElement, view.outside)
      }
      target = view.outside
      const entry = control.rootHoldsFocus ? view.probe('a').parentElement : view.probe('a')
      entry.focus()
      view.probe('c').click()
      await settle()
      assert.equal(document.activeElement === view.outside, true, `after a click the focus is on ${focusName()}`)
      if (control.popup || control.nativeKeys) return
      value.value = held(control)
      await settle()
      const before = told.length
      entry.focus()
      await view.press(entry, ' ')
      assert.equal(told.length, before + 1)
      assert.equal(document.activeElement === view.outside, true, `after a key the focus is on ${focusName()}`)
      assert.deepEqual(view.errors, [])
    } finally { view.dispose() }
  })
}

test('a value from outside is where the next visit enters, unless the focus is inside', async () => {
  for (const name of ['radio group', 'tabs', 'cascade list']) {
    const view = await owned(CONTROLS[name], 'a', ['a', 'b', 'c'])
    const stops = () => ['a', 'b', 'c'].map(id => view.probe(id).tabIndex)
    try {
      view.outside.focus()
      view.value.value = 'c'
      await settle()
      assert.deepEqual([stops(), document.activeElement === view.outside], [[-1, -1, 0], true], name)
      view.probe('c').focus()
      view.value.value = 'a'
      await settle()
      assert.deepEqual([stops(), focusName()], [[-1, -1, 0], 'c'], `${name}: the person keeps their place`)
    } finally { view.dispose() }
  }
})

test('radios and tabs go round their ends, and tabs of an order stop there', async () => {
  for (const [name, props, reached] of [['radio group', { orientation: 'horizontal' }, 'a'], ['tabs', {}, 'a'], ['tabs', { boundary: 'stop' }, 'c']]) {
    const view = await mount(() => CONTROLS[name].render({ defaultValue: 'c', ...props }, ['a', 'b', 'c']))
    try {
      view.probe('c').focus()
      assert.equal(await view.press(view.probe('c'), 'ArrowRight'), true)
      assert.equal(focusName(), reached, `${name} ${JSON.stringify(props)}`)
    } finally { view.dispose() }
  }
})

test('a form gets the chosen value of a disabled item, nothing for an awaited one, and the first value after a reset', async () => {
  for (const name of ['radio group', 'listbox', 'select', 'cascade list', 'cascade select']) {
    const control = CONTROLS[name], list = shallowRef(['a', 'b', 'c'])
    const view = await mount(() => h('form', null, control.render({ name: 'choice', defaultValue: 'a', disabledItems: ['a'] }, list.value)))
    const submitted = () => new window.FormData(view.host.querySelector('form')).get('choice')
    try {
      assert.equal(submitted(), 'a', `${name}: a disabled item stays chosen`)
      // A popup closes with its first choice.
      for (const id of control.popup ? ['c'] : ['b', 'c']) {
        view.probe(id).click()
        await settle()
      }
      assert.equal(submitted(), 'c', name)
      view.host.querySelector('form').reset()
      // A later listener may still cancel the reset, so the controls wait for a task.
      await new Promise((resolve) => { setTimeout(resolve) })
      await settle()
      assert.deepEqual([submitted(), view.chosen(control.state)], ['a', ['a']], `${name}: after a reset`)
    } finally { view.dispose() }
    const late = await mount(() => h('form', null, control.render({ name: 'choice', modelValue: 'late' }, ['a'])))
    try { assert.ok(!new window.FormData(late.host.querySelector('form')).get('choice'), `${name}: a value without its item`) }
    finally { late.dispose() }
  }
})

for (const [name, prop] of [['listbox', 'selectionMode'], ['toggle group', 'selectionMode'], ['accordion', 'type'], ['tree view', 'selectionMode'], ['tree select', 'selectionMode']]) {
  test(`${name}: a choice of several that becomes one keeps the first, and its owner hears so`, async () => {
    const control = CONTROLS[name], mode = shallowRef('multiple'), value = shallowRef(['b', 'c']), told = []
    const view = await mount(() => control.render({
      [prop]: mode.value, modelValue: value.value, 'onUpdate:modelValue': next => { told.push(next); value.value = next },
    }, ['a', 'b', 'c']))
    try {
      assert.deepEqual(view.chosen(control.state), ['b', 'c'])
      mode.value = 'single'
      await settle()
      assert.deepEqual([view.chosen(control.state), told, view.errors], [['b'], ['b'], []])
      mode.value = 'multiple'
      await settle()
      view.probe('c').click()
      await settle()
      assert.deepEqual([view.chosen(control.state), told.at(-1), view.errors], [['b', 'c'], ['b', 'c'], []])
    } finally { view.dispose() }
  })
}

test('a cascade keeps its open columns when its nodes come again, and shows a branch that can be chosen', async () => {
  const tree = () => [{ id: 'asia', parentID: null }, { id: 'korea', parentID: 'asia' }, { id: 'seoul', parentID: 'korea' }, { id: 'europe', parentID: null }]
  const nodes = shallowRef(tree()), told = []
  const view = await mount(() => h(CascadeListRoot, { nodes: nodes.value, 'onUpdate:modelValue': next => told.push(next) }, { default: columns(CascadeListColumn, CascadeListItem) }))
  try {
    view.probe('asia').click(); await settle()
    view.probe('korea').click(); await settle()
    assert.ok(view.probe('seoul'))
    nodes.value = [...tree(), { id: 'africa', parentID: null }]
    await settle()
    assert.ok(view.probe('seoul'), 'the columns stay open')
    assert.deepEqual([told, view.errors], [[], []])
  } finally { view.dispose() }
  const branch = await mount(() => h(CascadeListRoot, { nodes: tree(), modelValue: 'korea', policies: { selectableBranches: true } }, { default: columns(CascadeListColumn, CascadeListItem) }))
  try { assert.deepEqual([branch.chosen('aria-selected'), branch.errors], [['korea'], []]) }
  finally { branch.dispose() }
})

test('an accordion section belongs to the value it has now, to its own accordion, and opens for a search without the focus', async () => {
  const id = ref('a'), opened = [], inner = []
  const view = await mount(() => h(AccordionRoot, { items: ['a', 'b'], type: 'multiple', 'onUpdate:modelValue': next => opened.push(next) }, () => [
    h(AccordionItem, { value: id.value }, () => [
      h(AccordionTrigger, { 'data-probe': 'outer' }, () => 'Outer'),
      h(AccordionContent, { hiddenUntilFound: true, 'data-content': '' }, () => h(AccordionRoot, { items: ['a'], 'onUpdate:modelValue': next => inner.push(next) }, () =>
        h(AccordionItem, { value: 'a' }, () => h(AccordionTrigger, { 'data-probe': 'inner' }, () => 'Inner')))),
    ]),
  ]))
  try {
    id.value = 'b'
    await settle()
    view.probe('outer').click()
    await settle()
    assert.deepEqual(opened.splice(0), [['b']])
    view.probe('inner').click()
    await settle()
    assert.deepEqual([opened, inner.length], [[], 1])
    view.probe('outer').click()
    await settle()
    opened.length = 0
    view.outside.focus()
    view.host.querySelector('[data-content]').dispatchEvent(new window.Event('beforematch', { bubbles: true }))
    await settle()
    assert.deepEqual([opened, view.probe('outer').getAttribute('aria-expanded')], [[['b']], 'true'])
    assert.ok(document.activeElement === view.outside, 'a search moves no focus')
    assert.deepEqual(view.errors, [])
  } finally { view.dispose() }
})

test('a tool that says it is disabled is passed over, and keeps its highlight while that lasts', async () => {
  const disabled = shallowRef(['b']), shown = shallowRef(['a', 'b', 'c']), highlighted = [], invoked = []
  const view = await mount(() => h(ToolbarRoot, {
    items: ['a', 'b', 'c'], 'onUpdate:highlightedValue': next => highlighted.push(next), onInvoke: next => invoked.push(next),
  }, () => shown.value.map(id => h(ToolbarItem, { key: id, value: id, as: 'div', 'data-probe': id, disabled: disabled.value.includes(id) }, () => id))))
  const stops = () => ['a', 'b', 'c'].map(id => view.probe(id).tabIndex)
  try {
    view.probe('a').focus()
    await view.press(view.probe('a'), 'ArrowRight')
    assert.equal(focusName(), 'c')
    view.probe('b').click()
    await settle()
    assert.deepEqual([highlighted, invoked], [['a', 'c'], []])

    disabled.value = ['c']
    await settle()
    assert.deepEqual([stops(), view.probe('c').hasAttribute('data-highlighted')], [[0, -1, -1], true])
    await view.press(view.probe('c'), 'Enter')
    assert.deepEqual([highlighted.length, invoked], [2, []], 'a pending action runs once')
    disabled.value = []
    await settle()
    assert.deepEqual(stops(), [-1, -1, 0])
    await view.press(view.probe('c'), 'Enter')
    assert.deepEqual(invoked, ['c'])

    disabled.value = ['a']
    await settle()
    shown.value = ['b', 'c']
    await settle()
    disabled.value = []
    shown.value = ['a', 'b', 'c']
    await settle()
    await view.press(view.probe('c'), 'Home')
    assert.equal(focusName(), 'a', 'an item that is gone disables nothing')
    assert.deepEqual(view.errors, [])
  } finally { view.dispose() }

  const html = await renderToString(createSSRApp({ render: () => h(ToolbarRoot, { items: ['a', 'b'] }, () => [
    h(ToolbarItem, { value: 'a', disabled: true }), h(ToolbarItem, { value: 'b' }),
  ]) }))
  assert.deepEqual(html.match(/<button[^>]*>/g).map(item => item.match(/tabindex="(-?\d)"/)[1]), ['-1', '0'])
})
