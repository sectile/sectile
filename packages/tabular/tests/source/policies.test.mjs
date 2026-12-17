import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import test from 'node:test'
import { createTabularComparators, createTabularPredicates } from '../../.verification-dist/policies.js'
import { createClientTabularSource, resolveClientTabularRequest } from '../../.verification-dist/source/source.js'

const getValue = (record, columnID) => record[columnID]
const filter = (predicate, value, columnID = 'v') => Object.freeze({
  id: 'f', scope: 'column', columnID, predicate, value, enabled: true,
})
const run = (predicates, predicate, value, cell) => predicates[predicate]({ v: cell }, filter(predicate, value), getValue)

test('Q5: text comparator collates numerically and honors the locale and collator overrides', () => {
  const { text } = createTabularComparators({ locale: 'en' })
  assert.equal(Math.sign(text('item 2', 'item 10')), -1)
  assert.equal(Math.sign(text('b', 'a')), 1)
  assert.equal(text('a', 'a'), 0)
  assert.equal(Math.sign(createTabularComparators({ locale: 'sv' }).text('z', 'ä')), -1)
  const custom = new Intl.Collator('en', { sensitivity: 'base' })
  assert.equal(createTabularComparators({ collator: custom }).text('a', 'A'), 0)
  const spread = { ...createTabularComparators(), text: () => 7 }
  assert.equal(spread.text('a', 'b'), 7)
  assert.equal(typeof spread.number, 'function')
})

test('Q5: the default text collation is the same whatever the host default locale is', () => {
  const script = `
    import { createTabularComparators } from ${JSON.stringify(new URL('../../.verification-dist/policies.js', import.meta.url).href)}
    const { text } = createTabularComparators()
    console.log(JSON.stringify(['z', 'ä', 'a', 'o', 'ö', 'item 10', 'item 2'].sort(text)))
  `
  const order = (locale) => JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', script], {
    encoding: 'utf8', env: { ...process.env, LC_ALL: locale, LANG: locale, LANGUAGE: locale.split('.')[0] },
  }).trim())
  const english = ['a', 'ä', 'item 2', 'item 10', 'o', 'ö', 'z']
  assert.deepEqual(order('en_US.UTF-8'), english)
  // Swedish collation would place `ä` and `ö` after `z`; the host default must not reach the server's order.
  assert.deepEqual(order('sv_SE.UTF-8'), english)
  assert.deepEqual(order('de_DE.UTF-8'), english)
})

test('Q5: blank strings are not numbers and keep their place after every number', () => {
  const { number } = createTabularComparators()
  assert.deepEqual([5, '', -1, '  ', true].sort(number), [-1, 5, '', '  ', true])
})

test('Q5: a different date and time separator takes the instant path, not the lexicographic one', () => {
  const { date } = createTabularComparators()
  // Space sorts before T as text, yet 05:00 is later than 01:00.
  assert.equal(date('2024-01-01 05:00:00Z', '2024-01-01T01:00:00Z'), 1)
  assert.equal(date('2024-01-01t05:00:00Z', '2024-01-01T01:00:00Z'), 1)
})

test('Q5: the date comparator is a total preorder when invalid and valid strings mix', () => {
  const { date } = createTabularComparators()
  const values = [
    '0000-00-00', '2024-06-01', '2024-12-31T00:00+09:00', '2023-02-30', '2023-03-01', '2024-06-01T24:00:00Z', '2024-06-02T00:00:00Z',
    '2024-06-01T00:00:00.5Z', '2024-06-01T00:00:00Z', 'not a date', 1_700_000_000_000, '2024-13-01', '2024-04-31', '2024-05-01',
  ]
  for (const a of values) {
    for (const b of values) {
      assert.equal(Math.sign(date(a, b)), Math.sign(-date(b, a)) + 0, `${a} against ${b} is antisymmetric`)
      for (const c of values) {
        if (date(a, b) <= 0 && date(b, c) <= 0) assert.ok(date(a, c) <= 0, `${a} <= ${b} <= ${c} is transitive`)
      }
    }
  }
  assert.equal(date('0000-00-00', '2024-06-01'), 1, 'an invalid date sorts after every valid one')
  assert.equal(date('2024-06-01T24:00:00Z', '2024-06-02T00:00:00Z'), 0, 'the same instant is a tie')
})

