/* What Opus adds around a feed, a grid, a tree grid and a tree select, and what it hands on from them. */
import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { Window } from 'happy-dom'

globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__ ??= { emit() {} }
const window = new Window({ url: 'https://sectile.test/collection-wrappers' })
after(async () => {
  await window.happyDOM.abort()
  await window.happyDOM.close()
})
Object.assign(globalThis, {
  window, document: window.document, Node: window.Node, Element: window.Element, HTMLElement: window.HTMLElement,
  HTMLInputElement: window.HTMLInputElement, HTMLButtonElement: window.HTMLButtonElement, HTMLSelectElement: window.HTMLSelectElement,
  HTMLFormElement: window.HTMLFormElement, SVGElement: window.SVGElement, Event: window.Event, MouseEvent: window.MouseEvent,
  KeyboardEvent: window.KeyboardEvent, MutationObserver: window.MutationObserver, ResizeObserver: window.ResizeObserver,
  requestAnimationFrame: window.requestAnimationFrame.bind(window), cancelAnimationFrame: window.cancelAnimationFrame.bind(window),
  getComputedStyle: window.getComputedStyle.bind(window),
})
const { createApp, h, ref, shallowRef } = await import('vue')
const {
  Feed, FeedItem, Grid, GridCell, GridRow, TabularEditTrigger, TreeGrid, TreeGridCell, TreeGridEditor, TreeGridRow, TreeSelect,
} = await import('@sectile/opus')

const settle = () => new Promise(resolve => setTimeout(resolve, 20))

async function mount(t, render) {
  const container = document.createElement('div'), errors = []
  document.body.append(container)
  const app = createApp({ render })
  app.config.errorHandler = error => { errors.push(error.message) }
  app.mount(container)
  t.after(() => { app.unmount(); container.remove() })
  await settle()
  return { container, errors }
}

const treeRows = [{ id: 'docs', parentID: null, cells: ['docs:name'] }, { id: 'guide', parentID: 'docs', cells: ['guide:name'] }]

test('a feed, a grid and a tree grid hand on their element and their focus', async t => {
  for (const [name, view, current] of [
    ['Feed', root => h(Feed, { ref: root, items: ['a', 'b'], 'aria-label': 'Feed' }), '[role=article]'],
    ['Grid', root => h(Grid, { ref: root, rows: [['a', 'b']], label: 'Grid', defaultHighlightedValue: 'a' }, () => h(GridRow, null, () => ['a', 'b'].map(value => h(GridCell, { value }, () => value)))), '[role=gridcell]'],
    // Without a current cell the first one becomes it.
    ['TreeGrid', root => h(TreeGrid, { ref: root, rows: treeRows, label: 'Tree grid' }, ({ rows }) => rows.map(({ id }) => h(TreeGridRow, { key: id, value: id }, () => h(TreeGridCell, { value: `${id}:name` }, () => id)))), '[role=gridcell]'],
  ]) {
    const root = ref()
    const { container, errors } = await mount(t, () => view(root))
    assert.deepEqual(errors, [], name)
    assert.ok(root.value.element === container.firstElementChild, `${name} hands on its element`)
    root.value.focus(); await settle()
    assert.ok(document.activeElement === container.querySelector(current), `${name} hands on its focus`)
    document.activeElement.blur()
  }
})

test('a feed takes its items as all there is until its author says otherwise', async t => {
  const sizes = container => [...container.querySelectorAll('[role=article]')].map(item => `${item.getAttribute('aria-posinset')}/${item.getAttribute('aria-setsize')}`)
  const props = shallowRef({})
  const { container, errors } = await mount(t, () => h(Feed, { items: ['a', 'b'], 'aria-label': 'Feed', ...props.value }))
  assert.deepEqual(sizes(container), ['1/2', '2/2'])
  props.value = { start: 3, total: 9 }; await settle()
  assert.deepEqual(sizes(container), ['4/9', '5/9'])
  props.value = { start: 3, total: null }; await settle()
  assert.deepEqual(sizes(container), ['4/-1', '5/-1'])
  // A feed with its own parts says what it knows itself.
  const own = await mount(t, () => h(Feed, { items: ['a', 'b'], 'aria-label': 'Own feed' }, () => ['a', 'b'].map(value => h(FeedItem, { key: value, value }, () => value))))
  assert.deepEqual(sizes(own.container), ['1/-1', '2/-1'])
  assert.deepEqual([...errors, ...own.errors], [])
})

