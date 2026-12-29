import assert from 'node:assert/strict'
import test from 'node:test'
import { renderToString } from '@vue/server-renderer'
import { createSSRApp, h } from 'vue'
import { CarouselIndicator, CarouselIndicatorGroup, CarouselNext, CarouselPause, CarouselPrevious, CarouselRoot, CarouselScroller, CarouselSlide, CarouselTrack } from '../.verification-dist/carousel.js'
import { FeedItem, FeedLoadEarlier, FeedLoadNewer, FeedRoot } from '../.verification-dist/feed.js'
import { GridCell, GridRoot, GridRow } from '../.verification-dist/grid.js'
import { SequenceReorderHandle, SequenceReorderItem, SequenceReorderRoot, TreeReorderHandle, TreeReorderItem, TreeReorderRoot, TreeReorderDropTarget } from '../.verification-dist/reorder.js'
import { TreeGridCell, TreeGridDisclosure, TreeGridEditor, TreeGridGroup, TreeGridHeader, TreeGridRoot, TreeGridRow } from '../.verification-dist/tree-grid.js'
import { TreeViewDisclosure, TreeViewGroup, TreeViewItem, TreeViewRoot } from '../.verification-dist/tree-view.js'
import { HostProvider } from '../.verification-dist/host-provider.js'

async function render(component) { return renderToString(createSSRApp({ render: component })) }

test('Vue carousel composes slides, controls, and direct indicators', async () => {
  const html = await render(() => h(CarouselRoot, { slides: ['one', 'two'], defaultValue: 'one' }, { default: () => [
    h(CarouselPrevious), h(CarouselTrack, null, { default: () => [h(CarouselSlide, { value: 'one' }), h(CarouselSlide, { value: 'two' })] }),
    h(CarouselNext), h(CarouselPause), h(CarouselIndicatorGroup, null, { default: () => [h(CarouselIndicator, { value: 'one' }), h(CarouselIndicator, { value: 'two' })] }),
  ] }))
  assert.match(html, /data-part="previous"/)
  assert.match(html, /data-part="next"/)
  assert.match(html, /data-part="indicator"/)
  assert.match(html, /data-state="active"/)
  assert.match(html, /aria-label="Go to slide 1"/)
  assert.match(html, /aria-label="Go to slide 2"/)
  assert.match(html, /aria-label="Previous slide"/)
  assert.match(html, /aria-label="Next slide"/)
  assert.match(html, /aria-label="Pause automatic rotation"/)
})

test('Vue carousel SSR renders the connection roles, relationships, and Tab stops', async () => {
  const html = await render(() => h(CarouselRoot, { id: 'deals', slides: ['one', 'two'], label: 'Deals', policies: { wrap: false } }, { default: () => [
    h(CarouselPrevious), h(CarouselTrack, null, { default: () => [h(CarouselSlide, { value: 'one' }), h(CarouselSlide, { value: 'two' })] }),
    h(CarouselNext), h(CarouselIndicatorGroup, null, { default: () => [h(CarouselIndicator, { value: 'one' }), h(CarouselIndicator, { value: 'two' })] }),
  ] }))
  const root = html.match(/<section[^>]+data-part="root"[^>]*>/)?.[0]
  assert.match(root, /role="region"/)
  assert.match(root, /aria-roledescription="carousel"/)
  assert.match(root, /aria-label="Deals"/)
  assert.match(html, /id="deals-slide-2" role="group" aria-roledescription="slide" aria-label="2 of 2"/)
  assert.match(html, /role="tablist" aria-label="Choose slide" aria-orientation="horizontal"/)
  assert.match(html, /role="tab" aria-controls="deals-slide-1" aria-selected="true" tabindex="0"/)
  assert.match(html, /role="tab" aria-controls="deals-slide-2" aria-selected="false" tabindex="-1"/)
  assert.match(html.match(/<button[^>]+data-part="previous"[^>]*>/)?.[0], /aria-disabled="true"/)
  assert.match(html.match(/<button[^>]+data-part="next"[^>]*>/)?.[0], /aria-disabled="false"/)
})

