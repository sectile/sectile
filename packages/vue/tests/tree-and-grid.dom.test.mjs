/* What trees and grids do alike when their application changes something: rows, open branches, rules or an edit. */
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
const { CheckboxTreeItem, CheckboxTreeRoot } = await import('../.verification-dist/checkbox-tree.js')
const { GridCell, GridEditor, GridRoot, GridRow } = await import('../.verification-dist/grid.js')
const { HostProvider } = await import('../.verification-dist/host-provider.js')
const { TreeGridCell, TreeGridDisclosure, TreeGridEditor, TreeGridRoot, TreeGridRow } = await import('../.verification-dist/tree-grid.js')
const { TreeViewItem, TreeViewRoot } = await import('../.verification-dist/tree-view.js')

const settle = async () => { for (let turn = 0; turn < 5; turn += 1) await nextTick() }
/** `parent>child` gives the parent of a row, and a name alone gives a root. */
const flat = (rows) => rows.map((row) => { const [id, parentID = null] = row.split('>').reverse(); return { id, parentID } })

/** The controls whose rows form a tree, each with the props of its own names. */
const TREES = {
  'tree view': {
    open: 'expandedValues', item: '[data-sectile-tree-view-item="$"]',
    render: ({ rows, open, ...props }) => h(TreeViewRoot, { nodes: flat(rows), expandedValues: open, ...props }, () =>
      flat(rows).map(({ id }) => h(TreeViewItem, { key: id, value: id }, () => id))),
  },
  'checkbox tree': {
    open: 'expandedValues', item: '[data-sectile-checkbox-tree-item="$"]',
    render: ({ rows, open, ...props }) => h(CheckboxTreeRoot, { nodes: flat(rows), expandedValues: open, ...props }, () =>
      flat(rows).map(({ id }) => h(CheckboxTreeItem, { key: id, value: id }, () => id))),
  },
  'tree grid': {
    open: 'expandedValues', item: '[data-sectile-tree-grid-cell="$"]',
    render: ({ rows, open, ...props }) => h(TreeGridRoot, { rows: flat(rows).map((row) => ({ ...row, cells: [row.id] })), expandedValues: open, ...props }, () =>
      flat(rows).map(({ id }) => h(TreeGridRow, { key: id, value: id }, () => h(TreeGridCell, { value: id }, () => id)))),
  },
}

async function mount(render) {
  const host = document.createElement('div'), outside = document.createElement('input'), errors = []
  document.body.append(outside, host)
  const app = createApp({ render })
  app.config.errorHandler = (error) => { errors.push(error.message) }
  app.config.warnHandler = (message) => { errors.push(message) }
  app.mount(host)
  await settle()
  return {
    host, outside, errors,
    async press(key, target = document.activeElement) {
      const event = new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
      target.dispatchEvent(event)
      await settle()
      return event.defaultPrevented
    },
    async click(target) { target.click(); await settle() },
    dispose() { app.unmount(); host.remove(); outside.remove() },
  }
}

/** Shows one of the trees. Its owner takes every place that it hears of, unless it holds none. */
async function shownTree(control, first, controlled) {
  const given = shallowRef(first), at = shallowRef(first.at ?? null), told = [], opened = []
  let state
  const view = await mount(() => {
    const { at: _start, ...props } = given.value
    const vnode = control.render({
      ...props, ...(controlled ? { highlightedValue: at.value } : { defaultHighlightedValue: first.at }),
      'onUpdate:highlightedValue': (id) => { told.push(id); at.value = id },
      [`onUpdate:${control.open}`]: (ids) => { opened.push(ids) },
    })
    const { default: slot } = vnode.children
    vnode.children = { ...vnode.children, default: (current) => { state = current; return slot(current) } }
    return vnode
  })
  return {
    ...view, at, told, opened,
    current: () => state.highlightedValue,
    item: (id) => view.host.querySelector(control.item.replace('$', id)),
    give: async (props) => { given.value = { ...given.value, ...props }; await settle() },
  }
}

