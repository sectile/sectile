import assert from 'node:assert/strict';
import test from 'node:test';
import { createClientTabularSource, resolveClientTabularRequest } from '../../.verification-dist/source/source.js';
import { createClientWindowReader, createContextParentIndexes } from '../../.verification-dist/source/source.view.js';

const records = [
  { id: 'r1', name: 'Beta', team: 'A', score: 2 },
  { id: 'r2', name: 'Alpha', team: 'B', score: 4 },
  { id: 'r3', name: 'Gamma', team: 'A', score: 3 },
];
const schema = {
  revision: 0,
  columns: [{ id: 'name' }, { id: 'team' }, { id: 'score' }],
  headers: [],
};

function makeSource(groupID = (record, _descriptor, depth) => `${depth}:team:${record.team}`) {
  return createClientTabularSource({
    records,
    columnSchema: schema,
    getRowID: (record) => record.id,
    getValue: (record, columnID) => record[columnID],
    policies: {
      predicates: {
        none: () => false,
      },
      comparators: {
        text: (left, right, descriptor, getValue) => String(getValue(left, descriptor.columnID)).localeCompare(String(getValue(right, descriptor.columnID))),
      },
      grouping: {
        team: (record, descriptor, depth, getValue) => ({
          groupID: groupID(record, descriptor, depth),
          label: getValue(record, descriptor.columnID),
        }),
      },
      aggregation: {
        sum: (groupRecords, descriptor, getValue) => groupRecords.reduce((total, record) => total + getValue(record, descriptor.columnID), 0),
      },
    },
  });
}

function request(expansion = []) {
  return {
    protocolVersion: 1,
    requestID: 1,
    sourceGeneration: 0,
    queryRevision: 1,
    expansionRevision: expansion.length,
    query: {
      sort: [{ id: 'by-name', columnID: 'name', direction: 'ascending', comparator: 'text' }],
      filters: [],
      groups: [{ id: 'by-team', columnID: 'team', policy: 'team' }],
      aggregates: [{ id: 'sum-score', columnID: 'score', policy: 'sum' }],
      pivots: [],
    },
    expansion,
    access: { kind: 'page', page: 1, itemsPerPage: 25 },
    columnSchemaRevision: 0,
  };
}

test('TAB-ADV-01: groups follow first-seen stable sorted order and aggregate filtered descendants', () => {
  const result = resolveClientTabularRequest(makeSource(), request());
  assert.equal(result.ok, true);
  assert.deepEqual(result.value.rows.map((row) => row.id), ['0:team:B', '0:team:A']);
  assert.deepEqual(result.value.rows.map((row) => row.cells.score), [4, 5]);
  assert.deepEqual(result.value.visibleRowCount, { kind: 'known', value: 2 });
  assert.deepEqual(result.value.matchingLeafCount, { kind: 'known', value: 3 });
});

test('TAB-ADV-02: expansion inserts ordered leaf rows without changing matching leaf count', () => {
  const result = resolveClientTabularRequest(makeSource(), request(['0:team:A']));
  assert.equal(result.ok, true);
  assert.deepEqual(result.value.rows.map((row) => row.id), ['0:team:B', '0:team:A', 'r1', 'r3']);
  assert.deepEqual(result.value.rows.map((row) => row.kind), ['group', 'group', 'leaf', 'leaf']);
  assert.deepEqual(result.value.visibleRowCount, { kind: 'known', value: 4 });
  assert.deepEqual(result.value.matchingLeafCount, { kind: 'known', value: 3 });
});

test('range materialization builds only requested group values and preserves context ancestors', () => {
  const input = Array.from({ length: 100 }, (_, index) => ({
    id: String(index), team: index < 50 ? 'A' : 'B', score: index, name: `Row ${index}`,
  }));
  const aggregates = [];
  const values = [];
  const local = createClientTabularSource({
    records: input,
    columnSchema: schema,
    cellMaterialization: 'access-range',
    getRowID: record => record.id,
    getValue: (record, column) => { values.push(record.id); return record[column]; },
    policies: {
      grouping: { team: record => ({ groupID: record.team, label: record.team }) },
      aggregation: {
        sum: records => {
          aggregates.push(records[0].team);
          return records.reduce((total, record) => total + record.score, 0);
        },
      },
    },
  });
  const initial = request(['B']);
  const page = {
    ...initial, query: { ...initial.query, sort: [] },
    access: { kind: 'page', page: 1, itemsPerPage: 1 },
  };
  const early = local.resolve(page);
  assert.equal(early.ok, true);
  assert.deepEqual(early.value.rows.map(row => row.id), ['A']);
  assert.equal(early.value.visibleRowCount.value, 52);
  assert.equal(early.value.matchingLeafCount.value, 100);
  assert.deepEqual(aggregates, ['A']);
  assert.deepEqual(values, []);

  const late = { ...page, access: { kind: 'window', start: 50, count: 1 } };
  const result = local.resolve(late);
  assert.equal(result.ok, true);
  assert.deepEqual(result.value.rows.map(row => [row.id, row.contextOnly ?? false]), [['B', true], ['98', false]]);
  assert.equal(result.value.rows[0].cells.score, 3725);
  assert.deepEqual(aggregates, ['A', 'B']);
  assert.deepEqual(values, ['98', '98', '98']);
  assert.equal(local.resolve(late).value.rows, result.value.rows);
  const next = local.resolve({ ...late, access: { ...late.access, start: 51 } });
  assert.deepEqual(next.value.rows.map(row => row.id), ['B', '99']);
  assert.deepEqual(aggregates, ['A', 'B']);
  assert.deepEqual(values, ['98', '98', '98', '99', '99', '99']);
});