test('Q5: one descriptor applied through two predicate kinds compiles each kind separately', () => {
  const predicates = createTabularPredicates()
  const descriptor = filter('x', 'ab', 'a')
  assert.equal(predicates.contains({ a: 'xaby' }, descriptor, getValue), true)
  assert.equal(predicates.equals({ a: 'xaby' }, descriptor, getValue), false)
  assert.equal(predicates.equals({ a: 'ab' }, descriptor, getValue), true)
})

test('Q5: number, date and boolean comparators order values and keep unknown values last', () => {
  const { number, date, boolean } = createTabularComparators()
  assert.deepEqual([3, -1, 2].sort(number), [-1, 2, 3])
  assert.equal(number('x', 1), 1)
  assert.equal(number('x', 'y'), 0)
  assert.deepEqual(['2024-02-01', '2023-12-31T23:00:00Z', 1_700_000_000_000].sort(date), [
    1_700_000_000_000, '2023-12-31T23:00:00Z', '2024-02-01',
  ])
  assert.deepEqual(['2024-02-01', '2023-12-31', '2024-01-15'].sort(date), ['2023-12-31', '2024-01-15', '2024-02-01'])
  assert.deepEqual(['2024-01-01T10:00:00Z', '2024-01-01T09:59:59Z'].sort(date), ['2024-01-01T09:59:59Z', '2024-01-01T10:00:00Z'])
  // Offsets take the instant path: 09:00+09:00 is midnight UTC, earlier than 00:30Z.
  assert.deepEqual(['2024-01-01T00:30:00Z', '2024-01-01T09:00:00+09:00'].sort(date), ['2024-01-01T09:00:00+09:00', '2024-01-01T00:30:00Z'])
  assert.equal(date('not a date', '2024-01-01'), 1)
  assert.equal(boolean(false, true), -1)
  assert.equal(boolean(true, true), 0)
})

test('Q5: equality, set and range predicates compare numbers and instants by value', () => {
  const predicates = createTabularPredicates()
  assert.equal(run(predicates, 'equals', 5, 5), true)
  assert.equal(run(predicates, 'equals', 5, '5'), false)
  assert.equal(run(predicates, 'equals', '2024-01-01T09:00:00+09:00', '2024-01-01T00:00:00Z'), true)
  assert.equal(run(predicates, 'equals', Date.parse('2024-01-01T00:00:00Z'), '2024-01-01'), true)
  assert.equal(run(predicates, 'equals', 'Open', 'Open'), true)
  assert.equal(run(predicates, 'equals', 'Open', 'open'), false)
  assert.equal(run(predicates, 'equals', null, undefined), true)
  assert.equal(run(predicates, 'not-equals', 'Open', 'Closed'), true)
  assert.equal(run(predicates, 'not-equals', 5, 5), false)
  assert.equal(run(predicates, 'one-of', ['a', 'b'], 'b'), true)
  assert.equal(run(predicates, 'one-of', ['a', 'b'], 'c'), false)
  assert.equal(run(predicates, 'one-of', [1, 2], 2), true)
  assert.equal(run(predicates, 'one-of', ['2024-01-01'], '2024-01-01T00:00:00Z'), true)
  assert.equal(run(predicates, 'between', { min: 1, max: 3 }, 1), true)
  assert.equal(run(predicates, 'between', { min: 1, max: 3 }, 3), true)
  assert.equal(run(predicates, 'between', { min: 1, max: 3 }, 4), false)
  assert.equal(run(predicates, 'between', { min: 2 }, 9), true)
  assert.equal(run(predicates, 'between', { max: 2 }, 9), false)
  assert.equal(run(predicates, 'between', { min: null, max: null }, 9), true)
  assert.equal(run(predicates, 'between', { min: '2024-01-01', max: '2024-01-31' }, '2024-01-15T12:00:00Z'), true)
  assert.equal(run(predicates, 'between', { min: '2024-01-01' }, '2023-12-31'), false)
  assert.equal(run(predicates, 'between', { min: 1 }, null), false)
  assert.equal(run(predicates, 'between', { min: 1 }, 'text'), false)
  assert.equal(run(predicates, 'empty', null, null), true)
  assert.equal(run(predicates, 'empty', null, ''), true)
  assert.equal(run(predicates, 'empty', null, []), true)
  assert.equal(run(predicates, 'empty', null, 0), false)
  assert.equal(run(predicates, 'not-empty', null, 'x'), true)
  assert.equal(run(predicates, 'not-empty', null, undefined), false)
})