for (const [name, control] of Object.entries(TREES)) for (const controlled of [false, true]) {
  const owner = controlled ? 'given' : 'its own'

  test(`${name}, ${owner} place: it stays among the visible rows, and the tree goes on`, async () => {
    const cases = [
      ['its branch closes', { rows: ['p', 'p>c', 'p>e', 'q'], open: ['p'], at: 'e' }, { open: [] }, 'p'],
      ['its row leaves', { rows: ['p', 'p>c', 'p>e', 'q'], open: ['p'], at: 'e' }, { rows: ['p', 'p>c', 'q'] }, 'p'],
      ['its row moves into a closed branch', { rows: ['p', 'p>c', 'q'], open: ['p'], at: 'c' }, { rows: ['p', 'q', 'q>c'], open: ['p'] }, 'q'],
      ['its parent gets another name', { rows: ['p', 'p>c', 'q'], open: ['p'], at: 'c' }, { rows: ['x', 'x>c', 'q'], open: ['p'] }, 'x'],
      ['a child stands before its parent', { rows: ['c', 'q'], open: [], at: 'q' }, { rows: ['p>c', 'p'], open: [] }, 'p'],
    ]
    for (const [what, first, next, expected] of cases) {
      const view = await shownTree(control, first, controlled)
      try {
        assert.equal(view.current(), first.at)
        view.outside.focus()
        await view.give(next)
        assert.deepEqual([view.current(), document.activeElement === view.outside, view.errors], [expected, true, []], what)
        assert.deepEqual(view.told, controlled ? [expected] : [], what)
        await view.click(view.item(expected))
        await view.press('Home', view.item(expected))
        assert.deepEqual([view.current() !== null, view.errors], [true, []], `${what}: the tree still answers`)
      } finally { view.dispose() }
    }
  })

  test(`${name}, ${owner} place: the focus follows it only from inside`, async () => {
    const view = await shownTree(control, { rows: ['p', 'p>c', 'q'], open: ['p'], at: 'c' }, controlled)
    try {
      view.item('c').focus()
      await view.give({ open: [] })
      assert.equal(document.activeElement, view.item('p'))
      view.outside.focus()
      await view.give({ open: ['p'], disabledItems: ['p'] })
      if (controlled) { view.at.value = 'q'; await settle() }
      assert.equal(document.activeElement, view.outside)
    } finally { view.dispose() }
  })
}

for (const [name, control] of Object.entries(TREES)) {
  test(`${name}: a place, a branch and a disabled row may be named before they are there`, async () => {
    const view = await shownTree(control, { rows: ['q'], open: ['p'], at: 'c', disabledItems: ['e'] }, true)
    try {
      assert.deepEqual([view.current(), view.told, view.opened], [null, [], []])
      await view.give({ rows: ['q', 'p', 'p>c', 'p>e'] })
      assert.deepEqual([view.current(), view.told, view.opened, view.errors], ['c', [], [], []])
      assert.equal(view.item('e').getAttribute('aria-disabled'), 'true')
    } finally { view.dispose() }
  })

  test(`${name}: open branches given in another order are not reported back`, async () => {
    const rows = ['r1', 'r2', 'r1>a', 'r2>b', 'a>c']
    const view = await shownTree(control, { rows, open: ['r2', 'a', 'r1'], at: 'c' }, true)
    try {
      await view.give({ disabledItems: ['b'] })
      await view.give({ rows: [...rows, 'r2>d'] })
      assert.deepEqual([view.opened, view.told, view.current(), view.errors], [[], [], 'c', []])
    } finally { view.dispose() }
  })
}

test('rows that do not fit together are reported once, and change neither the control nor the rest of the page', async () => {
  const broken = {
    'tree view': ['a', 'gone>b'], 'checkbox tree': ['a', 'gone>b'], 'tree grid': ['a', 'gone>b'],
  }
  for (const [name, control] of Object.entries(TREES)) {
    const rows = shallowRef(['a', 'b']), chosen = []
    const view = await mount(() => [
      control.render({ rows: rows.value, open: [], 'onUpdate:highlightedValue': (id) => chosen.push(id) }),
      h('output', rows.value.join()),
    ])
    try {
      rows.value = broken[name]
      await settle()
      assert.equal(view.errors.length, 1, name)
      assert.equal(view.host.querySelector('output').textContent, broken[name].join(), `${name}: the page goes on`)
      await view.click(view.host.querySelector(control.item.replace('$', 'a')))
      assert.deepEqual(chosen, ['a'], `${name}: the control goes on with its rows`)
      rows.value = ['b', 'c']
      await settle()
      await view.click(view.host.querySelector(control.item.replace('$', 'c')))
      assert.deepEqual([chosen.at(-1), view.errors.length], ['c', 1], name)
    } finally { view.dispose() }
  }
  const rows = shallowRef([['a', 'b']])
  const view = await mount(() => [
    h(GridRoot, { rows: rows.value, defaultHighlightedValue: 'a' }, () => rows.value.map((row, index) => h(GridRow, { key: index }, () => row.map((id) => h(GridCell, { key: id, value: id }))))),
    h('output', String(rows.value.length)),
  ])
  try {
    rows.value = [['a', 'b'], ['a', 'c']]
    await settle()
    assert.deepEqual([view.errors.length, view.host.querySelector('output').textContent], [1, '2'])
  } finally { view.dispose() }
  const headers = shallowRef(['One'])
  const grid = await mount(() => h(TreeGridRoot, { rows: [{ id: 'r', parentID: null, cells: headers.value.length > 0 ? ['a'] : ['a', 'b'] }], headers: headers.value }))
  try {
    headers.value = []
    await settle()
    assert.equal(grid.host.firstElementChild.getAttribute('aria-colcount'), '2')
    assert.deepEqual(grid.errors, [], 'headers and rows are read together')
  } finally { grid.dispose() }
})