test('Vue carousel lets a page without scripts scroll to every slide', async () => {
  const html = await render(() => h(CarouselRoot, { id: 'deals', slides: ['one', 'two'], defaultValue: 'two', orientation: 'vertical' }, () => [
    h(CarouselScroller, null, () => ['one', 'two'].map(value => h(CarouselSlide, { value }, () => value))),
    h(CarouselIndicatorGroup, null, () => ['one', 'two'].map(value => h(CarouselIndicator, { value }))),
  ]))
  assert.match(html, /<div aria-live="polite" aria-atomic="false" data-scope="carousel" data-part="scroller" data-orientation="vertical">/)
  assert.equal(html.match(/data-part="slide"/g).length, 2)
  assert.doesNotMatch(html, / hidden| inert|aria-hidden/)
  assert.deepEqual(html.match(/data-part="indicator"[^>]*>/g).map(tag => tag.includes('data-in-view')), [false, true])
})

test('Vue carousel names custom indicators and respects authored names during SSR', async () => {
  const html = await render(() => h(CarouselRoot, { slides: ['a', 'b', 'c', 'd'], getIndicatorLabel: (id, index, count) => `Show ${id} ${index + 1}/${count}` }, () =>
    h(CarouselIndicatorGroup, null, () => [
      h(CarouselIndicator, { value: 'a' }),
      h(CarouselIndicator, { value: 'b', 'aria-labelledby': 'slide-b' }),
      h(CarouselIndicator, { value: 'c', asChild: true }, () => h('button', { 'aria-label': 'Third slide' })),
      h(CarouselIndicator, { value: 'd', asChild: true }, () => h('button')),
    ])))
  assert.match(html, /aria-label="Show a 1\/4"/)
  assert.match(html, /aria-label="Show d 4\/4"/)
  assert.match(html, /aria-labelledby="slide-b"/)
  assert.match(html, /aria-label="Third slide"/)
  assert.doesNotMatch(html, /aria-label="Show [bc]/)
})

test('Vue feed exposes native articles and explicit window requests', async () => {
  const html = await render(() => h(FeedRoot, { items: ['one', 'two'] }, { default: () => [h(FeedLoadEarlier), h(FeedItem, { value: 'one' }), h(FeedItem, { value: 'two' }), h(FeedLoadNewer)] }))
  assert.match(html, /data-part="load-earlier"/)
  assert.equal((html.match(/<article/g) ?? []).length, 2)
  assert.match(html, /data-part="load-newer"/)
})

test('Vue feed SSR renders the feed role and the current article Tab stop', async () => {
  const html = await render(() => h(FeedRoot, { items: ['one', 'two'], label: 'Updates', setSize: 2 }, { default: () => [h(FeedItem, { value: 'one' }), h(FeedItem, { value: 'two' })] }))
  assert.match(html, /role="feed" aria-label="Updates"/)
  const articles = html.match(/<article[^>]*>/g) ?? []
  assert.deepEqual(articles.map((article) => article.match(/tabindex="(-?\d+)"/)?.[1]), ['0', '-1'])
  for (const article of articles) assert.match(article, /role="article" aria-setsize="2"/)
})

test('Vue reorder roots expose sequence and tree compound boundaries', async () => {
  const sequence = await render(() => h(SequenceReorderRoot, { items: ['a', 'b'] }, {
    default: () => [h(SequenceReorderItem, { value: 'a' }, { default: () => h(SequenceReorderHandle, { label: 'Move A' }) }), h(SequenceReorderItem, { value: 'b' })],
  }))
  const tree = await render(() => h(TreeReorderRoot, { controlled: true, nodes: [{ id: 'root', parentID: null }, { id: 'a', parentID: 'root' }, { id: 'b', parentID: 'root' }] }, {
    default: () => h(TreeReorderItem, { value: 'b' }, { default: ({ position, level, setSize }) => [h(TreeReorderHandle, { label: 'Move B' }), `Sibling ${position}, level ${level}, size ${setSize}`] }),
  }))
  assert.match(sequence, /data-scope="sequence-reorder"/)
  assert.equal((sequence.match(/data-part="item"/g) ?? []).length, 2)
  assert.match(tree, /role="tree"/)
  assert.match(tree, /role="treeitem"/)
  assert.match(tree, /Sibling 2, level 2, size 2/)
  assert.match(tree, /aria-level="2"/)
  assert.match(tree, /aria-posinset="2" aria-setsize="2"/)
  for (const html of [sequence, tree]) assert.match(html, /<button[^>]+type="button"[^>]+aria-label="Move [AB]"/)
})

test('Vue sequence reorder takes its reading direction from the prop or the host', async () => {
  const sequence = props => render(() => h(SequenceReorderRoot, { items: ['a'], orientation: 'horizontal', ...props }, { default: () => h(SequenceReorderItem, { value: 'a' }) }))
  assert.match(await sequence({}), /data-part="root"[^>]* dir="ltr"/)
  assert.match(await sequence({ direction: 'rtl' }), /data-part="root"[^>]* dir="rtl"/)
  const hosted = await render(() => h(HostProvider, { direction: 'rtl' }, () => h(SequenceReorderRoot, { items: ['a'] }, { default: () => h(SequenceReorderItem, { value: 'a' }) })))
  assert.match(hosted, /data-part="root"[^>]* dir="rtl"/)
})

test('Vue sequence reorder with host semantics renders no list roles or item Tab stops', async () => {
  const html = await render(() => h(SequenceReorderRoot, { items: ['a', 'b'], semantics: 'none', handleOnly: true, label: 'Tabs' }, {
    default: () => ['a', 'b'].map(value => h(SequenceReorderItem, { value }, { default: () => h(SequenceReorderHandle, { label: value }) })),
  }))
  const root = html.match(/<div[^>]+data-part="root"[^>]*>/)?.[0]
  assert.doesNotMatch(root, /role=|aria-label|aria-roledescription/)
  const items = html.match(/<div[^>]+data-part="item"[^>]*>/g) ?? []
  assert.equal(items.length, 2)
  for (const item of items) assert.doesNotMatch(item, /role=|tabindex|aria-keyshortcuts|aria-posinset|aria-setsize/)
  assert.equal((html.match(/data-part="handle"/g) ?? []).length, 2)
})

test('Vue reorder items project disabled to the DOM owner and their slots', async () => {
  const slots = []
  const sequence = await render(() => h(SequenceReorderRoot, { items: ['a', 'b'] }, {
    default: () => ['a', 'b'].map(value => h(SequenceReorderItem, { value, disabled: value === 'a' }, { default: state => { slots.push(state.disabled); return value } })),
  }))
  const tree = await render(() => h(TreeReorderRoot, { nodes: [{ id: 'a', parentID: null }] }, {
    default: () => h(TreeReorderItem, { value: 'a', disabled: true }, { default: state => { slots.push(state.disabled); return 'A' } }),
  }))
  assert.match(sequence.match(/<div[^>]+data-value="a"[^>]*>/)?.[0], /aria-disabled="true" data-disabled/)
  assert.doesNotMatch(sequence.match(/<div[^>]+data-value="b"[^>]*>/)?.[0], /aria-disabled/)
  assert.match(tree.match(/<div[^>]+data-value="a"[^>]*>/)?.[0], /aria-disabled="true"/)
  assert.deepEqual(slots, [true, false, true])
})

test('Vue fixed reorder items keep their place without being announced as disabled', async () => {
  const slots = []
  const item = (Item, Handle, props, ...children) => h(Item, props, { default: state => { slots.push([state.value, state.fixed, state.disabled]); return [h(Handle, { label: `Move ${props.value}` }), ...children] } })
  const sequence = await render(() => h(SequenceReorderRoot, { items: ['a', 'b'] }, {
    default: () => [item(SequenceReorderItem, SequenceReorderHandle, { value: 'a', fixed: true }), item(SequenceReorderItem, SequenceReorderHandle, { value: 'b' })],
  }))
  const columns = await render(() => h(TreeReorderRoot, { layout: 'columns', nodes: [{ id: 'todo', parentID: null }, { id: 'card', parentID: 'todo' }] }, {
    default: () => item(TreeReorderItem, TreeReorderHandle, { value: 'todo', fixed: true }, item(TreeReorderItem, TreeReorderHandle, { value: 'card' })),
  }))
  const part = (html, attribute, value) => html.match(new RegExp(`<[^>]+${attribute}="${value}"[^>]*>`))?.[0]
  for (const [html, fixed, movable] of [[sequence, 'a', 'b'], [columns, 'todo', 'card']]) {
    for (const element of [part(html, 'data-value', fixed), part(html, 'aria-label', `Move ${fixed}`)]) {
      assert.match(element, /data-sectile-reorder-fixed/)
      assert.doesNotMatch(element, /aria-disabled|data-disabled|aria-keyshortcuts| disabled/)
    }
    assert.match(part(html, 'data-value', fixed), /tabindex="0"/)
    for (const element of [part(html, 'data-value', movable), part(html, 'aria-label', `Move ${movable}`)]) {
      assert.match(element, /aria-keyshortcuts/)
      assert.doesNotMatch(element, /data-sectile-reorder-fixed/)
    }
  }
  assert.deepEqual(slots, [['a', true, false], ['b', false, false], ['todo', true, false], ['card', false, false]])
})

test('Vue reorder SSR renders the connection item keyboard entry', async () => {
  const sequence = await render(() => h(SequenceReorderRoot, { items: ['a', 'b'] }, {
    default: () => [h(SequenceReorderItem, { value: 'a' }), h(SequenceReorderItem, { value: 'b' })],
  }))
  const columns = await render(() => h(TreeReorderRoot, { layout: 'columns', nodes: [{ id: 'todo', parentID: null }, { id: 'card', parentID: 'todo' }] }, {
    default: () => h(TreeReorderItem, { value: 'todo' }, { default: () => h(TreeReorderItem, { value: 'card' }) }),
  }))
  const items = sequence.match(/<div[^>]+data-part="item"[^>]*>/g) ?? []
  assert.equal(items.length, 2)
  for (const item of items) assert.match(item, /tabindex="0" aria-keyshortcuts="Alt\+ArrowUp Alt\+ArrowDown Alt\+Home Alt\+End"/)
  assert.match(columns.match(/<div[^>]+data-value="todo"[^>]*>/)?.[0], /tabindex="0" aria-keyshortcuts="Alt\+ArrowLeft Alt\+ArrowRight Alt\+Home Alt\+End"/)
  assert.match(columns.match(/<div[^>]+data-value="card"[^>]*>/)?.[0], /tabindex="0" aria-keyshortcuts="Alt\+ArrowUp Alt\+ArrowDown Alt\+ArrowLeft Alt\+ArrowRight Alt\+Home Alt\+End"/)
  // A tree is one composite Tab stop: the first item in tree order, with authored item tab indexes and handles excluded.
  const tree = await render(() => h(TreeReorderRoot, { nodes: [{ id: 'root', parentID: null }, { id: 'a', parentID: 'root' }, { id: 'b', parentID: 'root' }] }, {
    default: () => ['root', 'a', 'b'].map(value => h(TreeReorderItem, { value, tabindex: '0' }, { default: () => h(TreeReorderHandle, { label: `Move ${value}` }) })),
  }))
  assert.deepEqual((tree.match(/<div[^>]+role="treeitem"[^>]*>/g) ?? []).map(item => item.match(/tabindex="(-?\d+)"/)?.[1]), ['0', '-1', '-1'])
  const handles = tree.match(/<button[^>]+data-part="handle"[^>]*>/g) ?? []
  assert.equal(handles.length, 3)
  for (const handle of handles) assert.match(handle, /tabindex="-1"/)
})

test('Vue grid and tree view expose their semantic compound parts', async () => {
  const grid = await render(() => h(GridRoot, { rows: [['a', 'b']], label: 'Cells', defaultValue: 'a', disabledItems: ['b'], readonly: true }, {
    default: () => h(GridRow, null, { default: () => [h(GridCell, { value: 'a' }), h(GridCell, { value: 'b' })] }),
  }))
  const nodes = [{ id: 'root', parentID: null }, { id: 'leaf', parentID: 'root' }]
  const tree = await render(() => h(TreeViewRoot, { nodes, defaultExpandedValues: ['root'] }, { default: () => [h(TreeViewItem, { value: 'root' }, { default: () => h(TreeViewDisclosure, { for: 'root' }) }), h(TreeViewGroup, { for: 'root' }, { default: () => h(TreeViewItem, { value: 'leaf' }) })] }))
  const collapsedTree = await render(() => h(TreeViewRoot, { nodes }, { default: () => [h(TreeViewItem, { value: 'root' }), h(TreeViewGroup, { for: 'root' }, { default: () => h(TreeViewItem, { value: 'leaf' }) })] }))
  assert.match(grid, /^<div role="grid" aria-rowcount="1" aria-colcount="2" aria-label="Cells" aria-readonly="true" dir="ltr" tabindex="0"[^>]*><div role="row"/)
  assert.match(grid, /role="gridcell" aria-rowindex="1" aria-colindex="1" aria-selected="true" tabindex="-1"[^>]*data-sectile-grid-cell="a"/)
  assert.match(grid, /role="gridcell" aria-rowindex="1" aria-colindex="2" aria-selected="false" aria-disabled="true" tabindex="-1"[^>]*data-sectile-grid-cell="b"/)
  const highlighted = await render(() => h(GridRoot, { rows: [['a', 'b']], label: 'Cells', defaultHighlightedValue: 'b' }, {
    default: () => h(GridRow, null, { default: () => [h(GridCell, { value: 'a' }), h(GridCell, { value: 'b' })] }),
  }))
  assert.equal(highlighted.match(/tabindex="0"/g)?.length, 1)
  assert.match(highlighted, /^<div role="grid"[^>]* tabindex="-1"/)
  assert.match(highlighted, /tabindex="0"[^>]*data-sectile-grid-cell="b"/)
  assert.match(tree, /data-part="disclosure"/)
  assert.match(tree, /<span[^>]+data-part="disclosure"/)
  assert.match(tree, /role="group"/)
  assert.match(tree, /data-part="group" data-state="open"/)
  assert.doesNotMatch(tree, /data-part="group"[^>]*hidden/)
  assert.match(collapsedTree, /role="group" hidden[^>]+data-state="closed"/)
})

test('Vue column Reorder SSR owns cards in populated lists and names empty drop zones', async () => {
  const html = await render(() => h(TreeReorderRoot, { layout: 'columns', nodes: [{ id: 'left', parentID: null }, { id: 'right', parentID: null }, { id: 'a', parentID: 'left' }] }, {
    default: state => state.getChildren(null).map(id => h(TreeReorderItem, { value: id }, { default: () => [id,
      h(TreeReorderDropTarget, { parentId: id, label: `${id} cards` }, { default: () => state.getChildren(id).map(value => h(TreeReorderItem, { value })) }),
    ] })),
  }))
  assert.equal((html.match(/role="list"/g) ?? []).length, 1)
  assert.equal((html.match(/role="listitem"/g) ?? []).length, 1)
  assert.match(html, /role="group" aria-label="right cards"[^>]*><\/div>/)
  assert.match(html, /data-value="a"[^>]*aria-level="2"[^>]*aria-posinset="1" aria-setsize="1"/)
})

test('Vue tree grid keeps editor mounted while navigation mode owns visibility', async () => {
  const rows = [{ id: 'root', parentID: null, cells: ['name', 'status'] }]
  const values = new Map([['name', 'Root'], ['status', 'Ready']])
  const html = await render(() => h(TreeGridRoot, { rows, getCellValue: (id) => values.get(id) ?? '', setCellValue: (id, value) => values.set(id, value) }, { default: () => h(TreeGridRow, { value: 'root' }, { default: () => [
    h(TreeGridDisclosure, { for: 'root' }), h(TreeGridCell, { value: 'name' }, { default: () => h(TreeGridEditor, { for: 'name' }) }), h(TreeGridCell, { value: 'status' }),
  ] }) }))
  assert.match(html, /data-part="row"/)
  assert.match(html, /<span[^>]+data-part="disclosure"/)
  assert.match(html, /data-part="editor"/)
  assert.match(html, /hidden/)
})

test('Vue tree grid headers expose complete columns and shifted data rows in SSR', async () => {
  const headers = ['Name', 'Status'], getCellValue = () => '', setCellValue = () => {}
  const empty = await render(() => h(TreeGridRoot, { rows: [], headers, getCellValue, setCellValue }, { default: () => h(TreeGridHeader) }))
  assert.match(empty, /aria-rowcount="1"/); assert.match(empty, /aria-colcount="2"/)
  assert.equal((empty.match(/role="columnheader"/g) ?? []).length, 2)
  assert.match(empty, /aria-colindex="1"[^>]*>Name/); assert.match(empty, /aria-colindex="2"[^>]*>Status/)
  const rows = [
    { id: 'root', parentID: null, cells: ['name', 'status'] },
    { id: 'closed', parentID: 'root', cells: ['closed-name', 'closed-status'] },
    { id: 'last', parentID: null, cells: ['last-name', 'last-status'] },
  ]
  const html = await render(() => h(TreeGridRoot, { rows, headers }, { default: ({ rows: shown }) => [
    h(TreeGridHeader), shown.map(({ id }) => h(TreeGridRow, { value: id }, {
      default: () => h(TreeGridCell, { value: rows.find((row) => row.id === id).cells[0] }),
    })),
  ] }))
  // The header row counts, and a row in a closed branch does not.
  assert.match(html, /aria-rowcount="3"/)
  assert.deepEqual([...html.matchAll(/role="row" aria-rowindex="(\d)" aria-level="(\d)"/g)].map(([, index, level]) => [index, level]), [['2', '1'], ['3', '1']])
  assert.match(html, /aria-rowindex="3"[^>]*data-sectile-tree-grid-row="last"/)
  assert.match(html, /role="gridcell" aria-colindex="1" aria-selected="false"/)
  await assert.rejects(render(() => h(TreeGridRoot, { rows, headers: ['Name'], getCellValue, setCellValue })), /label every data column/)
})

test('Vue tree grid projects empty and ragged column counts and retained rowgroups in SSR', async () => {
  for (const [rows, count] of [[[], 0], [[{ id: 'root', parentID: null, cells: ['a', 'b', null] }, { id: 'child', parentID: 'root', cells: ['c'] }], 3]]) {
    const html = await render(() => h(TreeGridRoot, { rows, getCellValue: () => '', setCellValue: () => {} }, {
      default: () => h(TreeGridGroup, { for: 'root', forcePresent: true }),
    }))
    assert.match(html, new RegExp(`aria-colcount="${count}"`)); assert.match(html, new RegExp(`data-column-count="${count}"`))
    assert.match(html, /role="treegrid"/); assert.match(html, /role="rowgroup"[^>]*inert[^>]*aria-hidden="true"/)
    assert.doesNotMatch(html, /style=/)
  }
})