const treeNodes = [
  { id: 'docs', parentID: null, label: 'Documents' }, { id: 'guide', parentID: 'docs', label: 'Guide' }, { id: 'music', parentID: null, label: 'Music' },
]
const shown = () => [...document.querySelectorAll('[data-scope="tree-select"][role=treeitem]')].map(item => item.getAttribute('data-sectile-tree-select-item') ?? item.id)

test('the search a tree select does itself follows its nodes and their labels', async t => {
  const nodes = shallowRef(treeNodes)
  const { errors } = await mount(t, () => h(TreeSelect, { nodes: nodes.value, inputValue: 'guide', open: true, portal: false, 'aria-label': 'Files' }))
  const before = shown()
  assert.equal(before.length, 2, 'the branch of the match shows with it')
  nodes.value = [...treeNodes, { id: 'tour', parentID: 'music', label: 'Tour guide' }]; await settle()
  assert.equal(shown().length, 4)
  nodes.value = treeNodes.map(node => node.id === 'guide' ? { ...node, label: 'Manual' } : node); await settle()
  assert.equal(shown().length, 0)
  assert.deepEqual(errors, [])
})

test('a tree select leaves the search to an author who listens for it', async t => {
  const requests = [], root = ref()
  const { errors } = await mount(t, () => h(TreeSelect, {
    ref: root, nodes: treeNodes, inputValue: 'guide', open: true, portal: false, 'aria-label': 'Files', onSearch: request => { requests.push(request) },
  }))
  assert.deepEqual(requests.map(({ query }) => query), ['guide'])
  assert.equal(root.value.resolveSearch(requests[0], ['music']), true)
  await settle()
  assert.equal(shown().length, 1)
  assert.deepEqual(errors, [])
})

test('the button of a cell opens its editor with a click and keeps Enter and Space for itself', async t => {
  const highlighted = ref(null), editMode = ref('navigation'), names = new Map([['docs:name', 'Documents'], ['guide:name', 'Guide']])
  const { container, errors } = await mount(t, () => h(TreeGrid, {
    rows: treeRows, label: 'Files', highlightedValue: highlighted.value, editMode: editMode.value,
    'onUpdate:highlightedValue': value => { highlighted.value = value }, 'onUpdate:editMode': value => { editMode.value = value },
    getCellValue: id => names.get(id), setCellValue: (id, value) => { names.set(id, value) },
  }, () => h(TreeGridRow, { value: 'docs' }, () => h(TreeGridCell, { value: 'docs:name' }, () => [
    h(TabularEditTrigger, { onClick: () => { highlighted.value = 'docs:name'; editMode.value = 'editing' } }, () => 'Documents'),
    h(TreeGridEditor, { for: 'docs:name', label: 'New name' }),
  ]))))
  const trigger = container.querySelector('button.opus-tabular-edit-trigger')
  trigger.focus(); await settle()
  for (const key of ['Enter', ' ']) {
    const event = new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
    trigger.dispatchEvent(event); await settle()
    assert.equal(event.defaultPrevented, false, `${JSON.stringify(key)} presses the button`)
    assert.equal(editMode.value, 'navigation')
  }
  trigger.click(); await settle()
  assert.equal(editMode.value, 'editing')
  assert.equal(document.activeElement.tagName, 'INPUT')
  assert.equal(document.activeElement.value, 'Documents')
  assert.deepEqual(errors, [])
})
