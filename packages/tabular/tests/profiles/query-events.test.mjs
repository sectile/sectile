import assert from 'node:assert/strict'
import test from 'node:test'
import { createDataTable, tryCreateDataTable } from '../../.verification-dist/profiles/data-table.js'
import { createDataGrid } from '../../.verification-dist/profiles/data-grid.js'
import { applyTabularQueryEvent } from '../../.verification-dist/source/query.js'
import { createTabularModel } from '../../.verification-dist/model/model.js'

const sortable = ['sort', 'filter']
const columns = [
  { id: 'name', capabilities: sortable },
  { id: 'score', capabilities: sortable, sortFirstDirection: 'descending', sortComparator: 'number' },
  { id: 'rank', capabilities: ['sort'], sortRemovable: false },
  { id: 'note' },
]

function table(options = {}) {
  return createDataTable({ columns, ...options })
}

const toggle = (controller, columnID, mode) => {
  const update = controller.dispatch({ type: 'toggle-column-sort', columnID, mode })
  assert.equal(update.ok, true, update.ok ? '' : update.error.code)
  return update.value.snapshot.state.query.sort.map((rule) => `${rule.columnID}:${rule.direction}`)
}

test('Q2: the replace cycle runs first direction, opposite, then cleared', () => {
  const controller = table()
  assert.deepEqual(toggle(controller, 'name', 'replace'), ['name:ascending'])
  assert.deepEqual(toggle(controller, 'name', 'replace'), ['name:descending'])
  assert.deepEqual(toggle(controller, 'name', 'replace'), [])
  assert.deepEqual(toggle(controller, 'name', 'replace'), ['name:ascending'])
})

test('Q2: sortFirstDirection, sortRemovable and sortComparator shape the cycle and the descriptor', () => {
  const controller = table()
  assert.deepEqual(toggle(controller, 'score', 'replace'), ['score:descending'])
  const rule = controller.getSnapshot().state.query.sort[0]
  assert.deepEqual(rule, { id: 'score', columnID: 'score', direction: 'descending', comparator: 'number', nulls: 'last' })
  assert.deepEqual(toggle(controller, 'score', 'replace'), ['score:ascending'])
  assert.deepEqual(toggle(controller, 'score', 'replace'), [])
  assert.deepEqual(toggle(controller, 'rank', 'replace'), ['rank:ascending'])
  assert.deepEqual(toggle(controller, 'rank', 'replace'), ['rank:descending'])
  assert.deepEqual(toggle(controller, 'rank', 'replace'), ['rank:ascending'])
})

test('Q1: append keeps priority, advances in place and removes only the cleared rule', () => {
  const controller = table()
  toggle(controller, 'name', 'replace')
  assert.deepEqual(toggle(controller, 'score', 'append'), ['name:ascending', 'score:descending'])
  assert.deepEqual(toggle(controller, 'name', 'append'), ['name:descending', 'score:descending'])
  assert.deepEqual(toggle(controller, 'name', 'append'), ['score:descending'])
  assert.deepEqual(toggle(controller, 'name', 'append'), ['score:descending', 'name:ascending'])
})

test('Q1: replace on one of several rules makes it the only rule and advances its own cycle', () => {
  const controller = table()
  toggle(controller, 'name', 'replace')
  toggle(controller, 'score', 'append')
  assert.deepEqual(toggle(controller, 'score', 'replace'), ['score:ascending'])
})

test('Q1: an explicit direction states the outcome with the column comparator and keeps the null placement', () => {
  const controller = table()
  const explicit = (columnID, mode, direction) => {
    const update = controller.dispatch({ type: 'toggle-column-sort', columnID, mode, direction })
    assert.equal(update.ok, true, update.ok ? '' : update.error.code)
    return update.value.snapshot.state.query.sort.map((rule) => `${rule.columnID}:${rule.direction}`)
  }
  // The comparator comes from the column, so a caller that does not know it still sorts numbers as numbers.
  assert.deepEqual(explicit('score', 'replace', 'ascending'), ['score:ascending'])
  assert.equal(controller.getSnapshot().state.query.sort[0].comparator, 'number')
  controller.dispatch({ type: 'set-sort', sort: [{ id: 'score', columnID: 'score', direction: 'ascending', comparator: 'number', nulls: 'first' }] })
  assert.deepEqual(explicit('score', 'replace', 'descending'), ['score:descending'])
  assert.equal(controller.getSnapshot().state.query.sort[0].nulls, 'first', 'the null placement the query holds is kept')
  // Replace leaves only the column; append advances it in place.
  assert.deepEqual(explicit('name', 'append', 'ascending'), ['score:descending', 'name:ascending'])
  assert.deepEqual(explicit('score', 'replace', 'descending'), ['score:descending'])
  assert.deepEqual(explicit('name', 'append', 'descending'), ['score:descending', 'name:descending'])
  // Null removes only the column's rule.
  assert.deepEqual(explicit('score', 'append', null), ['name:descending'])
  // Replace mode clears only the named column too: the other columns' rules stay.
  assert.deepEqual(explicit('score', 'append', 'ascending'), ['name:descending', 'score:ascending'])
  assert.deepEqual(explicit('score', 'replace', null), ['name:descending'])
  const revision = controller.getSnapshot().state.queryRevision
  assert.deepEqual(explicit('score', 'append', null), ['name:descending'], 'clearing a column without a rule changes nothing')
  assert.equal(controller.getSnapshot().state.queryRevision, revision)
  assert.deepEqual(controller.dispatch({ type: 'toggle-column-sort', columnID: 'name', mode: 'replace', direction: 'up' }).error.code, 'invalid-query-event')
})