test('Q5: a date-only between bound names its whole day and offset cells compare as instants', () => {
  const predicates = createTabularPredicates()
  const upTo = { max: '2024-03-31' }
  assert.equal(run(predicates, 'between', upTo, '2024-03-31'), true, 'a date-only cell on the last day')
  assert.equal(run(predicates, 'between', upTo, '2024-03-31T10:00:00Z'), true, 'a cell later on the last day')
  assert.equal(run(predicates, 'between', upTo, '2024-03-31T23:59:59.999Z'), true)
  assert.equal(run(predicates, 'between', upTo, '2024-04-01T00:00:00Z'), false, 'the next day starts outside the range')
  // 2024-03-31T15:30Z is an instant inside the day; 2024-04-01T09:00+09:00 is midnight UTC, the next day.
  assert.equal(run(predicates, 'between', upTo, '2024-04-01T00:30:00+09:00'), true)
  assert.equal(run(predicates, 'between', upTo, '2024-04-01T09:00:00+09:00'), false)
  const from = { min: '2024-03-31' }
  assert.equal(run(predicates, 'between', from, '2024-03-31'), true, 'a date-only lower bound is the day start')
  assert.equal(run(predicates, 'between', from, '2024-03-30T23:59:59Z'), false)
  // A date-time bound stays an inclusive instant.
  assert.equal(run(predicates, 'between', { max: '2024-03-31T10:00:00Z' }, '2024-03-31T10:00:00Z'), true)
  assert.equal(run(predicates, 'between', { max: '2024-03-31T10:00:00Z' }, '2024-03-31T10:00:01Z'), false)
  // A local date-time has no instant; it is read by its own date, whatever the time zone.
  assert.equal(run(predicates, 'between', { min: '2024-03-31', max: '2024-03-31' }, '2024-03-31T10:00:00'), true)
  assert.equal(run(predicates, 'between', upTo, '2024-04-01T00:00'), false)
  assert.equal(run(predicates, 'between', from, '2024-03-30 23:59'), false)
  assert.equal(run(predicates, 'between', upTo, 'not a date'), false)
})

test('Q5: text predicates fold case and accents and match Korean through the Core matcher', () => {
  const predicates = createTabularPredicates()
  assert.equal(run(predicates, 'contains', 'cafe', 'Great CAFE'), true)
  assert.equal(run(predicates, 'contains', 'cafe', 'Café'), false)
  assert.equal(run(createTabularPredicates({ sensitivity: 'base' }), 'contains', 'cafe', 'Café'), true)
  assert.equal(run(predicates, 'contains', 'ABC', 'xxabcxx'), true)
  assert.equal(run(predicates, 'starts-with', 'abc', 'xxabc'), false)
  assert.equal(run(predicates, 'starts-with', 'ABC', 'abcdef'), true)
  assert.equal(run(predicates, 'contains', '강ㄴ', '강남역'), true)
  assert.equal(run(predicates, 'contains', 'ㄱㄴ', '강남역'), true)
  assert.equal(run(predicates, 'starts-with', 'ㄱㄴ', '강남역'), true)
  assert.equal(run(predicates, 'contains', '', 'anything'), true)
  assert.equal(run(predicates, 'contains', '1', 12), true)
  assert.equal(run(predicates, 'contains', 'x', null), false)
})

test('Q6: search requires every whitespace-separated term to match some listed column', () => {
  const predicates = createTabularPredicates()
  const search = (text, columnIDs) => Object.freeze({
    id: 'q', scope: 'global', predicate: 'search', value: Object.freeze({ text, columnIDs: Object.freeze(columnIDs) }), enabled: true,
  })
  const row = { name: 'Alpha Kim', city: '서울', note: null }
  const apply = (descriptor) => predicates.search(row, descriptor, getValue)
  assert.equal(apply(search('alpha 서울', ['name', 'city'])), true)
  assert.equal(apply(search('alpha busan', ['name', 'city'])), false)
  assert.equal(apply(search('alpha', ['city'])), false)
  assert.equal(apply(search('ㅅㅇ', ['city'])), true)
  assert.equal(apply(search('   ', ['name'])), true)
  assert.equal(apply(search('alpha', [])), false)
  assert.equal(apply(search('x', ['note'])), false)
})

