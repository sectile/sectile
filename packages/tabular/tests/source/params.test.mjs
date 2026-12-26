import assert from 'node:assert/strict'
import test from 'node:test'
import { createDataTable } from '../../.verification-dist/profiles/data-table.js'
import { createTabularQueryParams } from '../../.verification-dist/source/params.js'

const columns = [
  { id: 'title', filter: 'text', sort: 'text' },
  { id: 'status', filter: 'choice', values: ['open', 'closed', 'on hold'], param: 'state' },
  { id: 'tags', filter: 'multiple' },
  { id: 'amount', filter: 'number', sort: 'number' },
  { id: 'created', filter: 'date', sort: 'date', param: { min: 'from', max: 'until' } },
  { id: 'paid', filter: 'toggle' },
  { id: 'net.total', sort: 'number' },
  { id: '__proto__', filter: 'text' },
  { id: 'note' },
]
const params = createTabularQueryParams({ columns })
const empty = { sort: [], filters: [], groups: [], aggregates: [], pivots: [] }
const filter = (columnID, predicate, value) => ({ id: columnID, scope: 'column', columnID, predicate, value, enabled: true })
const sort = (columnID, direction, comparator) => ({ id: columnID, columnID, direction, comparator, nulls: 'last' })
const filtersOf = (input) => params.fromParams(input).filters.map(({ columnID, value }) => [columnID, value])

test('filters and sort rules return from their parameters as the controls and headers write them', () => {
  const query = { ...empty,
    sort: [sort('amount', 'descending', 'number'), sort('net.total', 'ascending', 'number')],
    filters: [
      filter('title', 'contains', ' a & b=c '), filter('status', 'equals', 'on hold'), filter('tags', 'one-of', ['x,y', 'z']),
      filter('amount', 'between', { min: -1.5, max: 1e21 }), filter('created', 'between', { min: '2024-02-29' }), filter('paid', 'equals', true),
      filter('__proto__', 'contains', 'x'),
    ] }
  const record = params.toParams(query)
  assert.deepEqual(Object.entries(record), [
    ['title', ' a & b=c '], ['state', 'on hold'], ['tags', ['x,y', 'z']], ['amount.min', '-1.5'], ['amount.max', '1e+21'],
    ['from', '2024-02-29'], ['paid', 'true'], ['__proto__', 'x'], ['sort', ['amount.desc', 'net.total.asc']],
  ])
  assert.deepEqual(params.fromParams(record), query)
  const search = new URLSearchParams(Object.entries(record).flatMap(([name, value]) => [value].flat().map((text) => [name, text])))
  assert.deepEqual(params.fromParams(new URLSearchParams(search.toString())), query)

  const table = createDataTable({ columns: columns.map(({ id }) => ({ id, capabilities: ['sort', 'filter'] })), controlled: { query: true }, initialValues: { query } })
  assert.deepEqual(table.getSnapshot().state.query, query)
  assert.deepEqual(params.toParams(params.fromParams({ tags: 'one', sort: 'title.asc' })), { tags: 'one', sort: 'title.asc' }, 'one value is no list')
})

test('parameters that do not fit their column are left out and take no other with them', () => {
  for (const [input, expected] of [
    [{ unknown: 'x', toString: 'x', title: '  ', note: 'x' }, []],
    [{ title: null, state: undefined, tags: [null, ''], paid: 'yes' }, []],
    [{ state: 'lost', title: 'kept' }, [['title', 'kept']]],
    [{ state: ['open', 'closed'], tags: ['a', 'a', ' ', 'b'] }, [['status', 'open'], ['tags', ['a', 'b']]]],
    [{ 'amount.min': 'Infinity', 'amount.max': '0x10' }, []],
    [{ 'amount.min': '', 'amount.max': '1e999' }, []],
    [{ 'amount.min': 'abc', 'amount.max': '7' }, [['amount', { max: 7 }]]],
    [{ 'amount.min': '8', 'amount.max': '7' }, []],
    [{ 'amount.min': '7', 'amount.max': '7' }, [['amount', { min: 7, max: 7 }]]],
    [{ amount: '7', created: '2024-01-01' }, []],
    [{ from: '2023-02-29', until: '2024-13-01' }, []],
    [{ from: '2024-04-31', until: '2024-05-01' }, [['created', { max: '2024-05-01' }]]],
    [{ from: '2024-05-02', until: '2024-05-01' }, []],
    [{ from: '2024-05-01T00:00:00Z' }, []],
    [{ from: '0000-05-01' }, []],
    [{ from: '0001-01-01' }, [['created', { min: '0001-01-01' }]]],
    [{ getAll: 'x', paid: 'true' }, [['paid', true]]],
  ]) assert.deepEqual(filtersOf(input), expected, JSON.stringify(input))
  const rules = (input) => params.fromParams({ sort: input }).sort.map(({ columnID, direction }) => `${columnID} ${direction}`)
  assert.deepEqual(rules(['amount.desc', 'amount.asc', 'status.asc', 'title', 'title.up', '.asc', 'constructor.asc', 'title.constructor', 'created.asc']), ['amount descending', 'created ascending'])
  assert.deepEqual(params.fromParams({}), empty)
})