test('Q2: clearing a column that is not removable keeps its rule', () => {
  const controller = table()
  controller.dispatch({ type: 'toggle-column-sort', columnID: 'rank', mode: 'replace', direction: 'descending' })
  controller.dispatch({ type: 'toggle-column-sort', columnID: 'name', mode: 'append', direction: 'ascending' })
  const revision = controller.getSnapshot().state.queryRevision
  const update = controller.dispatch({ type: 'toggle-column-sort', columnID: 'rank', mode: 'append', direction: null })
  assert.equal(update.ok, true)
  assert.deepEqual(controller.getSnapshot().state.query.sort.map((rule) => `${rule.columnID}:${rule.direction}`), ['rank:descending', 'name:ascending'])
  assert.equal(controller.getSnapshot().state.queryRevision, revision)
})

test('Q3: sortRuleLimit evicts the lowest-priority rule so the latest gesture wins', () => {
  const controller = table({ sortRuleLimit: 2 })
  toggle(controller, 'name', 'replace')
  toggle(controller, 'score', 'append')
  assert.deepEqual(toggle(controller, 'rank', 'append'), ['name:ascending', 'rank:ascending'])
  const single = table({ sortRuleLimit: 1 })
  toggle(single, 'name', 'replace')
  assert.deepEqual(toggle(single, 'score', 'append'), ['score:descending'])
})

test('Q3: sortRuleLimit is validated against the resource ceiling', () => {
  for (const sortRuleLimit of [0, 1.5, 65]) {
    assert.throws(() => table({ sortRuleLimit }), /sortRuleLimit/u)
  }
})

test('Q4: sort, filter and group descriptors require the column capability', () => {
  const controller = table()
  const noSort = controller.dispatch({ type: 'toggle-column-sort', columnID: 'note', mode: 'replace' })
  assert.equal(noSort.ok, false)
  assert.equal(noSort.error.code, 'missing-column-capability')
  const unknown = controller.dispatch({ type: 'toggle-column-sort', columnID: 'missing', mode: 'replace' })
  assert.equal(unknown.error.code, 'invalid-query-descriptor')
  const badMode = controller.dispatch({ type: 'toggle-column-sort', columnID: 'name', mode: 'merge' })
  assert.equal(badMode.error.code, 'invalid-query-event')
  const filter = { id: 'f', scope: 'column', columnID: 'rank', predicate: 'equals', value: 1 }
  assert.equal(controller.dispatch({ type: 'set-filter', filter }).error.code, 'missing-column-capability')
  const global = { id: 'q', scope: 'global', predicate: 'search', value: { text: 'a', columnIDs: ['note'] } }
  assert.equal(controller.dispatch({ type: 'set-filter', filter: global }).ok, true)
  const group = { id: 'g', columnID: 'name', policy: 'equality' }
  assert.equal(controller.dispatch({ type: 'set-query', query: { sort: [], filters: [], groups: [group], aggregates: [], pivots: [] } }).error.code, 'missing-column-capability')
  assert.equal(controller.getSnapshot().state.query.sort.length, 0)
})

