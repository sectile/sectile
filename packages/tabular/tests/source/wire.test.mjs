import assert from 'node:assert/strict'
import test from 'node:test'
import { createTabularComparators, createTabularPredicates } from '../../.verification-dist/policies.js'
import {
  createClientTabularSource,
  parseTabularWireRequest,
  resolveClientTabularRequest,
  toTabularWireRequest,
  validateTabularQuery,
} from '../../.verification-dist/source/source.js'

const records = Object.freeze(Array.from({ length: 12 }, (_, index) => Object.freeze({
  id: `r${index}`,
  name: `item ${12 - index}`,
  team: index % 3 === 0 ? 'A' : 'B',
  score: index % 4,
})))
const columnSchema = Object.freeze({
  revision: 0,
  columns: Object.freeze([
    Object.freeze({ id: 'name', capabilities: Object.freeze(['sort', 'filter']) }),
    Object.freeze({ id: 'team', capabilities: Object.freeze(['filter']) }),
    Object.freeze({ id: 'score', capabilities: Object.freeze(['sort']) }),
  ]),
  headers: Object.freeze([]),
})

function createSource() {
  return createClientTabularSource({
    records,
    columnSchema,
    getRowID: (record) => record.id,
    getValue: (record, columnID) => record[columnID],
    policies: { predicates: createTabularPredicates(), comparators: createTabularComparators() },
  })
}

function request(overrides = {}) {
  return {
    protocolVersion: 1,
    requestID: 1,
    sourceGeneration: 0,
    queryRevision: 1,
    expansionRevision: 0,
    columnSchemaRevision: 0,
    query: {
      sort: [{ id: 's', columnID: 'name', comparator: 'text', direction: 'ascending' }],
      filters: [{ id: 'f', scope: 'column', columnID: 'team', predicate: 'equals', value: 'B', enabled: true }],
      groups: [],
      aggregates: [],
      pivots: [],
    },
    expansion: [],
    access: { kind: 'page', page: 2, itemsPerPage: 3, cursor: 'opaque' },
    ...overrides,
  }
}

test('a request survives the wire as equal text and the same request', () => {
  const original = request()
  const wire = toTabularWireRequest(original)
  const text = JSON.stringify(wire)
  assert.equal(text, JSON.stringify(toTabularWireRequest(structuredClone(original))))
  const parsed = parseTabularWireRequest(JSON.parse(text))
  assert.equal(parsed.ok, true, JSON.stringify(parsed))
  assert.deepEqual(parsed.value.access, original.access)
  assert.notEqual(wire.query, original.query)
  // Parsing fills defaults and fixes the key order, so the canonical text no longer depends on how the caller wrote it.
  const canonical = JSON.stringify(toTabularWireRequest(parsed.value))
  const reordered = parseTabularWireRequest({ ...JSON.parse(text), access: { cursor: 'opaque', itemsPerPage: 3, page: 2, kind: 'page' } })
  assert.equal(reordered.ok, true)
  assert.equal(JSON.stringify(toTabularWireRequest(reordered.value)), canonical)
  assert.equal(JSON.stringify(toTabularWireRequest(parseTabularWireRequest(JSON.parse(canonical)).value)), canonical)
})

test('a server resolving the parsed wire request answers exactly as the client source does', () => {
  for (const access of [
    { kind: 'page', page: 1, itemsPerPage: 3, cursor: null },
    { kind: 'window', start: 2, count: 4 },
  ]) {
    const original = request({ access })
    const direct = resolveClientTabularRequest(createSource(), original)
    const parsed = parseTabularWireRequest(JSON.parse(JSON.stringify(toTabularWireRequest(original))))
    assert.equal(parsed.ok, true)
    const served = resolveClientTabularRequest(createSource(), parsed.value)
    assert.equal(direct.ok, true, JSON.stringify(direct))
    assert.equal(served.ok, true, JSON.stringify(served))
    assert.deepEqual(served.value.rows.map((row) => row.id), direct.value.rows.map((row) => row.id))
    assert.deepEqual(served.value.visibleRowCount, direct.value.visibleRowCount)
    assert.deepEqual(served.value.access, direct.value.access)
  }
})

test('parsing applies the server limits and rejects malformed shapes', () => {
  const tooMany = parseTabularWireRequest(request({ access: { kind: 'window', start: 0, count: 500 } }), { maxRows: 100 })
  assert.equal(tooMany.ok, false)
  assert.equal(parseTabularWireRequest({ ...request(), protocolVersion: 2 }).ok, false)
  assert.equal(parseTabularWireRequest(null).ok, false)
  assert.equal(parseTabularWireRequest(request({ access: { kind: 'page', page: 1, itemsPerPage: 3, cursor: 7 } })).ok, false)
})

test('query validation checks columns and capabilities the way the controller does', () => {
  const valid = validateTabularQuery(request().query, columnSchema)
  assert.equal(valid.ok, true, JSON.stringify(valid))
  const missingColumn = validateTabularQuery({ ...request().query, sort: [{ id: 's', columnID: 'nope', comparator: 'text', direction: 'ascending' }] }, columnSchema)
  assert.equal(missingColumn.ok, false)
  const lacksCapability = validateTabularQuery({
    ...request().query,
    sort: [{ id: 's', columnID: 'team', comparator: 'text', direction: 'ascending' }],
  }, columnSchema)
  assert.equal(lacksCapability.ok, false)
  assert.equal(lacksCapability.error.code, 'missing-column-capability')
})