test('left and right follow the reading direction in a grid, and Home and End go to the ends', async () => {
  const cells = ['a', 'b', 'c']
  const grids = {
    grid: () => h(GridRoot, { rows: [cells], defaultHighlightedValue: 'b' }, () => h(GridRow, null, () => cells.map((id) => h(GridCell, { key: id, value: id })))),
    'tree grid': () => h(TreeGridRoot, { rows: [{ id: 'row', parentID: null, cells }], defaultHighlightedValue: 'b' }, () =>
      h(TreeGridRow, { value: 'row' }, () => cells.map((id) => h(TreeGridCell, { key: id, value: id })))),
  }
  for (const [name, render] of Object.entries(grids)) for (const [direction, left] of [['ltr', 'a'], ['rtl', 'c']]) {
    const view = await mount(() => h(HostProvider, { direction }, render))
    const current = () => document.activeElement.dataset.sectileGridCell ?? document.activeElement.dataset.sectileTreeGridCell
    try {
      view.host.querySelector('[data-highlighted]').focus()
      await view.press('ArrowLeft')
      assert.equal(current(), left, `${name} ${direction}`)
      await view.press('End')
      assert.equal(current(), 'c', `${name} ${direction}`)
      await view.press('Home')
      assert.equal(current(), 'a', `${name} ${direction}`)
    } finally { view.dispose() }
  }
})

/** A grid or a tree grid whose cells hold text, a button that opens the edit of its cell, and an editor. */
async function editable(kind, first = {}) {
  const texts = new Map([['a', 'one'], ['b', 'two'], ['c', 'three']]), rows = shallowRef(['a', 'b', 'c']), props = shallowRef(first)
  const mode = shallowRef('navigation'), at = shallowRef('a'), heard = [], written = []
  const own = {
    'onUpdate:highlightedValue': (id) => { heard.push(`at ${id}`); at.value = id },
    'onUpdate:editMode': (next) => { heard.push(next); mode.value = next },
  }
  const cell = (Cell, Editor, id) => h(Cell, { key: id, value: id }, () => [
    h('button', { 'data-open': id, onClick: () => { at.value = id; mode.value = 'editing' } }, 'Edit'),
    h(Editor, kind === 'grid' ? { 'data-editor': id } : { for: id, 'data-editor': id }),
  ])
  const view = await mount(() => kind === 'grid'
    ? h(GridRoot, {
      rows: rows.value.map((id) => [id]), highlightedValue: at.value, editMode: mode.value, ...own, ...props.value,
      onEditStart: (id) => heard.push(`start ${id}`), onEditCommit: (id) => heard.push(`commit ${id}`), onEditCancel: (id) => heard.push(`cancel ${id}`),
    }, () => rows.value.map((id) => h(GridRow, { key: id }, () => cell(GridCell, GridEditor, id))))
    : h(TreeGridRoot, {
      rows: rows.value.map((id) => ({ id: `row ${id}`, parentID: null, cells: [id] })), highlightedValue: at.value, editMode: mode.value, ...own,
      getCellValue: (id) => texts.get(id) ?? '', setCellValue: (id, text) => { written.push([id, text]); texts.set(id, text) }, ...props.value,
    }, () => rows.value.map((id) => h(TreeGridRow, { key: id, value: `row ${id}` }, () => cell(TreeGridCell, TreeGridEditor, id)))))
  return {
    ...view, rows, mode, at, heard, written, texts,
    give: async (next) => { props.value = { ...props.value, ...next }; await settle() },
    editor: (id) => view.host.querySelector(`[data-editor="${id}"]`), opener: (id) => view.host.querySelector(`[data-open="${id}"]`),
    async type(id, text) {
      const input = view.host.querySelector(`[data-editor="${id}"]`)
      input.value = text
      input.dispatchEvent(new window.Event('input', { bubbles: true }))
      await settle()
    },
  }
}