test('Q4: a capability rejection from an event is a transition rejection, while construction reports construction', () => {
  const controller = table()
  const filter = { id: 'f', scope: 'column', columnID: 'rank', predicate: 'equals', value: 1 }
  const group = { id: 'g', columnID: 'name', policy: 'equality' }
  for (const result of [
    controller.dispatch({ type: 'toggle-column-sort', columnID: 'note', mode: 'replace' }),
    controller.dispatch({ type: 'set-filter', filter }),
    controller.dispatch({ type: 'set-query', query: { sort: [], filters: [], groups: [group], aggregates: [], pivots: [] } }),
  ]) {
    assert.equal(result.ok, false)
    assert.equal(result.error.code, 'missing-column-capability')
    assert.equal(result.error.class, 'transition-rejection')
  }
  const query = { sort: [], filters: [filter], groups: [], aggregates: [], pivots: [] }
  const controlled = createDataTable({ columns, controlled: { query: true }, initialValues: { query: { sort: [], filters: [], groups: [], aggregates: [], pivots: [] } } })
  const synchronized = controlled.syncControlledValues({ query })
  assert.equal(synchronized.ok, false)
  assert.equal(synchronized.error.class, 'transition-rejection')
  const created = tryCreateDataTable({ columns, initialValues: { query } })
  assert.equal(created.ok, false)
  assert.equal(created.error.class, 'construction')
})

test('Q6: set-filter upserts by id, remove-filter and clear-filters reduce the query', () => {
  const controller = table()
  const name = (value, enabled) => ({ id: 'name', scope: 'column', columnID: 'name', predicate: 'contains', value, ...(enabled === undefined ? {} : { enabled }) })
  const search = { id: 'search', scope: 'global', predicate: 'search', value: { text: 'x', columnIDs: ['name'] } }
  const filters = () => controller.getSnapshot().state.query.filters.map((filter) => `${filter.id}:${filter.value.text ?? filter.value}:${filter.enabled}`)
  controller.dispatch({ type: 'set-filter', filter: name('a') })
  controller.dispatch({ type: 'set-filter', filter: search })
  assert.deepEqual(filters(), ['name:a:true', 'search:x:true'])
  controller.dispatch({ type: 'set-filter', filter: name('b', false) })
  assert.deepEqual(filters(), ['name:b:false', 'search:x:true'])
  const before = controller.getSnapshot().state.queryRevision
  controller.dispatch({ type: 'remove-filter', id: 'missing' })
  assert.equal(controller.getSnapshot().state.queryRevision, before)
  controller.dispatch({ type: 'clear-filters', scope: 'global' })
  assert.deepEqual(filters(), ['name:b:false'])
  controller.dispatch({ type: 'set-filter', filter: search })
  controller.dispatch({ type: 'remove-filter', id: 'name' })
  assert.deepEqual(filters(), ['search:x:true'])
  controller.dispatch({ type: 'clear-filters' })
  assert.deepEqual(filters(), [])
  assert.equal(controller.dispatch({ type: 'clear-filters', scope: 'row' }).error.code, 'invalid-query-event')
  assert.equal(controller.dispatch({ type: 'set-filter', filter: null }).ok, false)
})

test('Q6: query events are pure reducers over a query with the filter ceiling', () => {
  const model = createTabularModel({ columns, limits: { maxFilterRules: 1 } })
  const empty = { sort: [], filters: [], groups: [], aggregates: [], pivots: [] }
  const one = applyTabularQueryEvent(empty, { type: 'set-filter', filter: { id: 'a', scope: 'global', predicate: 'search', value: null } }, model.limits)
  assert.equal(one.ok, true)
  const two = applyTabularQueryEvent(one.value, { type: 'set-filter', filter: { id: 'b', scope: 'global', predicate: 'search', value: null } }, model.limits)
  assert.equal(two.error.code, 'filter-rule-ceiling-exceeded')
})

test('Q6: onQueryChange receives the reason of the event that changed a controlled query', () => {
  const seen = []
  const query = { sort: [], filters: [], groups: [], aggregates: [], pivots: [] }
  const controller = table({
    controlled: { query: true },
    initialValues: { query },
    onQueryChange: (value, details) => {
      seen.push(details.reason)
      assert.equal(Object.keys(details).join(), 'reason')
      controller.syncControlledValues({ query: value })
    },
  })
  const column = { id: 'name', scope: 'column', columnID: 'name', predicate: 'contains', value: 'a' }
  const global = { id: 'search', scope: 'global', predicate: 'search', value: { text: 'a', columnIDs: ['name'] } }
  controller.dispatch({ type: 'toggle-column-sort', columnID: 'name', mode: 'replace' })
  controller.dispatch({ type: 'set-filter', filter: column })
  controller.dispatch({ type: 'set-filter', filter: global })
  controller.dispatch({ type: 'clear-filters', scope: 'global' })
  controller.dispatch({ type: 'remove-filter', id: 'name' })
  controller.dispatch({ type: 'set-query', query: { ...query, sort: [{ id: 'rank', columnID: 'rank', direction: 'ascending', comparator: 'number' }] } })
  assert.deepEqual(seen, ['sort', 'filter', 'search', 'search', 'filter', 'replace'])
})

