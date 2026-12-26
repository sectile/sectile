import assert from 'node:assert/strict'
import test from 'node:test'
import { createDataTable } from '../../.verification-dist/profiles/data-table.js'
import { canMoveTabularColumn, createTabularModel, tryCreateTabularModel, clampTabularColumnSize, getTabularPinOffsets, moveTabularColumn, resolveTabularColumnExtents, resolveTabularPinnedExtents } from '../../.verification-dist/model/model.js'
import { createTabularColumnState, pinTabularColumn, setTabularColumnVisibility } from '../../.verification-dist/model/columns.js'

const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} is not ${expected}`)

// The reference is the flex algorithm of CSS Flexbox 9.7: freeze the growers that violate a maximum and repeat.
function referenceExtents(columns, overrides, available) {
  const result = columns.map((column) => {
    const override = overrides[column.id]
    const grow = override === undefined ? column.grow ?? 0 : 0
    const fixed = override ?? column.size
    if (fixed === undefined && grow === 0) return { size: null, grow: 0, frozen: true }
    return { size: clampTabularColumnSize(column, fixed ?? 0), grow, frozen: grow === 0, max: column.maxSize ?? Infinity }
  })
  for (;;) {
    const total = result.reduce((sum, entry) => sum + (entry.size ?? 0), 0)
    const free = available - total
    const open = result.filter((entry) => !entry.frozen)
    const weight = open.reduce((sum, entry) => sum + entry.grow, 0)
    if (free <= 0 || weight === 0) break
    let violated = false
    for (const entry of open) {
      if (entry.size + (free * entry.grow) / weight > entry.max) { entry.size = entry.max; entry.frozen = true; violated = true; break }
    }
    if (violated) continue
    for (const entry of open) entry.size += (free * entry.grow) / weight
    break
  }
  return result.map((entry) => entry.size)
}

test('TAB-COL-06: an override beats size, a column without size or grow keeps its content, and bounds clamp', () => {
  const columns = [
    { id: 'a', size: 100 },
    { id: 'b', size: 200, minSize: 150, maxSize: 250 },
    { id: 'c' },
    { id: 'd', size: 10 },
  ]
  const resolved = resolveTabularColumnExtents(columns, { a: 80, b: 400 }, 0)
  assert.deepEqual(resolved.extents, [80, 250, null, 24])
  assert.equal(resolved.total, 354)
  assert.equal(Object.isFrozen(resolved) && Object.isFrozen(resolved.extents), true)
  assert.equal(clampTabularColumnSize(undefined, 5), 24)
  assert.equal(clampTabularColumnSize({ minSize: 40, maxSize: 90 }, 500), 90)
})

test('TAB-COL-07: free space goes to growers by weight and a grower stops at its maximum', () => {
  const columns = [{ id: 'fixed', size: 100 }, { id: 'one', grow: 1 }, { id: 'two', grow: 2, size: 50 }, { id: 'capped', grow: 1, maxSize: 60 }]
  const resolved = resolveTabularColumnExtents(columns, {}, 500)
  // 500 - (100 + 24 + 50 + 24) = 302 free; capped freezes at 60, so 'one' and 'two' share 266 as 1:2.
  assert.equal(resolved.extents[0], 100)
  near(resolved.extents[1], 24 + 266 / 3)
  near(resolved.extents[2], 50 + (266 * 2) / 3)
  assert.equal(resolved.extents[3], 60)
  near(resolved.total, 500)
  const shrunk = resolveTabularColumnExtents(columns, {}, 100)
  assert.deepEqual(shrunk.extents, [100, 24, 50, 24], 'columns never shrink below their base to fit')
  assert.deepEqual(resolveTabularColumnExtents(columns, { one: 300 }, 600).extents[1], 300, 'an override fixes a flexible column')
})

test('TAB-COL-08: the single-pass freeze equals the iterated flex algorithm on generated column sets', () => {
  let seed = 7
  const random = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296
  for (let round = 0; round < 300; round += 1) {
    const columns = Array.from({ length: 1 + Math.floor(random() * 12) }, (_, index) => {
      const column = { id: `c${index}` }
      if (random() < 0.7) column.size = 24 + Math.floor(random() * 200)
      if (random() < 0.6) column.grow = Math.floor(random() * 4)
      if (random() < 0.4) column.maxSize = 24 + Math.floor(random() * 400)
      if (column.size !== undefined && column.maxSize !== undefined && column.size > column.maxSize) column.maxSize = column.size
      return column
    })
    const overrides = random() < 0.3 ? { c0: 30 + Math.floor(random() * 90) } : {}
    const available = Math.floor(random() * 2000)
    const actual = resolveTabularColumnExtents(columns, overrides, available).extents
    const expected = referenceExtents(columns, overrides, available)
    for (let index = 0; index < columns.length; index += 1) {
      if (expected[index] === null) assert.equal(actual[index], null)
      else near(actual[index], expected[index])
    }
  }
})

test('TAB-COL-09: resolving is linear in the column count and sorts only the growers that have a maximum', () => {
  const count = 20_000
  const columns = Array.from({ length: count }, (_, index) => ({ id: `c${index}`, size: 100, grow: index % 2, ...(index % 100 === 0 ? { maxSize: 400 } : {}) }))
  let reads = 0
  const counted = columns.map((column) => new Proxy(column, { get(target, key) { reads += 1; return target[key] } }))
  const resolved = resolveTabularColumnExtents(counted, {}, count * 120)
  assert.equal(resolved.extents.length, count)
  assert.ok(reads <= count * 12, `${reads} property reads for ${count} columns`)
  near(resolved.total, count * 120)
})

test('TAB-COL-10: pin offsets accumulate from the region edge in one pass over the pinned columns', () => {
  const start = getTabularPinOffsets([40, null, 60], 'start')
  assert.deepEqual(start.offsets, [0, 40, 160])
  assert.deepEqual(start.sizes, [40, 120, 60])
  assert.equal(start.total, 220)
  const end = getTabularPinOffsets([40, null, 60], 'end')
  assert.deepEqual(end.offsets, [180, 60, 0])
  assert.deepEqual(getTabularPinOffsets([], 'start'), { offsets: [], sizes: [], total: 0 })
})

test('a pinned grower without a size or override takes the pinned fallback instead of its minimum', () => {
  const columns = [{ id: 'a', grow: 1 }, { id: 'b', grow: 2, size: 80 }, { id: 'c', grow: 1, maxSize: 100 }, { id: 'd' }]
  // The general resolver bases a grower on its minimum, which is what collapsed a pinned grower to 24px.
  assert.equal(resolveTabularColumnExtents(columns, {}, 0).extents[0], 24)
  const pinned = resolveTabularPinnedExtents(columns, { c: 60 })
  assert.deepEqual(pinned.extents, [120, 80, 60, 120])
  assert.equal(pinned.total, 380)
  assert.deepEqual(getTabularPinOffsets(pinned.extents, 'start').sizes, [120, 80, 60, 120])
  assert.deepEqual(resolveTabularPinnedExtents([{ id: 'e', size: 10, minSize: 50 }], {}).extents, [50])
})

test('a pinned column without a size holds the pinned fallback inside its own bounds', () => {
  const columns = [{ id: 'a', minSize: 180, grow: 1 }, { id: 'b', maxSize: 80 }, { id: 'c', minSize: 200, maxSize: 150 }, { id: 'd', minSize: 24 }]
  const pinned = resolveTabularPinnedExtents(columns, {})
  // The fallback is clamp(120, minSize, maxSize); where min exceeds max the max wins, as for any other size.
  assert.deepEqual(pinned.extents, [180, 80, 150, 120])
  assert.equal(pinned.total, 530)
  assert.deepEqual(getTabularPinOffsets(pinned.extents, 'start').sizes, [180, 80, 150, 120])
  assert.deepEqual(getTabularPinOffsets(pinned.extents, 'end').offsets, [350, 270, 120, 0])
})

test('TAB-COL-11: a column moves next to a neighbour of its own pin region and otherwise fails', () => {
  const base = createTabularColumnState([{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }, { id: 'e' }])
  const state = pinTabularColumn(pinTabularColumn(base, 'a', 'start'), 'e', 'end')
  const move = (columnID, target) => moveTabularColumn(state, columnID, target)
  assert.deepEqual(move('b', { after: 'd' }).value.order, ['a', 'c', 'd', 'b', 'e'])
  assert.deepEqual(move('d', { before: 'b' }).value.order, ['a', 'd', 'b', 'c', 'e'])
  assert.deepEqual(move('b', 'end').value.order, ['a', 'c', 'd', 'b', 'e'])
  assert.deepEqual(move('d', 'start').value.order, ['a', 'd', 'b', 'c', 'e'])
  assert.equal(move('b', 'start').value, state, 'a column that is already there keeps the state identity')
  for (const [columnID, target] of [['b', { before: 'a' }], ['b', { after: 'e' }], ['b', { before: 'b' }], ['b', { before: 'missing' }], ['missing', 'end']]) {
    const rejected = move(columnID, target)
    assert.equal(rejected.ok, false)
    assert.equal(rejected.error.code, 'invalid-column-move')
  }
  const hidden = setTabularColumnVisibility(state, 'c', false)
  assert.deepEqual(moveTabularColumn(hidden, 'b', { after: 'c' }).value.order, ['a', 'c', 'b', 'd', 'e'], 'a hidden neighbour is still a place')
})

test('TAB-COL-12: column definitions validate their sizing fields', () => {
  assert.equal(tryCreateTabularModel({ columns: [{ id: 'a', size: 120, minSize: 40, maxSize: 300, grow: 2, autoSize: true }] }).ok, true)
  for (const column of [{ size: 0 }, { size: Infinity }, { minSize: -1 }, { maxSize: 'wide' }, { grow: -1 }, { autoSize: 1 }, { minSize: 90, maxSize: 80 }]) {
    const result = tryCreateTabularModel({ columns: [{ id: 'a', ...column }] })
    assert.equal(result.ok, false, JSON.stringify(column))
    assert.equal(result.error.code, 'invalid-column-definition')
  }
})

const headers = [
  { kind: 'group', id: 'team', children: [{ kind: 'column', id: 'a-h', columnID: 'a' }, { kind: 'column', id: 'b-h', columnID: 'b' }, { kind: 'column', id: 'c-h', columnID: 'c' }] },
  { kind: 'column', id: 'd-h', columnID: 'd' },
]
const grouped = () => createDataTable({ columns: [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }], headers })

test('TAB-COL-13: move-column steps among visible siblings, announces the new position and keeps a group together', () => {
  const table = grouped()
  const moved = table.dispatch({ type: 'move-column', columnID: 'b', target: 'next' })
  assert.equal(moved.ok, true)
  assert.deepEqual(table.getSnapshot().state.columnState.order, ['a', 'c', 'b', 'd'])
  assert.deepEqual(moved.value.commands, [{ type: 'announce-column-move', columnID: 'b', index: 3, count: 4 }])
  assert.equal(table.dispatch({ type: 'move-column', columnID: 'b', target: 'next' }).ok, false, 'the last of a group cannot step out of it')
  assert.equal(table.dispatch({ type: 'move-column', columnID: 'd', target: 'previous' }).ok, false, 'a top-level column cannot step into a group')
  const home = table.dispatch({ type: 'move-column', columnID: 'b', target: 'start' })
  assert.equal(home.ok, true)
  assert.deepEqual(table.getSnapshot().state.columnState.order, ['b', 'a', 'c', 'd'])
  const unchanged = table.dispatch({ type: 'move-column', columnID: 'b', target: 'start' })
  assert.equal(unchanged.ok, true)
  assert.deepEqual(unchanged.value.commands, [], 'a move that changes nothing announces nothing')
  const outside = table.dispatch({ type: 'move-column', columnID: 'b', target: { after: 'd' } })
  assert.equal(outside.ok, false, 'a drop that would split the group is refused')
  assert.deepEqual(table.getSnapshot().state.columnState.order, ['b', 'a', 'c', 'd'])
})

test('canMoveTabularColumn judges every move target the way move-column does, before the first view too', () => {
  const targets = ['previous', 'next', 'start', 'end', ...['a', 'b', 'c', 'd'].flatMap((id) => [{ before: id }, { after: id }])]
  // The second layout pins the top-level column d to the end, so a drop beside it crosses a pin region.
  const layouts = [[{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }], [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd', initialPin: 'end' }]]
  let accepted = 0
  let refused = 0
  for (const columns of layouts) {
    const fresh = () => createDataTable({ columns, headers })
    for (const columnID of ['a', 'b', 'c', 'd']) {
      for (const target of targets) {
        const table = fresh()
        assert.equal(table.getSnapshot().state.acceptedViewState.kind, 'none', 'no view has arrived')
        const expected = table.dispatch({ type: 'move-column', columnID, target }).ok
        assert.equal(canMoveTabularColumn(fresh().getSnapshot().state.columnState, { columnID, target }), expected, `${columnID} ${JSON.stringify(target)}`)
        if (expected) accepted += 1
        else refused += 1
      }
    }
  }
  assert.ok(accepted > 0 && refused > 0)
  const fresh = () => createDataTable({ columns: layouts[0], headers })
  // The declared header groups bind the judgement before any view: d may not enter the group between a and b.
  assert.equal(canMoveTabularColumn(fresh().getSnapshot().state.columnState, { columnID: 'd', target: { before: 'b' } }), false)
  // A state Tabular did not produce has no header groups to hold.
  assert.equal(canMoveTabularColumn({ order: ['a', 'b', 'c', 'd'], hidden: [], pinnedStart: [], pinnedEnd: [] }, { columnID: 'd', target: { before: 'b' } }), true)
})

test('a leading column stays before every other one, whatever moves, is pinned or comes', () => {
  const columns = [{ id: 'a' }, { id: 'b', initialPin: 'start' }, { id: 'select', leading: true, initialPin: 'end' }, { id: 'c' }]
  const table = createDataTable({ columns })
  const shown = () => { const { start, center, end } = table.getProjection().columns; return [start, center, end].map((ids) => ids.join(' ')).join('|') }
  const run = (event) => table.dispatch(event).ok
  assert.equal(shown(), 'select b|a c|')
  assert.equal(run({ type: 'pin-column', columnID: 'b', region: 'center' }), true)
  assert.equal(shown(), '|select a b c|', 'nothing else is pinned')
  assert.equal(run({ type: 'move-column', columnID: 'c', target: 'start' }), true)
  assert.equal(shown(), '|select c a b|')
  for (const target of ['previous', 'start', { before: 'select' }, { after: 'select' }]) {
    run({ type: 'move-column', columnID: 'c', target })
    assert.equal(shown(), '|select c a b|', JSON.stringify(target))
  }
  assert.equal(canMoveTabularColumn(table.getSnapshot().state.columnState, { columnID: 'c', target: 'previous' }), false)
  for (const target of ['next', 'end', { after: 'b' }]) assert.equal(run({ type: 'move-column', columnID: 'select', target }), false)
  for (const region of ['start', 'end']) {
    run({ type: 'pin-column', columnID: 'select', region })
    assert.equal(shown(), '|select c a b|')
  }
  assert.equal(run({ type: 'pin-column', columnID: 'a', region: 'start' }), true)
  assert.equal(shown(), 'select a|c b|')
  assert.equal(run({ type: 'set-column-visibility', columnID: 'a', visible: false }), true)
  assert.equal(shown(), '|select c b|', 'a pinned column that does not show keeps no place beside it')
  assert.equal(run({ type: 'set-column-state', columnState: { order: ['a', 'b', 'c', 'select'], hidden: [], pinnedStart: ['a'], pinnedEnd: ['select'] } }), true)
  assert.equal(shown(), 'select a|b c|', 'a stored order from before the column led')
})

test('one column can lead, and it belongs to no header group', () => {
  const refused = [
    { columns: [{ id: 'a', leading: 'yes' }] },
    { columns: [{ id: 'a', leading: true }, { id: 'b', leading: true }] },
    { columns: [{ id: 'a', leading: true }], headers: [{ kind: 'group', id: 'g', children: [{ kind: 'column', id: 'h', columnID: 'a' }] }] },
  ].map((options) => tryCreateTabularModel(options))
  assert.deepEqual(refused.map((result) => [result.ok, result.error?.code]), [
    [false, 'invalid-column-definition'], [false, 'invalid-column-definition'], [false, 'invalid-header-node'],
  ])
  assert.equal(tryCreateTabularModel({ columns: [{ id: 'a', leading: true }, { id: 'b' }], headers: [
    { kind: 'column', id: 'a-h', columnID: 'a' }, { kind: 'group', id: 'g', children: [{ kind: 'column', id: 'b-h', columnID: 'b' }] },
  ] }).ok, true)
})

test('column event rejections are transition rejections and a header-breaking move names the move code', () => {
  const table = grouped()
  const split = table.dispatch({ type: 'move-column', columnID: 'd', target: { before: 'b' } })
  assert.equal(split.ok, false)
  assert.equal(split.error.class, 'transition-rejection')
  assert.equal(split.error.code, 'invalid-column-move')
  const leave = table.dispatch({ type: 'move-column', columnID: 'b', target: { after: 'd' } })
  assert.deepEqual([leave.error.class, leave.error.code], ['transition-rejection', 'invalid-column-move'])
  // Pinning a group member is a header-validation failure, which the ADR names `invalid-header-node`.
  const pin = table.dispatch({ type: 'pin-column', columnID: 'a', region: 'start' })
  assert.deepEqual([pin.error.class, pin.error.code], ['transition-rejection', 'invalid-header-node'])
  const state = table.dispatch({ type: 'set-column-state', columnState: { order: ['a'], hidden: [], pinnedStart: [], pinnedEnd: [] } })
  assert.deepEqual([state.error.class, state.error.code], ['transition-rejection', 'invalid-controlled-shape'])
  const access = table.dispatch({ type: 'set-access', accessState: null })
  assert.deepEqual([access.error.class, access.error.code], ['transition-rejection', 'invalid-controlled-shape'])
  const detail = table.dispatch({ type: 'set-detail-expansion', detailExpansion: 'r1' })
  assert.deepEqual([detail.error.class, detail.error.code], ['transition-rejection', 'invalid-controlled-shape'])
})

test('TAB-COL-14: a header group cannot straddle pin regions and must be pinned whole', () => {
  const table = grouped()
  const straddle = table.dispatch({ type: 'pin-column', columnID: 'a', region: 'start' })
  assert.equal(straddle.ok, false)
  assert.equal(straddle.error.code, 'invalid-header-node')
  for (const columnID of ['a', 'b']) assert.equal(table.dispatch({ type: 'pin-column', columnID, region: 'start' }).ok, false)
  const everything = createTabularColumnState([{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }])
  const whole = ['a', 'b', 'c'].reduce((state, id) => pinTabularColumn(state, id, 'start'), everything)
  assert.equal(table.dispatch({ type: 'set-column-state', columnState: whole }).ok, true)
  assert.deepEqual(table.getProjection().columns, { start: ['a', 'b', 'c'], center: ['d'], end: [] })
  const hidden = table.dispatch({ type: 'set-column-visibility', columnID: 'a', visible: false })
  assert.equal(hidden.ok, true)
  assert.deepEqual(table.getProjection().columns.start, ['b', 'c'])
  assert.equal(table.dispatch({ type: 'pin-column', columnID: 'd', region: 'end' }).ok, true)
  assert.deepEqual(table.getProjection().columns.end, ['d'])
  const before = table.getSnapshot()
  for (const event of [
    { type: 'pin-column', columnID: 'd', region: 'left' },
    { type: 'pin-column', columnID: 'missing', region: 'start' },
    { type: 'set-column-visibility', columnID: 'missing', visible: false },
    { type: 'set-column-visibility', columnID: 'd', visible: 'no' },
  ]) assert.equal(table.dispatch(event).error?.code, 'invalid-data-table-event', JSON.stringify(event))
  assert.equal(table.getSnapshot(), before)
  assert.equal(createTabularModel({ columns: [{ id: 'x' }] }).columns.length, 1)
})