test('TAB-ADV-03: synthetic group identities cannot collide with records or another path', () => {
  const collision = resolveClientTabularRequest(makeSource(() => 'r1'), request());
  assert.equal(collision.ok, false);
  assert.equal(collision.error.code, 'duplicate-identity');

  const unknownExpansion = resolveClientTabularRequest(makeSource(), request(['missing-group']));
  assert.equal(unknownExpansion.ok, false);
  assert.equal(unknownExpansion.error.code, 'response-envelope-mismatch');
});

test('TAB-ADV-04: aggregate and group policies are required and failures stay atomic', () => {
  const missing = createClientTabularSource({
    records,
    columnSchema: schema,
    getRowID: (record) => record.id,
    getValue: (record, columnID) => record[columnID],
  });
  const result = resolveClientTabularRequest(missing, request());
  assert.equal(result.ok, false);
  assert.equal(result.error.code, 'missing-policy-key');
});

test('TAB-ADV-05: pivot columns keep policy order, stable IDs, and read-only aggregate cells', () => {
  const pivotRecords = [
    { id: 'r1', name: 'Beta', team: 'A', score: 2, quarter: 'Q2' },
    { id: 'r2', name: 'Alpha', team: 'B', score: 4, quarter: 'Q1' },
    { id: 'r3', name: 'Gamma', team: 'A', score: 3, quarter: 'Q1' },
  ];
  const pivotOptions = {
    records: pivotRecords,
    columnSchema: {
      revision: 0,
      columns: [...schema.columns, { id: 'quarter' }],
      headers: [],
    },
    getRowID: (record) => record.id,
    getValue: (record, columnID) => record[columnID],
    policies: {
      comparators: {
        text: (left, right, descriptor, getValue) => String(getValue(left, descriptor.columnID)).localeCompare(String(getValue(right, descriptor.columnID))),
      },
      grouping: {
        team: (record) => ({ groupID: `team:${record.team}`, label: record.team }),
      },
      aggregation: {
        sum: (groupRecords, descriptor, getValue) => groupRecords.reduce((total, record) => total + getValue(record, descriptor.columnID), 0),
      },
      pivot: {
        quarter: (sourceRecords) => [...new Set(sourceRecords.map((record) => record.quarter))].map((quarter) => ({
          column: { id: `pivot:${quarter}:sum`, capabilities: [] },
          header: { kind: 'column', id: `header:${quarter}:sum`, columnID: `pivot:${quarter}:sum`, label: quarter },
          aggregateID: 'sum-score',
          matches: (record) => record.quarter === quarter,
        })),
      },
    },
  };
  const pivotSource = createClientTabularSource(pivotOptions);
  const pivotRequest = {
    ...request(),
    queryRevision: 2,
    query: {
      ...request().query,
      groups: [{ id: 'by-team', columnID: 'team', policy: 'team' }],
      aggregates: [{ id: 'sum-score', columnID: 'score', policy: 'sum' }],
      pivots: [{ id: 'by-quarter', columnID: 'quarter', valuePolicy: 'quarter', aggregateIDs: ['sum-score'] }],
    },
  };
  const result = resolveClientTabularRequest(pivotSource, pivotRequest);
  assert.equal(result.ok, true);
  assert.deepEqual(result.value.columnSchema.columns.map((column) => column.id), [
    'name', 'team', 'score', 'quarter', 'pivot:Q1:sum', 'pivot:Q2:sum',
  ]);
  assert.deepEqual(result.value.rows.map((row) => [row.id, row.cells['pivot:Q1:sum'], row.cells['pivot:Q2:sum']]), [
    ['team:B', 4, 0],
    ['team:A', 3, 2],
  ]);
  assert.deepEqual(result.value.columnSchema.columns.slice(-2).map((column) => column.capabilities), [[], []]);
  const bounded = createClientTabularSource({ ...pivotOptions, cellMaterialization: 'access-range' });
  assert.deepEqual(resolveClientTabularRequest(bounded, pivotRequest), result);
});

test('TAB-ADV-06: sliced descendants retain context-only ancestors outside the access range', () => {
  const nestedRequest = {
    ...request(['0:team:A', '1:team:A']),
    queryRevision: 2,
    expansionRevision: 2,
    query: {
      ...request().query,
      groups: [
        { id: 'by-team', columnID: 'team', policy: 'team' },
        { id: 'by-team-again', columnID: 'team', policy: 'team' },
      ],
    },
    access: { kind: 'window', start: 3, count: 1 },
  };
  const result = resolveClientTabularRequest(makeSource(), nestedRequest);
  assert.equal(result.ok, true);
  assert.deepEqual(result.value.rows.map(({ id, contextOnly }) => [id, contextOnly ?? false]), [
    ['0:team:A', true],
    ['1:team:A', true],
    ['r1', false],
  ]);
  assert.deepEqual(result.value.rows.slice(0, 2).map(({ kind }) => kind), ['group', 'group']);
  assert.deepEqual(result.value.visibleRowCount, { kind: 'known', value: 5 });
});