test('a rule on a column the source no longer names stays until its owner removes it, and blocks no other change', () => {
  const rule = (id, value) => ({ id, scope: 'column', columnID: id, predicate: 'equals', value, enabled: true })
  const query = { sort: [], filters: [rule('name', 'a')], groups: [], aggregates: [], pivots: [] }
  const access = { kind: 'page', page: 1, itemsPerPage: 25, visibleRowCount: null, pagination: null }
  for (const controlled of [false, true]) {
    const controller = table({ initialValues: { query, accessState: access }, controlled: { query: controlled, accessState: controlled } })
    const answer = (names) => {
      const pending = controller.getSnapshot().state.requestState.pendingRequest
      return controller.synchronizeView({ ...pending, viewRevision: pending.requestID, removedRowIDs: [],
        rows: Array.from({ length: 25 }, (_, index) => ({ kind: 'leaf', id: `r${index}`, cells: { score: index, rank: index } })),
        matchingLeafCount: { kind: 'known', value: 60 }, visibleRowCount: { kind: 'known', value: 60 },
        columnSchema: { revision: pending.columnSchemaRevision, columns: columns.filter((column) => names.includes(column.id)), headers: [] } })
    }
    assert.equal(controller.requestView().ok, true)
    assert.equal(answer(['score', 'rank']).ok, true)
    if (controlled) {
      const moved = controller.syncControlledValues({ query: { ...query }, accessState: { ...access, page: 2 } })
      assert.equal(moved.ok, true, moved.error?.message)
      assert.equal(controller.syncControlledValues({ query: { ...query, filters: [rule('name', 'b')] }, accessState: access }).error.code, 'invalid-query-descriptor')
      continue
    }
    assert.deepEqual(toggle(controller, 'score', 'replace'), ['score:descending'])
    assert.deepEqual(controller.getSnapshot().state.query.filters.map((filter) => filter.columnID), ['name'])
    assert.equal(controller.dispatch({ type: 'set-filter', filter: rule('name', 'b') }).error.code, 'invalid-query-descriptor')
    assert.equal(controller.dispatch({ type: 'remove-filter', id: 'name' }).ok, true)
    assert.equal(controller.dispatch({ type: 'set-filter', filter: rule('name', 'a') }).error.code, 'invalid-query-descriptor')
    assert.equal(controller.dispatch({ type: 'replace-source' }).ok, true)
    assert.deepEqual(toggle(controller, 'name', 'replace'), ['name:ascending'], 'a new source starts from the columns of the table')
  }
})

test('Q1: the grid profile reduces the same query events through the shared table', () => {
  const grid = createDataGrid({ columns })
  const update = grid.dispatch({ type: 'toggle-column-sort', columnID: 'name', mode: 'replace' })
  assert.equal(update.ok, true)
  assert.deepEqual(update.value.snapshot.tabular.state.query.sort.map((rule) => rule.direction), ['ascending'])
  assert.equal(update.value.commands.some((command) => command.type === 'request-view'), true)
})

test('Q2: sort column fields and descriptor nulls are validated', () => {
  const code = (column) => {
    try { createDataTable({ columns: [column] }); return null } catch (error) { return error.code }
  }
  assert.equal(code({ id: 'a', sortFirstDirection: 'up' }), 'invalid-column-definition')
  assert.equal(code({ id: 'a', sortRemovable: 'no' }), 'invalid-column-definition')
  assert.equal(code({ id: 'a', sortComparator: '' }), 'invalid-id')
  assert.equal(code({ id: 'a', sortFirstDirection: 'descending', sortRemovable: false, sortComparator: 'number' }), null)
  const controller = table()
  const bad = { id: 'name', columnID: 'name', direction: 'ascending', comparator: 'text', nulls: 'middle' }
  const query = { sort: [bad], filters: [], groups: [], aggregates: [], pivots: [] }
  assert.equal(controller.dispatch({ type: 'set-query', query }).error.code, 'invalid-query-descriptor')
  const first = controller.dispatch({ type: 'set-sort', sort: [{ ...bad, nulls: 'first' }] })
  assert.equal(first.value.snapshot.state.query.sort[0].nulls, 'first')
  const advanced = controller.dispatch({ type: 'toggle-column-sort', columnID: 'name', mode: 'replace' })
  assert.equal(advanced.value.snapshot.state.query.sort[0].nulls, 'first')
})