for (const kind of ['grid', 'tree grid']) {
  test(`${kind}: an edit that the application opens takes the focus from inside, and never from elsewhere`, async () => {
    const view = await editable(kind)
    try {
      view.opener('b').focus()
      await view.click(view.opener('b'))
      assert.deepEqual([view.at.value, view.mode.value], ['b', 'editing'])
      assert.equal(document.activeElement, view.editor('b'))
      await view.press('Escape')
      assert.equal(view.mode.value, 'navigation')
      view.outside.focus()
      view.at.value = 'c'; view.mode.value = 'editing'
      await settle()
      assert.equal(view.editor('c').hidden, false)
      assert.equal(document.activeElement, view.outside)
      assert.deepEqual(view.errors, [])
    } finally { view.dispose() }
  })

  test(`${kind}: an edit stays in its cell while rows change around it, and ends with its cell`, async () => {
    const view = await editable(kind)
    try {
      view.opener('b').focus()
      await view.click(view.opener('b'))
      const input = view.editor('b')
      view.heard.length = 0
      view.rows.value = ['x', 'b', 'c']
      await settle()
      assert.deepEqual([view.heard, view.mode.value], [[], 'editing'])
      assert.equal(document.activeElement, input)
      view.rows.value = ['x', 'c']
      await settle()
      assert.equal(view.mode.value, 'navigation')
      assert.deepEqual(view.heard.filter((what) => /commit|start/u.test(what)), [], 'nobody edited another cell')
      if (kind === 'grid') assert.deepEqual(view.heard.filter((what) => what.startsWith('cancel')), ['cancel b'])
      assert.ok(['x', 'c'].includes(view.at.value))
      assert.ok([...view.host.querySelectorAll('[data-editor]')].every(({ hidden }) => hidden))
      assert.deepEqual(view.errors, [])
    } finally { view.dispose() }
  })
}

test('a tree grid that becomes read-only or disabled takes no more text, and Escape still gives back the first text', async () => {
  for (const [switched, attribute] of [['readonly', 'readOnly'], ['disabled', 'disabled']]) {
    const view = await editable('tree grid')
    try {
      view.opener('b').focus()
      await view.click(view.opener('b'))
      await view.type('b', 'before')
      await view.give({ [switched]: true })
      assert.equal(view.editor('b')[attribute], true, switched)
      await view.type('b', 'after')
      assert.deepEqual(view.written, [['b', 'before']], switched)
      await view.give({ [switched]: false })
      assert.equal(view.editor('b')[attribute], false, switched)
    } finally { view.dispose() }
  }
  const view = await editable('tree grid', { policies: { eligible: () => true } })
  try {
    view.opener('b').focus()
    await view.click(view.opener('b'))
    await view.type('b', 'typed')
    for (let turn = 0; turn < 3; turn += 1) await view.give({ policies: { eligible: () => true } })
    view.rows.value = ['x', 'a', 'b', 'c']
    await settle()
    view.editor('b').blur()
    view.editor('b').focus()
    await settle()
    await view.press('Escape', view.editor('b'))
    assert.deepEqual([view.texts.get('b'), view.mode.value, view.errors], ['two', 'navigation', []])
  } finally { view.dispose() }
})

test('a tree grid to read needs no texts, opens and closes its branches, and edits nothing', async () => {
  const open = shallowRef([])
  const rows = [{ id: 'p', parentID: null, cells: ['p1'] }, { id: 'c', parentID: 'p', cells: ['c1'] }]
  const view = await mount(() => h(TreeGridRoot, {
    rows, readonly: true, defaultHighlightedValue: 'p1', expandedValues: open.value, 'onUpdate:expandedValues': (ids) => { open.value = ids },
  }, {
    default: ({ rows: shown, editMode }) => shown.map(({ id, level, expandable, expanded }) => h(TreeGridRow, { key: id, value: id }, () =>
      h(TreeGridCell, { value: `${id}1`, 'data-row': `${id} ${level} ${expandable} ${expanded} ${editMode}` }, () => h(TreeGridDisclosure, { for: id })))),
  }))
  const shown = () => [...view.host.querySelectorAll('[data-row]')].map(({ dataset }) => dataset.row)
  try {
    assert.deepEqual(shown(), ['p 1 true false navigation'])
    await view.click(view.host.querySelector('[data-part="disclosure"]'))
    assert.deepEqual(shown(), ['p 1 true true navigation', 'c 2 false false navigation'])
    view.host.querySelector('[data-row]').focus()
    await view.press('Enter')
    await view.press('F2')
    assert.deepEqual([shown().every((row) => row.endsWith('navigation')), view.errors], [true, []])
  } finally { view.dispose() }
})
