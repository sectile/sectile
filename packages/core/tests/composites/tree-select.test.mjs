import assert from 'node:assert/strict'
import test from 'node:test'
import { createTree } from '../../.verification-dist/structures/tree.js'
import { createTreeViewState, applyTreeViewEvent } from '../../.verification-dist/tree-view.js'
import { createTreeSelectResults, tryCreateTreeSelectResults, createTreeSelectState, tryCreateTreeSelectState, applyTreeSelectEvent } from '../../.verification-dist/tree-select.js'
import { ownsTreeSelectResults } from '../../.verification-dist/internal/composites/tree-select.composite.js'
import { reconcileTreeSelectState, synchronizeTreeSelectState, treeSelectIntent } from '../../.verification-dist/tree-select.js'

const nodes = [{ id: 'root', parentID: null }, { id: 'branch', parentID: 'root' }, { id: 'a', parentID: 'branch' },
  { id: 'b', parentID: 'branch' }, { id: 'c', parentID: 'root' }, { id: 'other', parentID: null }]
function step(tree, state, event, policies) {
  const result = applyTreeSelectEvent(tree, state, event, policies)
  assert.equal(result.ok, true, result.error?.message); return result.value
}
function seen({ view }) { return { open: [...view.expansion.ids], current: view.cursor.current } }
test('controlled TreeSelect parts compose canonical snapshots and give a hidden cursor another row', () => {
  const tree = createTree(nodes), before = createTreeSelectState(tree, { open: true, selectionMode: 'multiple', selected: ['a'], expanded: ['root', 'branch'], current: 'a' })
  let proposed = step(tree, before, { type: 'select', id: 'b' }).state
  proposed = step(tree, proposed, { type: 'set-expanded', id: 'branch', open: false }).state
  proposed = step(tree, proposed, 'close').state
  for (let mask = 0; mask < 32; mask++) {
    const flags = Object.fromEntries(['selection', 'open', 'query', 'expansion', 'cursor'].map((key, index) => [key, !!(mask & 1 << index)]))
    const result = reconcileTreeSelectState(tree, before, proposed, flags)
    assert.equal(result.ok, true, result.error?.message)
    assert.equal(result.value.selection, (flags.selection ? before : proposed).selection)
    assert.equal(result.value.open, (flags.open ? before : proposed).open)
    assert.equal(result.value.expansion, (flags.expansion ? before : proposed).expansion)
    // A popup that the owner keeps open keeps the cursor that the request to close gave up, or the row above it.
    const cursor = flags.expansion ? flags.cursor || flags.open ? 'a' : null : flags.open ? 'branch' : null
    assert.deepEqual(seen(result.value), { open: flags.expansion ? ['root', 'branch'] : ['root'], current: cursor })
  }
  assert.equal(reconcileTreeSelectState(tree, before, proposed).value, proposed)
  assert.equal(reconcileTreeSelectState(tree, before, proposed, { selection: true, open: true, query: true, expansion: true, cursor: true }).value, before)
  assert.equal(reconcileTreeSelectState(tree, before, proposed, { open: 'yes' }).error.code, 'invalid-boundary')
})
test('a row that the owner hides has the nearest shown row stand in for it', () => {
  const tree = createTree(nodes), initial = createTreeSelectState(tree, { expanded: ['root', 'branch'], current: 'a', open: true, selected: ['a'] })
  const sync = (input, policies) => synchronizeTreeSelectState(tree, initial, input, policies)
  const near = sync({ expanded: ['root'] }).value
  assert.deepEqual(seen(near.state), { open: ['root'], current: 'branch' }); assert.deepEqual(near.commands, [{ type: 'focus', id: 'branch' }]); assert.equal(near.state.selection, initial.selection)
  assert.equal(sync({ expanded: [] }).value.state.view.cursor.current, 'root')
  assert.equal(sync({ expanded: [], current: 'a' }).value.state.view.cursor.current, 'root', 'a given row that is hidden too')
  assert.equal(sync({ expanded: ['root'] }, { eligible: id => id !== 'branch' && id !== 'root' }).value.state.view.cursor.current, 'c')
  assert.equal(sync({}, { eligible: id => id !== 'a' }).value.state.view.cursor.current, 'branch', 'a row that was disabled')
  assert.equal(sync({ current: 'missing' }).value.state.view.cursor.current, 'a', 'a given row that is gone, for the chosen one')
  assert.equal(tryCreateTreeSelectState(tree, { current: 'missing' }).error.code, 'tree-view-cursor-outside-tree')
})
test('the parts of one owner update count together and not one after the other', () => {
  const tree = createTree(nodes), open = createTreeSelectState(tree, { open: true, expanded: ['root', 'branch'], current: 'b', query: 'x', results: createTreeSelectResults(tree, ['b']) })
  // The search ends and its row stays, because the branches of the same update still show it.
  const cleared = synchronizeTreeSelectState(tree, open, { query: '', expanded: ['root', 'branch'], selected: ['c'] }).value
  assert.deepEqual(seen(cleared.state), { open: ['root', 'branch'], current: 'b' }); assert.deepEqual(cleared.commands, [{ type: 'focus', id: 'b' }])
  // A popup that opens with a new value starts at the new value.
  const closed = createTreeSelectState(tree, { selected: ['a'] })
  assert.deepEqual(seen(synchronizeTreeSelectState(tree, closed, { open: true, selected: ['c'] }).value.state), { open: ['root'], current: 'c' })
  const asked = synchronizeTreeSelectState(tree, open, { query: 'y', open: false }).value
  assert.deepEqual(asked.commands, [{ type: 'search', request: asked.state.request }, { type: 'close-popup' }]); assert.equal(asked.state.view.cursor.current, null)
})
test('an answer that is shown already changes nothing, and another answer to the same request does', () => {
  const tree = createTree(nodes), first = createTreeSelectState(tree, { open: true, query: 'a', results: createTreeSelectResults(tree, ['a']), current: 'a' })
  const folded = step(tree, first, { type: 'set-expanded', id: 'root', open: false }).state
  assert.deepEqual(seen(folded), { open: ['branch'], current: 'root' })
  const answer = matches => ({ request: first.request, results: matches })
  assert.equal(synchronizeTreeSelectState(tree, folded, { results: answer(['a']) }).value.state, folded)
  assert.equal(step(tree, folded, { type: 'results', ...answer(['a']) }).state, folded)
  const other = synchronizeTreeSelectState(tree, folded, { results: answer(['b', 'c']) }).value
  assert.deepEqual(seen(other.state), { open: ['root', 'branch'], current: 'b' })
})
test('a search starts at its first match, or keeps the current row while that matches', () => {
  const tree = createTree(nodes), state = createTreeSelectState(tree, { open: true, expanded: ['root'], current: 'c' })
  const search = (from, matches, policies) => { const asked = step(tree, from, { type: 'query', query: 'x' }).state; return step(tree, asked, { type: 'results', request: asked.request, results: matches }, policies) }
  assert.equal(search(state, ['a', 'c']).state.view.cursor.current, 'c')
  assert.deepEqual(search(state, ['a', 'b']).commands, [{ type: 'focus', id: 'a' }])
  assert.equal(search(state, ['a', 'b'], { eligible: id => id !== 'a' }).state.view.cursor.current, 'b')
  assert.equal(search(state, ['a'], { eligible: id => id !== 'a' }).state.view.cursor.current, 'root', 'the first row when no match can be used')
  assert.equal(search(state, []).state.view.cursor.current, null)
})
test('a matched branch keeps its rows, starts closed and opens by its own keys and by a press', () => {
  const tree = createTree(nodes), state = createTreeSelectState(tree, { open: true, query: 'branch', results: createTreeSelectResults(tree, ['branch']), current: 'branch' })
  assert.deepEqual([...state.results.tree.preorder().ids], ['root', 'branch', 'a', 'b']); assert.deepEqual(state.results.matches, ['branch']); assert.deepEqual(state.view.expansion.ids, ['root'])
  for (const event of ['right', 'select', { type: 'select', id: 'branch' }, { type: 'set-expanded', id: 'branch', open: true }]) {
    const opened = step(tree, state, event).state
    assert.deepEqual(seen(opened), { open: ['root', 'branch'], current: 'branch' }); assert.deepEqual(opened.expansion.ids, ['branch']); assert.equal(opened.open, true); assert.equal(opened.selection, state.selection)
  }
  const opened = step(tree, state, 'select').state
  assert.deepEqual(step(tree, step(tree, opened, 'right').state, 'select').state.selection.selected, ['a'])
  assert.deepEqual(seen(step(tree, opened, 'select').state), { open: ['root'], current: 'branch' }, 'the same key closes it again')
  const both = createTreeSelectState(tree, { query: 'x', results: createTreeSelectResults(tree, ['branch', 'b']) })
  assert.deepEqual(both.view.expansion.ids, ['root', 'branch'], 'a match below a matched branch is in sight')
})
test('an opening popup reveals its value without opening the branch for good', () => {
  const tree = createTree(nodes), closed = createTreeSelectState(tree, { selected: ['b'] })
  for (const event of ['open', 'toggle', 'next', 'previous', 'left', 'right']) {
    const opened = step(tree, closed, event)
    assert.deepEqual(seen(opened.state), { open: ['root', 'branch'], current: 'b' }); assert.deepEqual(opened.state.expansion.ids, []); assert.deepEqual(opened.commands, [{ type: 'focus', id: 'b' }])
  }
  assert.deepEqual(seen(synchronizeTreeSelectState(tree, closed, { open: true }).value.state), { open: ['root', 'branch'], current: 'b' })
  const opened = step(tree, closed, 'open').state
  assert.deepEqual(seen(step(tree, opened, 'close').state), { open: [], current: null })
  assert.equal(step(tree, opened, { type: 'set-expanded', id: 'branch', open: false }).state.expansion, opened.expansion, 'closing what the popup opened leaves the branches of the person as they are')
  assert.deepEqual(step(tree, opened, { type: 'set-expanded', id: 'branch', open: false }).state.view.expansion.ids, ['root'])
  assert.equal(step(tree, closed, 'open', { eligible: id => id !== 'b' }).state.view.cursor.current, 'root', 'a value that cannot be used is no place to start')
  const listed = createTreeSelectState(tree, { open: true, selected: ['b'], expanded: ['root'] })
  assert.equal(step(tree, listed, 'next').state.view.cursor.current, 'b', 'the first arrow key in an open popup without a row')
})
test('an owner of the open branches does not hold what a search or an opening shows', () => {
  const tree = createTree(nodes), controlled = { expansion: true }
  const accept = (before, event) => { const result = reconcileTreeSelectState(tree, before, step(tree, before, event).state, controlled); assert.equal(result.ok, true); return result.value }
  const found = createTreeSelectState(tree, { open: true, query: 'x', results: createTreeSelectResults(tree, ['a', 'c']), expanded: ['root', 'branch'], current: 'root' })
  const folded = accept(found, { type: 'set-expanded', id: 'branch', open: false })
  assert.deepEqual(seen(folded), { open: ['root'], current: 'root' }); assert.equal(folded.expansion, found.expansion)
  // The owner takes the change over later. The other branches of the search stay open.
  const taken = synchronizeTreeSelectState(tree, folded, { expanded: ['root'] }).value.state
  assert.deepEqual(seen(taken), { open: ['root'], current: 'root' }); assert.deepEqual(taken.expansion.ids, ['root'])
  const plain = createTreeSelectState(tree, { open: true, expanded: ['root'], current: 'root' })
  assert.equal(accept(plain, 'left'), plain, 'without a search the owner decides about every branch')
  const closed = createTreeSelectState(tree, { selected: ['a'] }), revealed = accept(closed, 'open')
  assert.deepEqual(seen(revealed), { open: ['root', 'branch'], current: 'a' }); assert.equal(revealed.expansion, closed.expansion)
  assert.deepEqual(seen(accept(revealed, 'close')), { open: [], current: null })
})
test('a new tree keeps the search, the branches, the row and what is chosen', () => {
  const tree = createTree(nodes), equal = createTree(nodes), smaller = createTree(nodes.filter(node => node.id !== 'a'))
  const found = step(tree, createTreeSelectState(tree, { open: true, selectionMode: 'multiple', selected: ['a', 'c'], expanded: ['root', 'branch'] }), { type: 'query', query: 'x' }).state
  const waiting = synchronizeTreeSelectState(equal, found, {}).value
  assert.equal(waiting.state.request, found.request); assert.equal(waiting.state.pending, true); assert.deepEqual(waiting.commands, [], 'the running search is not asked again')
  const answered = step(tree, found, { type: 'results', request: found.request, results: ['a', 'b', 'other'] }).state
  const moved = synchronizeTreeSelectState(equal, answered, {}).value
  assert.deepEqual(seen(moved.state), seen(answered)); assert.deepEqual(moved.state.results.matches, ['a', 'b', 'other']); assert.deepEqual(moved.commands, [])
  assert.equal(applyTreeSelectEvent(equal, moved.state, 'next').value.state.view.cursor.current, 'b')
  const less = synchronizeTreeSelectState(smaller, answered, {}).value
  assert.deepEqual([less.state.results.matches, less.state.selection.selected, less.state.view.cursor.current], [['b', 'other'], ['c'], 'root'])
  assert.deepEqual(synchronizeTreeSelectState(smaller, answered, { selected: ['a'] }).error.code, 'selected-id-outside-domain')
  const single = synchronizeTreeSelectState(equal, answered, { selectionMode: 'single' }).value.state
  assert.deepEqual([single.selectionMode, single.selection.selected], ['single', ['a']])
  assert.equal(synchronizeTreeSelectState(equal, { ...answered }, {}).error.code, 'tree-select-state-owner-mismatch')
})
test('an owner that finds the rows itself gives them with the query, and nothing is searched', () => {
  const tree = createTree(nodes), start = createTreeSelectState(tree, { open: true, expanded: ['root'], current: 'c' })
  const sync = (state, input) => { const result = synchronizeTreeSelectState(tree, state, input); assert.equal(result.ok, true, result.error?.message); return result.value }
  const both = sync(start, { query: 'x', matches: ['b'] })
  assert.deepEqual([both.state.request.query, both.state.pending, both.state.results.matches, both.commands], ['x', false, ['b'], [{ type: 'focus', id: 'b' }]])
  const later = sync(step(tree, start, { type: 'query', query: 'x' }).state, { matches: ['b'] })
  assert.deepEqual([later.state.pending, seen(later.state), later.commands], [false, seen(both.state), both.commands], 'the same rows after the query as with it')
  assert.equal(sync(both.state, { matches: ['b'] }).state, both.state, 'the same matches change nothing')
  const waiting = step(tree, start, { type: 'query', query: 'x' }).state, old = start.request
  assert.deepEqual(sync(waiting, { matches: ['a'], results: { request: old, results: ['c'] } }).state.results.matches, ['a'], 'matches count before an answer')
  assert.equal(sync(waiting, { matches: [] }).state.view.cursor.current, null)
  const short = sync(start, { matches: ['b', 'other'] })
  assert.deepEqual([short.state.request, short.state.results.matches, short.state.pending], [start.request, ['b', 'other'], false], 'also without a query')
  assert.equal(sync(both.state, { query: '' }).state.results, null, 'an emptied query shows the whole tree when nothing else is said')
  assert.equal(synchronizeTreeSelectState(tree, start, { query: 'x', matches: ['missing'] }).error.class, 'construction')
})
test('every way to open, close or fill a popup says exactly what the host has to do', () => {
  const tree = createTree(nodes), closed = createTreeSelectState(tree, { selected: ['c'], expanded: ['root'] }), opened = step(tree, closed, 'open').state
  for (const event of ['close', 'toggle']) assert.deepEqual(step(tree, opened, event).commands, [{ type: 'close-popup' }])
  assert.equal(step(tree, closed, 'close').state, closed); assert.deepEqual(step(tree, closed, 'close').commands, [])
  const waiting = step(tree, step(tree, opened, { type: 'query', query: 'x' }).state, 'close').state
  for (const event of ['open', 'toggle', 'next', 'previous', 'left', 'right']) {
    const again = step(tree, waiting, event)
    assert.equal(again.state.open, true); assert.equal(again.state.view.cursor.current, null); assert.deepEqual(again.commands, [], 'a waiting popup opens without a row')
  }
  const filled = step(tree, waiting, { type: 'results', request: waiting.request, results: ['a'] })
  assert.equal(filled.state.open, false); assert.equal(filled.state.view.cursor.current, null); assert.deepEqual(filled.commands, [])
  assert.deepEqual(synchronizeTreeSelectState(tree, waiting, { results: { request: waiting.request, results: ['a'] } }).value.commands, [])
  for (const results of [['missing'], ['a', 'a'], createTreeSelectResults(createTree(nodes), ['a'])]) {
    assert.equal(applyTreeSelectEvent(tree, waiting, { type: 'results', request: waiting.request, results }).error.class, 'transition-rejection')
    assert.equal(synchronizeTreeSelectState(tree, waiting, { results: { request: waiting.request, results } }).error.class, 'construction')
  }
  const intents = { navigate: ['open', 'toggle', 'next', 'previous', 'first', 'last', 'left', 'right', { type: 'focus', id: 'a' }, { type: 'set-expanded', id: 'root', open: true }],
    mutate: ['select', 'clear', { type: 'select', id: 'a' }, { type: 'query', query: '' }], configure: ['close', { type: 'results', request: waiting.request, results: [] }] }
  for (const [intent, events] of Object.entries(intents)) for (const event of events) assert.equal(treeSelectIntent(event), intent)
})
test('long random visits keep every row in sight and every branch of the person apart from the search', () => {
  let seed = 7; const next = size => { seed = (seed * 48271) % 2147483647; return seed % size }, pick = values => values[next(values.length)]
  const tree = createTree(nodes), ids = nodes.map(node => node.id), subset = () => ids.filter(() => next(3) === 0)
  for (let run = 0; run < 400; run++) {
    const flags = Object.fromEntries(['selection', 'open', 'query', 'expansion', 'cursor'].map(key => [key, next(4) === 0]))
    const eligible = pick([undefined, id => id !== 'branch', id => id !== 'a' && id !== 'root'])
    let state = createTreeSelectState(tree, { selectionMode: 'multiple', selected: subset(), expanded: subset(), open: next(2) === 0 })
    for (let turn = 0; turn < 40; turn++) {
      const before = state, id = pick(ids)
      if (next(5) === 0) {
        const input = { ...(next(2) ? { selected: subset() } : {}), ...(next(2) ? { expanded: subset() } : {}), ...(next(3) ? {} : { current: pick([null, ...ids]) }), ...(next(2) ? { open: next(2) === 0 } : {}), ...(next(3) ? {} : { query: pick(['', 'x', 'y']) }) }
        // An owner that finds the rows itself does so for a query that is there.
        if ((input.query ?? state.request.query) !== '' && next(2) === 0) input.matches = subset()
        const synced = synchronizeTreeSelectState(tree, state, input, { eligible }); assert.equal(synced.ok, true, synced.error?.message); state = synced.value.state
        if (input.matches) { assert.deepEqual([state.pending, state.results.matches], [false, input.matches]); assert.ok(synced.value.commands.every(({ type }) => type !== 'search')) }
        if (input.selected) assert.deepEqual(state.selection.selected, input.selected)
        assert.deepEqual(state.expansion.ids, (input.expanded ?? before.expansion.ids).filter(value => tree.isLeaf(value) === false))
      } else {
        const event = pick(['next', 'previous', 'first', 'last', 'left', 'right', 'open', 'close', 'toggle', 'select', 'clear', { type: 'focus', id }, { type: 'select', id }, { type: 'set-expanded', id, open: next(2) === 0 }, { type: 'query', query: pick(['', 'x', 'y']) }, ...(state.request.query === '' ? [] : [{ type: 'results', request: state.request, results: subset() }])])
        const result = applyTreeSelectEvent(tree, state, event, { eligible }); if (!result.ok) continue
        const accepted = reconcileTreeSelectState(tree, state, result.value.state, flags); assert.equal(accepted.ok, true, accepted.error?.message); state = accepted.value
        const changed = ids.filter(value => state.expansion.has(value) !== before.expansion.has(value)); assert.ok(changed.length <= 1)
      }
      const domain = state.results?.tree ?? tree, { cursor, expansion } = state.view
      assert.ok(cursor.current === null || domain.visible(expansion).contains(cursor.current))
      assert.ok(state.pending === false || state.request.query !== ''); if (state.request.query === '') assert.equal(state.results, null)
      if (state.results === null && !state.open && before.open && cursor.current === null) assert.deepEqual(expansion.ids, state.expansion.ids, 'a closed popup forgets the branches that it opened by itself')
    }
  }
})
test('a typed query opens the popup while an external query keeps it closed', () => {
  const tree = createTree(nodes), closed = createTreeSelectState(tree, { selected: ['c'], expanded: ['root'] })
  const typed = step(tree, closed, { type: 'query', query: 'b' })
  assert.equal(typed.state.open, true); assert.equal(typed.state.pending, true); assert.deepEqual(typed.commands.map(command => command.type), ['search'])
  const cleared = step(tree, createTreeSelectState(tree, { selected: ['c'], expanded: ['root'], query: 'x' }), { type: 'query', query: '' })
  assert.equal(cleared.state.open, true); assert.equal(cleared.state.view.cursor.current, 'c'); assert.deepEqual(cleared.commands, [{ type: 'focus', id: 'c' }])
  const synced = synchronizeTreeSelectState(tree, closed, { query: 'b' }).value
  assert.equal(synced.state.open, false); assert.deepEqual(synced.commands.map(command => command.type), ['search'])
  assert.equal(synchronizeTreeSelectState(tree, closed, { query: 'b', open: true }).value.state.open, true)
})
test('raw search responses are admitted only after request identity checks', () => {
  const tree = createTree(nodes), initial = createTreeSelectState(tree, { query: 'delivery', selected: ['other'] })
  const response = step(tree, initial, { type: 'results', request: initial.request, results: ['b'] }).state
  assert.deepEqual(response.results.matches, ['b']); assert.equal(response.selection, initial.selection)
  const next = step(tree, initial, { type: 'query', query: 'next' }).state, stale = Array(1)
  Object.defineProperty(stale, 0, { get() { throw Error('stale raw match read') } })
  assert.equal(applyTreeSelectEvent(tree, next, { type: 'results', request: initial.request, results: stale }).error.code, 'tree-select-stale-results')
  assert.equal(applyTreeSelectEvent(tree, initial, { type: 'results', request: initial.request, results: ['missing'] }).error.code, 'tree-select-match-outside-tree')
})
test('controlled query refusal retains its protocol while same-request results remain admissible', () => {
  const tree = createTree(nodes), before = createTreeSelectState(tree, { open: true, expanded: ['root'], current: 'root' })
  const query = step(tree, before, { type: 'query', query: 'a' }).state
  assert.equal(reconcileTreeSelectState(tree, before, query, { query: true }).value, before)
  const result = step(tree, query, { type: 'results', request: query.request, results: createTreeSelectResults(tree, ['a']) }).state
  const accepted = reconcileTreeSelectState(tree, query, result, { query: true }).value
  assert.equal(accepted.request, query.request); assert.equal(accepted.pending, false); assert.equal(accepted.results, result.results)
  const foreign = createTree(nodes)
  assert.equal(reconcileTreeSelectState(foreign, before, query).error.code, 'tree-select-state-owner-mismatch')
})
test('external TreeSelect sync preserves requests, hidden values and canonical no-op owners', () => {
  const tree = createTree(nodes), initial = createTreeSelectState(tree, { open: true, query: 'a', results: createTreeSelectResults(tree, ['a']), selected: ['other'], expanded: ['root'] })
  const same = synchronizeTreeSelectState(tree, initial, { selected: ['other'], expanded: ['root'], query: 'a' })
  assert.equal(same.ok, true); assert.equal(same.value.state, initial); assert.deepEqual(same.value.commands, [])
  const changed = synchronizeTreeSelectState(tree, initial, { selected: ['b'], open: false })
  assert.equal(changed.ok, true); assert.equal(changed.value.state.request, initial.request); assert.equal(changed.value.state.results, initial.results)
  assert.deepEqual(changed.value.state.selection.selected, ['b']); assert.deepEqual(changed.value.commands, [{ type: 'close-popup' }])
  assert.deepEqual(initial.selection.selected, ['other'])
  const invalid = synchronizeTreeSelectState(tree, initial, { query: 'new query', selected: ['a', 'b'] })
  assert.equal(invalid.error.code, 'invalid-selection-cardinality'); assert.equal(initial.pending, false); assert.equal(initial.request.query, 'a')
})
test('external synchronization admits coordinated result/current changes and refuses stale payloads atomically', () => {
  const tree = createTree(nodes), initial = createTreeSelectState(tree, { open: true, query: 'delivery' })
  const resolved = synchronizeTreeSelectState(tree, initial, { results: { request: initial.request, results: createTreeSelectResults(tree, ['b']) }, current: 'b', selected: ['a'] })
  assert.equal(resolved.ok, true); assert.equal(resolved.value.state.view.cursor.current, 'b'); assert.equal(resolved.value.state.pending, false)
  assert.deepEqual(resolved.value.state.selection.selected, ['a']); assert.deepEqual(resolved.value.commands, [{ type: 'focus', id: 'b' }])
  const queried = step(tree, initial, { type: 'query', query: 'changed' }).state
  const stale = synchronizeTreeSelectState(tree, queried, { results: { request: initial.request, get results() { throw Error('stale sync payload read') } } })
  assert.equal(stale.error.code, 'tree-select-stale-results')
  const selected = ['b']; selected[Symbol.iterator] = () => { throw Error('selected iterator') }
  const updated = synchronizeTreeSelectState(tree, resolved.value.state, { selected }); assert.equal(updated.ok, true)
  const over = Array(tree.preorder().maxItems + 1); Object.defineProperty(over, 0, { get() { throw Error('over-ceiling sync read') } })
  assert.equal(synchronizeTreeSelectState(tree, resolved.value.state, { expanded: over }).error.code, 'item-ceiling-exceeded')
})
test('TreeSelect combines independent selection, popup and tree navigation through pure proposals', () => {
  const tree = createTree(nodes), initial = createTreeSelectState(tree, { selected: ['a'], expanded: ['root', 'branch'], current: 'a' })
  const opened = step(tree, initial, 'open'); assert.equal(opened.state.open, true); assert.deepEqual(opened.commands, [{ type: 'focus', id: 'a' }])
  assert.equal(step(tree, opened.state, 'open').state, opened.state)
  const moved = step(tree, opened.state, 'next'); assert.equal(moved.state.view.cursor.current, 'b'); assert.equal(moved.state.selection, initial.selection)
  const proposal = step(tree, moved.state, 'select'); assert.deepEqual(proposal.state.selection.selected, ['b']); assert.equal(proposal.state.open, false)
  assert.deepEqual(proposal.commands, [{ type: 'close-popup' }]); assert.deepEqual(initial.selection.selected, ['a']); assert.equal(initial.open, false)
  assert.equal(applyTreeSelectEvent(tree, initial, 'select').error.code, 'tree-select-popup-closed')
  const multiple = createTreeSelectState(tree, { open: true, selectionMode: 'multiple', selected: ['a'], expanded: ['root', 'branch'] })
  const next = step(tree, multiple, { type: 'select', id: 'b' }); assert.deepEqual(next.state.selection.selected, ['a', 'b']); assert.equal(next.state.open, true)
  assert.deepEqual(step(tree, next.state, { type: 'select', id: 'a' }).state.selection.selected, ['b'])
  assert.equal(step(tree, multiple, { type: 'select', id: 'b' }, { closeOnSelect: true }).state.open, false)
  assert.equal(step(tree, opened.state, { type: 'select', id: 'b' }, { closeOnSelect: false }).state.open, true)
  assert.deepEqual(step(tree, next.state, 'clear').state.selection.selected, [])
})
test('a closed TreeSelect opens on its value and moves only once it is open', () => {
  const tree = createTree(nodes), input = { selected: ['b'], expanded: ['root', 'branch'] }, closed = createTreeSelectState(tree, input)
  for (const event of ['open', 'toggle', 'next', 'previous', 'left', 'right']) {
    const opened = step(tree, closed, event)
    assert.equal(opened.state.open, true); assert.equal(opened.state.view.cursor.current, 'b'); assert.deepEqual(opened.commands, [{ type: 'focus', id: 'b' }])
    assert.equal(opened.state.expansion, closed.expansion); assert.equal(opened.state.selection, closed.selection)
  }
  assert.equal(step(tree, closed, 'first').state.view.cursor.current, 'root')
  const empty = createTreeSelectState(tree, { expanded: ['root', 'branch'] })
  assert.equal(step(tree, empty, 'next').state.view.cursor.current, 'root'); assert.equal(step(tree, empty, 'previous').state.view.cursor.current, 'other')
  // A cursor that wandered does not stay for the next opening, however the popup closed.
  const wandered = step(tree, step(tree, closed, 'open').state, 'last').state
  const answers = [step(tree, wandered, 'close').state, synchronizeTreeSelectState(tree, wandered, { open: false }).value.state]
  for (const state of answers) assert.equal(step(tree, state, 'open').state.view.cursor.current, 'b')
  // A new value from the owner moves the start, and a refused value does not.
  const given = synchronizeTreeSelectState(tree, step(tree, wandered, { type: 'select', id: 'a' }).state, { selected: ['c'] }).value.state
  assert.equal(step(tree, given, 'open').state.view.cursor.current, 'c')
  const refused = reconcileTreeSelectState(tree, wandered, step(tree, wandered, { type: 'select', id: 'a' }).state, { selection: true }).value
  assert.equal(refused.open, false); assert.equal(step(tree, refused, 'open').state.view.cursor.current, 'b')
  const kept = reconcileTreeSelectState(tree, wandered, step(tree, wandered, { type: 'select', id: 'a' }).state, { open: true }).value
  assert.equal(kept.open, true); assert.equal(kept.view.cursor.current, 'a')
})
test('clearing several choices keeps the ones that a person cannot use', () => {
  const tree = createTree(nodes), policies = { eligible: id => id !== 'b' }
  const several = createTreeSelectState(tree, { selectionMode: 'multiple', selected: ['a', 'b'] })
  assert.deepEqual(step(tree, several, 'clear', policies).state.selection.selected, ['b'])
  assert.deepEqual(step(tree, several, 'clear').state.selection.selected, [])
  assert.deepEqual(step(tree, createTreeSelectState(tree, { selected: ['b'] }), 'clear', policies).state.selection.selected, [])
})
test('search request identity refuses A-to-B-to-A responses before reading their payload', () => {
  const tree = createTree(nodes), original = createTreeSelectState(tree, { selected: ['other'], expanded: ['root'] })
  const first = step(tree, original, { type: 'query', query: 'A' })
  assert.equal(first.state.pending, true); assert.equal(first.commands[0].request, first.state.request)
  assert.equal(step(tree, first.state, { type: 'query', query: 'A' }).state, first.state)
  const second = step(tree, first.state, { type: 'query', query: 'B' }).state
  const third = step(tree, second, { type: 'query', query: 'A' }).state; assert.notEqual(third.request, first.state.request)
  assert.equal(applyTreeSelectEvent(tree, third, { type: 'results', request: first.state.request, get results() { throw Error('stale response read') } }).error.code, 'tree-select-stale-results')
  assert.equal(applyTreeSelectEvent(tree, third, { type: 'select', id: 'a' }).error.code, 'tree-select-search-pending')
  assert.equal(applyTreeSelectEvent(tree, third, 'next').error.code, 'tree-select-search-pending')
  const resolved = step(tree, third, { type: 'results', request: third.request, results: createTreeSelectResults(tree, ['a']) })
  // Typing opened the popup, so the resolved results focus their first match.
  assert.equal(resolved.state.pending, false); assert.equal(resolved.state.selection, original.selection); assert.deepEqual(resolved.commands, [{ type: 'focus', id: 'a' }])
  assert.equal(resolved.state.view.expansion.has('branch'), true); assert.equal(resolved.state.expansion.has('branch'), false)
  const restored = step(tree, resolved.state, { type: 'query', query: '' }).state
  assert.equal(restored.results, null); assert.equal(restored.expansion, original.expansion)
  assert.deepEqual(seen(restored), { open: ['root', 'branch'], current: 'a' }, 'the row that the search found stays in sight')
})
test('search context expansion is temporary while explicit branch changes persist on the source tree', () => {
  const tree = createTree(nodes); let state = createTreeSelectState(tree, { open: true, query: 'a', results: createTreeSelectResults(tree, ['a']) })
  assert.equal(state.view.expansion.has('root'), true); assert.equal(state.expansion.has('root'), false)
  state = step(tree, state, { type: 'set-expanded', id: 'root', open: false }).state
  assert.equal(state.view.expansion.has('root'), false); assert.equal(state.expansion.has('root'), false)
  state = step(tree, state, { type: 'set-expanded', id: 'root', open: true }).state
  assert.equal(state.expansion.has('root'), true)
  state = step(tree, state, { type: 'query', query: '' }).state; assert.equal(state.view.expansion.has('root'), true); assert.equal(state.view.expansion.has('branch'), false)
})
test('branch selection uses original topology and disabled eligibility independently from expansion', () => {
  const tree = createTree(nodes), state = createTreeSelectState(tree, { open: true, query: 'branch', results: createTreeSelectResults(tree, ['branch']) })
  assert.equal(state.results.tree.isLeaf('branch'), false)
  assert.equal(applyTreeSelectEvent(tree, step(tree, state, 'right').state, { type: 'select', id: 'branch' }, { selectable: () => false }).ok, true)
  assert.equal(applyTreeSelectEvent(tree, createTreeSelectState(tree, { open: true }), { type: 'select', id: 'other' }, { selectable: () => false }).error.code, 'tree-select-target-unselectable')
  const selected = step(tree, state, { type: 'select', id: 'branch' }, { selectable: (_id, leaf) => !leaf })
  assert.deepEqual(selected.state.selection.selected, ['branch'])
  assert.equal(applyTreeSelectEvent(tree, state, { type: 'select', id: 'branch' }, { eligible: id => id !== 'branch', selectable: () => true }).error.code, 'tree-view-target-ineligible')
  const edge = createTreeViewState(tree, { expanded: ['root', 'branch'], current: 'b' })
  assert.equal(applyTreeViewEvent(tree, edge, 'first', { eligible: id => id !== 'root' }).value.state.cursor.current, 'branch')
  assert.equal(applyTreeViewEvent(tree, edge, 'last', { eligible: id => id !== 'other' }).value.state.cursor.current, 'c')
})
test('TreeSelect validates issued owners, mode, text, event vocabulary and bounded indexed construction', () => {
  const tree = createTree(nodes), state = createTreeSelectState(tree), other = createTree(nodes)
  assert.equal(applyTreeSelectEvent(other, state, 'open').error.code, 'tree-select-state-owner-mismatch')
  assert.throws(() => Reflect.construct(Object.getPrototypeOf(state).constructor, [Symbol('sectile.tree-select.issuer'), tree, state]), TypeError)
  const projection = createTreeSelectResults(tree, ['a'])
  assert.throws(() => Reflect.construct(Object.getPrototypeOf(projection).constructor, [Symbol('sectile.tree-select.issuer'), tree, tree, [], new Set()]), TypeError)
  for (const foreign of [Object.create(Object.getPrototypeOf(state)), new Proxy(state, { get() { throw Error('wrapped state read') } })])
    assert.equal(applyTreeSelectEvent(tree, foreign, 'open').error.code, 'tree-select-state-owner-mismatch')
  assert.equal(tryCreateTreeSelectState(tree, { results: createTreeSelectResults(other, []), get selected() { throw Error('foreign selected read') } }).error.code, 'tree-select-results-owner-mismatch')
  assert.equal(tryCreateTreeSelectState(tree, { selectionMode: 'single', selected: ['a', 'b'] }).error.code, 'invalid-selection-cardinality')
  assert.equal(tryCreateTreeSelectState(tree, { query: '\ud800' }).error.code, 'invalid-tree-select-query')
  assert.equal(applyTreeSelectEvent(tree, state, { type: 'query', query: '\ud800' }).error.code, 'invalid-tree-select-query')
  for (const event of ['toggle-select', { type: 'toggle-select', id: 'root' }]) assert.equal(applyTreeSelectEvent(tree, state, event).error.code, 'invalid-tree-select-event')
  const ids = ['a']; ids[Symbol.iterator] = () => { throw Error('iterator read') }
  assert.deepEqual(createTreeSelectState(tree, { selected: ids }).selection.selected, ['a'])
  const overflow = Array(tree.preorder().maxItems + 1); Object.defineProperty(overflow, 0, { get() { throw Error('over-ceiling getter') } })
  assert.equal(tryCreateTreeSelectState(tree, { selected: overflow }).error.code, 'item-ceiling-exceeded')
  assert.equal(tryCreateTreeSelectState(tree, { expanded: new Proxy([], { get(target, key) { return key === 'length' ? -1 : Reflect.get(target, key) } }) }).error.code, 'invalid-boundary')
  const empty = createTree([]), opened = step(empty, createTreeSelectState(empty), 'open'); assert.equal(opened.state.open, true); assert.equal(opened.state.view.cursor.current, null)
  const pending = step(empty, opened.state, { type: 'query', query: 'nothing' }).state
  const resolved = step(empty, pending, { type: 'results', request: pending.request, results: createTreeSelectResults(empty, []) }).state
  assert.equal(resolved.pending, false); assert.equal(resolved.view.cursor.current, null); assert.equal(resolved.open, true)
})
test('canonical navigation and search reuse selected snapshots without selected-tuple sorting', () => {
  for (const size of [32, 512, 4096]) {
    const leaves = Array.from({ length: size }, (_, index) => 'leaf' + index)
    const tree = createTree([{ id: 'root', parentID: null }, ...leaves.map(id => ({ id, parentID: 'root' }))])
    const results = createTreeSelectResults(tree, [leaves[0], leaves.at(-1)])
    let state = createTreeSelectState(tree, { open: true, selectionMode: 'multiple', selected: leaves.filter((_, index) => index % 2 === 0), expanded: ['root'] })
    const selected = state.selection, originalSort = Array.prototype.sort; let sorts = 0
    Array.prototype.sort = function(compare) { if (this.length && Array.isArray(this[0])) sorts++; return originalSort.call(this, compare) }
    try {
      for (const event of ['first', 'last', 'previous', { type: 'query', query: 'delivery' }]) state = step(tree, state, event).state
      state = step(tree, state, { type: 'results', request: state.request, results }).state
      state = step(tree, state, { type: 'query', query: '' }).state
      state = step(tree, state, 'close').state; state = step(tree, state, 'open').state
      state = synchronizeTreeSelectState(tree, state, { selected: state.selection.selected, query: state.request.query }).value.state
      state = reconcileTreeSelectState(tree, state, state, { selection: true, query: true }).value
      assert.equal(state.selection, selected); assert.equal(sorts, 0)
    } finally { Array.prototype.sort = originalSort }
  }
})
test('search results include each ancestor once in source order while values retain the full tree', () => {
  const tree = createTree(nodes), selected = createTreeViewState(tree, { selected: ['other'] })
  const first = createTreeSelectResults(tree, ['c', 'a'])
  assert.deepEqual(first.matches, ['a', 'c'])
  assert.deepEqual(first.tree.preorder().ids, ['root', 'branch', 'a', 'c'])
  assert.equal(first.tree.parentOf('a'), 'branch'); assert.equal(first.isMatch('branch'), false); assert.equal(first.isMatch('a'), true)
  const navigation = createTreeViewState(first.tree, { expanded: ['root', 'branch'], current: 'branch' })
  assert.equal(applyTreeViewEvent(first.tree, navigation, 'right').value.state.cursor.current, 'a')
  assert.deepEqual(selected.selection.selected, ['other'], 'the search projection does not re-admit or alter values')
  const branch = createTreeSelectResults(tree, ['branch'])
  assert.deepEqual(branch.tree.preorder().ids, ['root', 'branch', 'a', 'b'], 'what is below a matched branch can be reached')
  assert.deepEqual(first.matches, ['a', 'c']); assert.ok(Object.isFrozen(first) && Object.isFrozen(first.matches))
  assert.equal(ownsTreeSelectResults(tree, first), true); assert.equal(ownsTreeSelectResults(createTree(nodes), first), false)
  assert.equal(ownsTreeSelectResults(tree, Object.create(Object.getPrototypeOf(first))), false)
  assert.equal(ownsTreeSelectResults(tree, new Proxy(first, { get() { throw Error('foreign getter') } })), false)
})
test('empty and complete result sets preserve canonical identity and source ceilings', () => {
  const tree = createTree(nodes), all = createTreeSelectResults(tree, ['other', 'c', 'b', 'a', 'branch', 'root'])
  assert.equal(all.tree, tree); assert.deepEqual(all.matches, tree.preorder().ids)
  const empty = createTreeSelectResults(tree, []); assert.equal(empty.tree.size, 0); assert.equal(empty.tree.preorder().maxItems, tree.preorder().maxItems)
  assert.equal(empty.isMatch('a'), false); const zero = createTree([]); assert.equal(createTreeSelectResults(zero, []).tree, zero)
  const numeric = createTree([{ id: 0, parentID: null }, { id: 1, parentID: 0 }])
  assert.deepEqual(createTreeSelectResults(numeric, [1]).tree.preorder().ids, [0, 1])
})
test('result admission is bounded indexed data, rejects invalid matches and snapshots caller input', () => {
  const tree = createTree(nodes), input = ['a']; let reads = 0
  Object.defineProperty(input, 0, { get() { reads++; return 'a' } })
  input[Symbol.iterator] = () => { throw Error('custom iterator must not run') }
  const results = createTreeSelectResults(tree, input); assert.equal(reads, 1); assert.deepEqual(results.matches, ['a'])
  const mutable = ['b'], saved = createTreeSelectResults(tree, mutable); mutable[0] = 'c'; assert.equal(saved.isMatch('b'), true); assert.equal(saved.isMatch('c'), false)
  const tooMany = Array(tree.size + 1); Object.defineProperty(tooMany, 0, { get() { throw Error('over-ceiling input read') } })
  assert.equal(tryCreateTreeSelectResults(tree, tooMany).error.code, 'item-ceiling-exceeded')
  assert.equal(tryCreateTreeSelectResults(tree, ['missing']).error.code, 'tree-select-match-outside-tree')
  assert.equal(tryCreateTreeSelectResults(tree, ['a', 'a']).error.code, 'tree-select-duplicate-match')
  assert.equal(tryCreateTreeSelectResults(tree, new Set(['a'])).error.code, 'invalid-boundary')
  assert.equal(tryCreateTreeSelectResults(tree, new Proxy([], { get(target, key) { return key === 'length' ? NaN : Reflect.get(target, key) } })).error.code, 'invalid-boundary')
})
test('shared deep ancestor paths are walked at most once before emitting their parent links', () => {
  for (const depth of [1, 128, 2048]) {
    const nodes = Array.from({ length: depth }, (_, id) => ({ id, parentID: id === 0 ? null : id - 1 }))
    nodes.push({ id: depth, parentID: depth - 1 }, { id: depth + 1, parentID: depth - 1 })
    const tree = createTree(nodes, { maxDepth: depth + 1 }); let parents = 0
    const counted = { ...tree, preorder: () => tree.preorder(), normalizeExpansion: ids => tree.normalizeExpansion(ids), depthOf: id => tree.depthOf(id), parentOf(id) { parents++; return tree.parentOf(id) } }
    const results = createTreeSelectResults(counted, [depth + 1, depth])
    assert.equal(results.tree.size, depth + 2); assert.equal(parents, 2 * results.tree.size)
    assert.deepEqual(results.matches, [depth, depth + 1]); assert.equal(results.tree.depthOf(depth), depth)
  }
})