test('only what can be read back is written, and parameters of others are kept', () => {
  const kept = { page: '3', view: ['a', null], flag: null, state: 'old', from: '2020-01-01', sort: 'title.asc' }
  const query = { ...empty,
    sort: [sort('status', 'ascending', 'text'), { ...sort('title', 'ascending', 'text'), nulls: 'first' }, { id: 'amount', columnID: 'amount', direction: 'ascending', comparator: 'number' }],
    filters: [
      { ...filter('paid', 'equals', true), enabled: false }, filter('title', 'starts-with', 'x'), { ...filter('tags', 'one-of', ['a']), id: 'second' },
      filter('amount', 'between', { min: 9, max: 1 }), filter('status', 'equals', 'lost'), filter('note', 'contains', 'x'), filter('created', 'between', '2024'),
      { id: 'search', scope: 'global', predicate: 'search', value: { text: 'x', columnIDs: ['title'] } },
    ] }
  const record = params.toParams(query, kept)
  assert.deepEqual(record, { page: '3', view: ['a', null], flag: null, sort: 'amount.asc' })
  assert.notEqual(record.view, kept.view)
  assert.deepEqual(kept.state, 'old')
})

test('a description names every column and parameter once', () => {
  for (const [input, message] of [
    [{ columns: [{ id: 'sort', filter: 'text' }] }, /"sort"/],
    [{ columns: [{ id: 'a', filter: 'number' }, { id: 'a.min', filter: 'text' }] }, /"a\.min"/],
    [{ columns: [{ id: 'a', filter: 'text', param: '' }] }, /name of its own/],
    [{ columns: [{ id: 'a', filter: 'text' }, { id: 'a', sort: 'text' }] }, /described twice/],
    [{ columns: [{ id: 'a', filter: 'text', param: { min: 'x', max: 'y' } }] }, /Only a range/],
  ]) assert.throws(() => createTabularQueryParams(input), message)
  assert.deepEqual(createTabularQueryParams({ columns: [{ id: 'sort', filter: 'text' }], sortParam: 'order' }).toParams({ ...empty, filters: [filter('sort', 'contains', 'x')] }), { sort: 'x' })
  assert.deepEqual(createTabularQueryParams({ columns: [{ id: 'a', filter: 'text', predicate: 'starts-with' }] }).fromParams({ a: 'x' }).filters, [filter('a', 'starts-with', 'x')])
})

test('any parameters give a query that a controller accepts and that returns from its own parameters', () => {
  let seed = 306
  const next = (length) => { seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648; return seed % length }
  const names = ['title', 'state', 'tags', 'amount.min', 'amount.max', 'from', 'until', 'paid', 'sort', 'other', '__proto__']
  const values = ['', ' ', 'x', 'open', 'true', 'false', '0', '-0', '10', '-3.5', '1e3', 'NaN', '2024-02-29', '2023-02-29', '2024-12-31', 'amount.desc', 'title.asc', 'created.desc', 'net.total.asc', 'amount.', '\udfff', null]
  const table = createDataTable({ columns: columns.map(({ id }) => ({ id, capabilities: ['sort', 'filter'] })) })
  for (let round = 0; round < 3_000; round += 1) {
    const input = Object.fromEntries(Array.from({ length: next(8) }, () => [names[next(names.length)], next(2) === 0 ? values[next(values.length)] : Array.from({ length: next(4) }, () => values[next(values.length)])]))
    const query = params.fromParams(input)
    assert.equal(table.dispatch({ type: 'set-query', query }).ok, true, JSON.stringify(input))
    assert.deepEqual(params.fromParams(params.toParams(query)), query, JSON.stringify(input))
  }
})