test('Q5: malformed filter values fail loudly and compiled matchers follow frozen descriptors only', () => {
  const predicates = createTabularPredicates()
  assert.throws(() => run(predicates, 'one-of', 'a', 'a'), TypeError)
  assert.throws(() => run(predicates, 'between', 3, 3), TypeError)
  assert.throws(() => run(predicates, 'between', { min: 'x' }, 3), TypeError)
  assert.throws(() => predicates.search({}, Object.freeze({ id: 'q', scope: 'global', predicate: 'search', value: 'x' }), getValue), TypeError)
  assert.throws(() => predicates.equals({}, Object.freeze({ id: 'g', scope: 'global', predicate: 'equals', value: 1 }), getValue), TypeError)
  const loose = { id: 'f', scope: 'column', columnID: 'v', predicate: 'contains', value: 'a' }
  assert.equal(predicates.contains({ v: 'a' }, loose, getValue), true)
  loose.value = 'b'
  assert.equal(predicates.contains({ v: 'a' }, loose, getValue), false)
  const frozen = filter('contains', 'a')
  let reads = 0
  const counting = (record, columnID) => { reads += 1; return record[columnID] }
  assert.equal(predicates.contains({ v: 'abc' }, frozen, counting), true)
  assert.equal(predicates.contains({ v: 'abc' }, frozen, counting), true)
  assert.equal(reads, 2)
})

function sortRequest(sort, overrides = {}) {
  return {
    protocolVersion: 1,
    requestID: 1,
    sourceGeneration: 0,
    queryRevision: 1,
    expansionRevision: 0,
    query: { sort, filters: [], groups: [], aggregates: [], pivots: [] },
    expansion: [],
    access: { kind: 'page', page: 1, itemsPerPage: 100 },
    columnSchemaRevision: 0,
    ...overrides,
  }
}

function sortSource(records, reads = { count: 0 }, comparators = createTabularComparators({ locale: 'en' })) {
  return createClientTabularSource({
    records,
    columnSchema: { revision: 0, columns: [{ id: 'name' }, { id: 'score' }], headers: [] },
    getRowID: (record) => record.id,
    getValue: (record, columnID) => { reads.count += 1; return record[columnID] },
    policies: { comparators },
  })
}

const sortRecords = [
  { id: 'a', name: 'b', score: 2 },
  { id: 'b', name: null, score: 1 },
  { id: 'c', name: 'a', score: 2 },
  { id: 'd', name: 'c', score: null },
  { id: 'e', name: 'a', score: 1 },
]
const rule = (columnID, direction, comparator, nulls) => ({
  id: columnID, columnID, direction, comparator, ...(nulls === undefined ? {} : { nulls }),
})
const ids = (response) => response.value.rows.map((row) => row.id)

test('Q5: client sort places nulls outside the direction and keeps ties in input order', () => {
  const source = sortSource(sortRecords)
  const ascending = resolveClientTabularRequest(source, sortRequest([rule('name', 'ascending', 'text')]))
  assert.deepEqual(ids(ascending), ['c', 'e', 'a', 'd', 'b'])
  const descending = resolveClientTabularRequest(source, sortRequest([rule('name', 'descending', 'text')], { queryRevision: 2 }))
  assert.deepEqual(ids(descending), ['d', 'a', 'c', 'e', 'b'])
  const first = resolveClientTabularRequest(source, sortRequest([rule('name', 'descending', 'text', 'first')], { queryRevision: 3 }))
  assert.deepEqual(ids(first), ['b', 'd', 'a', 'c', 'e'])
  const multi = resolveClientTabularRequest(source, sortRequest([
    rule('score', 'descending', 'number'),
    rule('name', 'ascending', 'text'),
  ], { queryRevision: 4 }))
  assert.deepEqual(ids(multi), ['c', 'a', 'e', 'b', 'd'])
})

test('Q5: client sort reads each value once per record and descriptor', () => {
  const reads = { count: 0 }
  const source = sortSource(sortRecords, reads)
  const response = resolveClientTabularRequest(source, sortRequest([
    rule('name', 'ascending', 'text'),
    rule('score', 'ascending', 'number'),
  ]))
  assert.equal(response.ok, true)
  // Two descriptors over five records; the page projection reads cells afterwards.
  const sortReads = reads.count
  const again = resolveClientTabularRequest(source, sortRequest([
    rule('name', 'ascending', 'text'),
    rule('score', 'ascending', 'number'),
  ], { requestID: 2 }))
  assert.equal(again.ok, true)
  assert.equal(reads.count, sortReads)
  const unsorted = { count: 0 }
  resolveClientTabularRequest(sortSource(sortRecords, unsorted), sortRequest([]))
  const sorted = { count: 0 }
  resolveClientTabularRequest(sortSource(sortRecords, sorted), sortRequest([rule('name', 'ascending', 'text')]))
  // One sort value per record on top of the cell reads; the comparator never calls getValue.
  assert.equal(sorted.count - unsorted.count, sortRecords.length)
})