test('ISSUE-050: warm window slicing reads only output rows and retained ancestors', () => {
  const flat = Array.from({ length: 10_000 }, (_, index) => ({ kind: 'leaf', id: `row-${index}`, cells: {} }));
  let flatReads = 0;
  const observedFlat = new Proxy(flat, {
    get(target, key, receiver) {
      if (typeof key === 'string' && /^\d+$/u.test(key)) flatReads += 1;
      return Reflect.get(target, key, receiver);
    },
  });
  const flatWindow = createClientWindowReader(observedFlat, null)(9_990, 10_000);
  assert.equal(flatWindow.ok, true);
  const flatSlice = flatWindow.value;
  assert.equal(flatSlice.length, 10);
  assert.ok(flatReads <= 10, `late flat window read ${flatReads} rows`);

  const nested = [
    { kind: 'group', id: 'g0', parentGroupID: null, depth: 0, expanded: true, cells: {} },
    { kind: 'group', id: 'g1', parentGroupID: 'g0', depth: 1, expanded: true, cells: {} },
    ...Array.from({ length: 9_998 }, (_, index) => ({ kind: 'leaf', id: `leaf-${index}`, cells: {} })),
  ];
  const parents = createContextParentIndexes(nested);
  let nestedReads = 0;
  const observedNested = new Proxy(nested, {
    get(target, key, receiver) {
      if (typeof key === 'string' && /^\d+$/u.test(key)) nestedReads += 1;
      return Reflect.get(target, key, receiver);
    },
  });
  const nestedWindow = createClientWindowReader(observedNested, parents)(9_999, 10_000);
  assert.equal(nestedWindow.ok, true);
  const nestedSlice = nestedWindow.value;
  assert.deepEqual(nestedSlice.map(({ id, contextOnly }) => [id, contextOnly ?? false]), [
    ['g0', true], ['g1', true], ['leaf-9997', false],
  ]);
  assert.ok(nestedReads <= 3, `late nested window read ${nestedReads} rows`);
});

test('ISSUE-053: grouped expansion enforces the row budget before leaf materialization', () => {
  const largeRecords = Array.from({ length: 1_000 }, (_, index) => ({ id: `row-${index}`, value: index }));
  let valueReads = 0;
  const boundedSource = createClientTabularSource({
    records: largeRecords,
    columnSchema: { revision: 0, columns: [{ id: 'value' }], headers: [] },
    getRowID: (record) => record.id,
    getValue: (record) => { valueReads += 1; return record.value; },
    policies: {
      grouping: {
        all: () => ({ groupID: 'group:all', label: 'all' }),
      },
    },
    limits: { maxRows: 1, maxScanRecords: 1_000 },
  });
  const expanded = resolveClientTabularRequest(boundedSource, {
    protocolVersion: 1,
    requestID: 1,
    sourceGeneration: 0,
    queryRevision: 1,
    expansionRevision: 1,
    query: {
      sort: [], filters: [],
      groups: [{ id: 'all', columnID: 'value', policy: 'all' }],
      aggregates: [], pivots: [],
    },
    expansion: ['group:all'],
    access: { kind: 'window', start: 0, count: 1 },
    columnSchemaRevision: 0,
  });
  assert.equal(expanded.ok, false);
  assert.equal(expanded.error.code, 'row-ceiling-exceeded');
  assert.equal(valueReads, 0);

  const collapsed = resolveClientTabularRequest(boundedSource, {
    protocolVersion: 1,
    requestID: 2,
    sourceGeneration: 0,
    queryRevision: 1,
    expansionRevision: 2,
    query: {
      sort: [], filters: [],
      groups: [{ id: 'all', columnID: 'value', policy: 'all' }],
      aggregates: [], pivots: [],
    },
    expansion: [],
    access: { kind: 'window', start: 0, count: 1 },
    columnSchemaRevision: 0,
  });
  assert.equal(collapsed.ok, true);
  assert.equal(valueReads, 0);
  assert.deepEqual(collapsed.value.rows.map((row) => row.id), ['group:all']);
});

test('TAB-ADV-07: client grouping does not fabricate empty groups after filtering', () => {
  const emptyRequest = {
    ...request(),
    queryRevision: 2,
    query: {
      ...request().query,
      filters: [{ id: 'none', scope: 'global', predicate: 'none', value: null }],
    },
  };
  const result = resolveClientTabularRequest(makeSource(), emptyRequest);
  assert.equal(result.ok, true);
  assert.deepEqual(result.value.rows, []);
  assert.deepEqual(result.value.matchingLeafCount, { kind: 'known', value: 0 });
  assert.deepEqual(result.value.visibleRowCount, { kind: 'known', value: 0 });
});