test('Q5: comparator and value-read failures stay typed and a non-finite result is rejected', () => {
  const throwing = sortSource(sortRecords, { count: 0 }, { text: () => { throw new Error('boom') } })
  const thrown = resolveClientTabularRequest(throwing, sortRequest([rule('name', 'ascending', 'text')]))
  assert.equal(thrown.ok, false)
  assert.equal(thrown.error.code, 'source-policy-failed')
  const nan = sortSource(sortRecords, { count: 0 }, { text: () => Number.NaN })
  assert.equal(resolveClientTabularRequest(nan, sortRequest([rule('name', 'ascending', 'text')])).error.code, 'source-policy-failed')
  const unreadable = createClientTabularSource({
    records: sortRecords,
    columnSchema: { revision: 0, columns: [{ id: 'name' }], headers: [] },
    getRowID: (record) => record.id,
    getValue: () => { throw new Error('unreadable') },
    policies: { comparators: createTabularComparators() },
  })
  assert.equal(resolveClientTabularRequest(unreadable, sortRequest([rule('name', 'ascending', 'text')])).error.code, 'source-policy-failed')
  const missing = resolveClientTabularRequest(sortSource(sortRecords), sortRequest([rule('name', 'ascending', 'unknown')]))
  assert.equal(missing.error.code, 'missing-policy-key')
})

test('Q5: a repeating first sort descriptor compares its distinct values, not every record pair', () => {
  // 4,000 records over five distinct names and nulls; -0 and 0 stay apart for a comparator that tells them apart.
  const names = ['b', null, 'a', 'c', 'a', 'b', 0, -0]
  const records = Array.from({ length: 4_000 }, (_, index) => ({ id: `r${index}`, name: names[index % names.length], score: (index * 7) % 11 }))
  const order = { a: 1, b: 2, c: 3 }
  const key = (value) => typeof value === 'number' ? (Object.is(value, -0) ? 4 : 5) : order[value]
  let calls = 0
  const comparators = { ...createTabularComparators({ locale: 'en' }), probe: (left, right) => { calls += 1; return key(left) - key(right) } }
  const source = sortSource(records, { count: 0 }, comparators)
  const request = sortRequest([rule('name', 'descending', 'probe'), rule('score', 'ascending', 'number')], {
    access: { kind: 'page', page: 1, itemsPerPage: records.length },
  })
  const response = resolveClientTabularRequest(source, request)
  assert.equal(response.ok, true)
  // A pairwise reference: nulls last whatever the direction, names descending, scores ascending, then input order.
  const expected = records.map((record, index) => ({ record, index })).sort((left, right) => {
    const leftNull = left.record.name === null
    if (leftNull !== (right.record.name === null)) return leftNull ? 1 : -1
    return (leftNull ? 0 : key(right.record.name) - key(left.record.name))
      || left.record.score - right.record.score
      || left.index - right.index
  }).map(({ record }) => record.id)
  assert.deepEqual(ids(response), expected)
  // Five distinct values: a sort of five plus four neighbor checks, far below one call per record.
  assert.ok(calls > 0 && calls <= 20, `${calls} comparator calls`)

  // A single distinct value held by several records still meets the comparator, as a pairwise sort compares it.
  const same = records.map((record) => ({ ...record, name: 'x' }))
  const throwing = { ...comparators, probe: () => { throw new Error('boom') } }
  assert.equal(resolveClientTabularRequest(sortSource(same, { count: 0 }, throwing), sortRequest([rule('name', 'ascending', 'probe')])).error.code, 'source-policy-failed')
  const absent = records.map((record) => ({ ...record, name: null }))
  assert.equal(resolveClientTabularRequest(sortSource(absent, { count: 0 }, throwing), sortRequest([rule('name', 'ascending', 'probe')])).ok, true)
})

test('Q5: built-in predicates drive a client filter end to end', () => {
  const source = createClientTabularSource({
    records: sortRecords,
    columnSchema: { revision: 0, columns: [{ id: 'name' }, { id: 'score' }], headers: [] },
    getRowID: (record) => record.id,
    getValue,
    policies: { predicates: createTabularPredicates() },
  })
  const response = resolveClientTabularRequest(source, {
    ...sortRequest([]),
    query: {
      sort: [],
      filters: [filter('contains', 'A', 'name'), filter('between', { min: 1, max: 1 }, 'score')].map((descriptor, index) => ({ ...descriptor, id: `f${index}` })),
      groups: [], aggregates: [], pivots: [],
    },
  })
  assert.deepEqual(ids(response), ['e'])
})
