import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createChartModel,
  replaceChartLayer,
  tryApplyChartPatch,
  tryCreateChartModel,
  tryReplaceChartLayer,
  tryReplaceChartModel,
} from '../../.verification-dist/model.js'

const allProfiles = {
  layers: [
    { id: 'points', profile: 'point', data: [{ id: 1, x: 1, y: 2 }] },
    { id: 'ordered', profile: 'ordered-series', data: [{ id: '1', x: 0, y: 3 }, { id: 2, x: 1, y: 4 }] },
    { id: 'segments', profile: 'cartesian-segment', data: [{ id: 'segment', x1: 0, y1: 0, x2: 1, y2: 1 }] },
    { id: 'cells', profile: 'grid-cell', data: [{ id: 'cell', column: 2, row: 3, value: 4 }] },
    { id: 'radial', profile: 'radial-segment', data: [{ id: 'slice', value: 5, innerRadius: 0.25, outerRadius: 1 }] },
  ],
}

function observeDatumReads(data) {
  let reads = 0
  return {
    data: new Proxy(data, {
      get(target, property, receiver) {
        if (typeof property === 'string' && /^(?:0|[1-9]\d*)$/u.test(property)) reads += 1
        return Reflect.get(target, property, receiver)
      },
    }),
    reads: () => reads,
  }
}

function skewedNumericDatum(id, fields) {
  const reads = {}
  const datum = { id }
  for (const [field, first] of Object.entries(fields)) {
    Object.defineProperty(datum, field, {
      enumerable: true,
      get() {
        reads[field] = (reads[field] ?? 0) + 1
        return reads[field] === 1 ? first : Number.NaN
      },
    })
  }
  return { datum, reads }
}

test('CHT-01: model generations and dense indices preserve exact stable identity', () => {
  const state = createChartModel(allProfiles)
  assert.equal(state.generation, 0)
  assert.equal(state.layerCount, 5)
  assert.equal(state.size, 6)
  assert.deepEqual(state.identities.slice(0, 3), [1, '1', 2])
  assert.equal(state.indexOf(1), 0)
  assert.equal(state.indexOf('1'), 1)
  assert.deepEqual(state.layerAt(4), {
    id: 'radial', profile: 'radial-segment', size: 1,
    revisions: { identity: 0, order: 0, value: 0, geometry: 0, aggregate: 0, style: 0 },
  })
  assert.deepEqual(state.toModel(), allProfiles)
  assert.equal(Object.isFrozen(state), true)
  assert.equal(Object.isFrozen(state.identities), true)
})

test('CHT-02: rejected patches leave the original model unchanged', () => {
  const initial = createChartModel({ layers: [{
    id: 'points', profile: 'point', data: [{ id: 1, x: 0, y: 0 }],
  }] })
  const before = initial.toModel()
  const result = tryApplyChartPatch(initial, { operations: [
    { type: 'insert', layerID: 'points', index: 1, data: [{ id: 2, x: 1, y: 1 }] },
    { type: 'insert', layerID: 'points', index: 2, data: [{ id: 1, x: 2, y: 2 }] },
  ] })
  assert.equal(result.ok, false)
  assert.equal(result.error.code, 'chart-datum-duplicate')
  assert.equal(initial.generation, 0)
  assert.deepEqual(initial.toModel(), before)
})

test('a patch of many inserts and removals ends where the same operations end one by one', () => {
  const layer = (id, count) => ({ id, profile: 'point', data: Array.from({ length: count }, (_, index) => ({ id: `${id}-${index}`, x: index, y: index })) })
  let seed = 7
  const next = (limit) => { seed = seed * 16_807 % 2_147_483_647; return seed % limit }
  for (let round = 0; round < 60; round += 1) {
    const initial = createChartModel({ layers: [layer('a', 6), layer('b', 4)] })
    const operations = []
    const sizes = { a: 6, b: 4 }
    let stepped = { ok: true, value: initial }
    for (let count = 0; count < 8; count += 1) {
      const layerID = next(3) === 0 ? 'b' : 'a'
      const kind = next(5)
      const index = next(sizes[layerID] + 1)
      // Now and then an identity that is taken, so that refused patches are compared too.
      const id = next(12) === 0 ? 'a-1' : `new-${round}-${count}`
      const operation = kind < 3 ? { type: 'insert', layerID, index, data: [{ id, x: 1, y: 1 }] }
        : kind === 3 || sizes[layerID] === index ? { type: 'remove', layerID, index: 0, count: Math.min(1, sizes[layerID]) }
          : { type: 'replace', layerID, index, data: [{ id, x: 2, y: 2 }] }
      if (operation.type === 'remove' && operation.count === 0) continue
      if (operation.type === 'insert') sizes[layerID] += 1
      if (operation.type === 'remove') sizes[layerID] -= 1
      operations.push(operation)
      if (stepped.ok) stepped = tryApplyChartPatch(stepped.value, { operations: [operation] })
    }
    const patched = tryApplyChartPatch(initial, { operations })
    assert.equal(patched.ok, stepped.ok, JSON.stringify(operations))
    if (!patched.ok) { assert.equal(patched.error.code, stepped.error.code); continue }
    assert.deepEqual(patched.value.toModel(), stepped.value.toModel())
    assert.deepEqual([...patched.value.identities], [...stepped.value.identities])
  }
})

test('successive inserts of one patch pack their layer once', () => {
  const initial = createChartModel({ layers: [
    { id: 'points', profile: 'point', data: Array.from({ length: 500 }, (_, id) => ({ id, x: id, y: id })) },
    { id: 'other', profile: 'point', data: [{ id: 'other', x: 0, y: 0 }] },
  ] })
  const patched = tryApplyChartPatch(initial, { operations: Array.from({ length: 200 }, (_, index) => (
    { type: 'insert', layerID: 'points', index: 500 + index, data: [{ id: 500 + index, x: index, y: index }] }
  )) }).value
  assert.equal(patched.identities.length, 701)
  assert.equal(patched.diagnostics.rebuiltLayers, 1)
  assert.equal(patched.diagnostics.reusedLayers, 1)
  assert.equal(patched.diagnostics.normalizedDatums, 700)
})

test('a copied model is refused instead of thrown at', () => {
  const copy = { ...createChartModel(allProfiles) }
  for (const result of [
    tryApplyChartPatch(copy, { operations: [{ type: 'remove', layerID: 'points', index: 0, count: 1 }] }),
    tryReplaceChartLayer(copy, allProfiles.layers[0]), tryReplaceChartModel(copy, allProfiles),
  ]) assert.equal(result.error.code, 'chart-model-invalid')
})

test('CHT-09: raw model and patch ceilings reject before datum observation', () => {
  const initial = createChartModel({ layers: [{
    id: 'points', profile: 'point', data: [{ id: 0, x: 0, y: 0 }, { id: 1, x: 1, y: 1 }],
  }] }, { maxLayers: 2, maxDatums: 3 })

  const modelData = observeDatumReads([{ id: 10, x: 10, y: 10 }])
  const modelResult = tryReplaceChartModel(initial, { layers: [
    { id: 'points', profile: 'point', data: modelData.data },
    { id: 'extra', profile: 'point', data: [
      { id: 11, x: 11, y: 11 }, { id: 12, x: 12, y: 12 }, { id: 13, x: 13, y: 13 },
    ] },
  ] })
  assert.equal(modelResult.error.code, 'chart-datum-ceiling-exceeded')
  assert.equal(modelData.reads(), 0)

  const replacementData = observeDatumReads(Array.from(
    { length: 4 },
    (_, id) => ({ id: id + 20, x: id, y: id }),
  ))
  const replacement = tryReplaceChartLayer(initial, {
    id: 'points', profile: 'point', data: replacementData.data,
  })
  assert.equal(replacement.error.code, 'chart-datum-ceiling-exceeded')
  assert.equal(replacementData.reads(), 0)

  const rejectedInsertData = observeDatumReads([
    { id: 30, x: 30, y: 30 }, { id: 31, x: 31, y: 31 },
  ])
  const rejectedPatch = tryApplyChartPatch(initial, { operations: [
    { type: 'insert', layerID: 'points', index: 2, data: rejectedInsertData.data },
    { type: 'remove', layerID: 'points', index: 0, count: 1 },
  ] })
  assert.equal(rejectedPatch.error.code, 'chart-datum-ceiling-exceeded')
  assert.equal(rejectedInsertData.reads(), 0)
  assert.equal(initial.generation, 0)
  assert.deepEqual(initial.identities, [0, 1])

  const acceptedInsertData = observeDatumReads([
    { id: 2, x: 2, y: 2 }, { id: 3, x: 3, y: 3 },
  ])
  const acceptedPatch = tryApplyChartPatch(initial, { operations: [
    { type: 'remove', layerID: 'points', index: 1, count: 1 },
    { type: 'insert', layerID: 'points', index: 1, data: acceptedInsertData.data },
  ] })
  assert.equal(acceptedPatch.ok, true)
  assert.equal(acceptedInsertData.reads(), 2)
  assert.deepEqual(acceptedPatch.value.identities, [0, 2, 3])
})

test('ISSUE-194: raw model preflight consumes one fixed captured layer prefix', () => {
  let layerReads = 0
  let idReads = 0
  let profileReads = 0
  let dataReads = 0
  const acceptedData = [{ id: 'accepted', x: 1, y: 2 }]
  const replacementData = [{ id: 'replacement', x: 3, y: 4 }]
  const acceptedLayer = {}
  Object.defineProperties(acceptedLayer, {
    id: {
      enumerable: true,
      get() {
        idReads += 1
        return 'points'
      },
    },
    profile: {
      enumerable: true,
      get() {
        profileReads += 1
        return 'point'
      },
    },
    data: {
      enumerable: true,
      get() {
        dataReads += 1
        return dataReads === 1 ? acceptedData : replacementData
      },
    },
  })

  const layers = []
  Object.defineProperty(layers, 0, {
    enumerable: true,
    configurable: true,
    get() {
      layerReads += 1
      if (layers.length === 1) {
        layers.push({ id: 'appended', profile: 'point', data: [] })
      }
      return acceptedLayer
    },
  })

  const result = tryCreateChartModel({ layers }, { maxLayers: 1, maxDatums: 1 })
  assert.equal(result.ok, true)
  assert.equal(layerReads, 1)
  assert.deepEqual([idReads, profileReads, dataReads], [1, 1, 1])
  assert.equal(layers.length, 2)
  assert.equal(result.value.layerCount, 1)
  assert.deepEqual(result.value.identities, ['accepted'])
  assert.deepEqual(result.value.toModel().layers, [{
    id: 'points', profile: 'point', data: acceptedData,
  }])

  let overCeilingLayerReads = 0
  const overCeiling = []
  for (const [index, id] of ['first', 'second'].entries()) {
    Object.defineProperty(overCeiling, index, {
      enumerable: true,
      configurable: true,
      get() {
        overCeilingLayerReads += 1
        return { id, profile: 'point', data: [] }
      },
    })
  }
  const rejected = tryCreateChartModel({ layers: overCeiling }, { maxLayers: 1, maxDatums: 1 })
  assert.equal(rejected.ok, false)
  assert.equal(rejected.error.code, 'chart-layer-ceiling-exceeded')
  assert.equal(overCeilingLayerReads, 0)
})

test('numeric datum fields are captured once before validation and packing', () => {
  const cases = [
    ['point', { x: 1, y: 2 }],
    ['ordered-series', { x: 1, y: 2 }],
    ['cartesian-segment', { x1: 0, y1: 1, x2: 2, y2: 3 }],
    ['grid-cell', { column: 2, row: 3, value: 4 }],
    ['radial-segment', { value: 5, innerRadius: 0.25, outerRadius: 1 }],
  ]
  for (const [profile, fields] of cases) {
    const observed = skewedNumericDatum(`datum-${profile}`, fields)
    const result = tryCreateChartModel({ layers: [{ id: profile, profile, data: [observed.datum] }] })
    assert.equal(result.ok, true)
    assert.deepEqual(observed.reads, Object.fromEntries(Object.keys(fields).map((field) => [field, 1])))
    assert.deepEqual(result.value.toModel().layers[0].data[0], { id: `datum-${profile}`, ...fields })
  }
})

test('model, layer, and patch replacement share capture-once datum packing', () => {
  const initial = createChartModel({ layers: [{
    id: 'points', profile: 'point', data: [{ id: 'a', x: 0, y: 0 }],
  }] })
  const replacementModel = skewedNumericDatum('a', { x: 3, y: 4 })
  const replacedModel = tryReplaceChartModel(initial, { layers: [{
    id: 'points', profile: 'point', data: [replacementModel.datum],
  }] })
  assert.equal(replacedModel.ok, true)
  assert.deepEqual(replacementModel.reads, { x: 1, y: 1 })
  assert.deepEqual(replacedModel.value.toModel().layers[0].data[0], { id: 'a', x: 3, y: 4 })

  const replacementLayer = skewedNumericDatum('a', { x: 5, y: 6 })
  const replacedLayer = tryReplaceChartLayer(initial, {
    id: 'points', profile: 'point', data: [replacementLayer.datum],
  })
  assert.equal(replacedLayer.ok, true)
  assert.deepEqual(replacementLayer.reads, { x: 1, y: 1 })
  assert.deepEqual(replacedLayer.value.toModel().layers[0].data[0], { id: 'a', x: 5, y: 6 })

  const patchDatum = skewedNumericDatum('a', { x: 7, y: 8 })
  const patched = tryApplyChartPatch(initial, { operations: [{
    type: 'replace', layerID: 'points', index: 0, data: [patchDatum.datum],
  }] })
  assert.equal(patched.ok, true)
  assert.equal(patched.value.generation, 1)
  assert.deepEqual(patchDatum.reads, { x: 1, y: 1 })
  assert.deepEqual(patched.value.toModel().layers[0].data[0], { id: 'a', x: 7, y: 8 })
})

test('large valid inserts remain total without variadic argument expansion', () => {
  const insertCount = 130_000
  const inserted = Array.from({ length: insertCount }, (_, offset) => ({
    id: offset + 1,
    x: offset + 1,
    y: offset + 1,
  }))
  const initial = createChartModel({ layers: [{
    id: 'points', profile: 'point', data: [{ id: 0, x: 0, y: 0 }],
  }] }, { maxDatums: insertCount + 1 })
  let result
  assert.doesNotThrow(() => {
    result = tryApplyChartPatch(initial, { operations: [{
      type: 'insert', layerID: 'points', index: 1, data: inserted,
    }] })
  })
  assert.equal(result.ok, true)
  assert.equal(result.value.size, insertCount + 1)
  assert.equal(result.value.identityAt(insertCount), insertCount)
})

test('reuses unchanged layer owners and bounds changed-layer normalization', () => {
  const initial = createChartModel(allProfiles)
  const next = replaceChartLayer(initial, {
    id: 'points', profile: 'point', data: [{ id: 1, x: 10, y: 20 }],
  })
  assert.equal(next.generation, 1)
  assert.equal(next.diagnostics.normalizedLayers, 1)
  assert.equal(next.diagnostics.normalizedDatums, 1)
  assert.equal(next.diagnostics.reusedLayers, 4)
  assert.deepEqual(next.layerAt(0).revisions, {
    identity: 0, order: 0, value: 1, geometry: 1, aggregate: 1, style: 0,
  })
  assert.deepEqual(next.layerAt(1).revisions, initial.layerAt(1).revisions)
})

test('enforces identity, profile, datum, order, and resource invariants', () => {
  assert.equal(tryCreateChartModel({ layers: [{ id: 'x', profile: 'point', data: [
    { id: 1, x: 0, y: 0 }, { id: 1, x: 1, y: 1 },
  ] }] }).error.code, 'chart-datum-duplicate')
  assert.equal(tryCreateChartModel({ layers: [{ id: 'x', profile: 'ordered-series', data: [
    { id: 1, x: 2, y: 0 }, { id: 2, x: 1, y: 1 },
  ] }] }).error.code, 'chart-datum-invalid')
  assert.equal(tryCreateChartModel({ layers: [{ id: 'x', profile: 'point', data: [
    { id: 1, x: Number.NaN, y: 0 },
  ] }] }).error.code, 'chart-datum-invalid')
  assert.equal(tryCreateChartModel(allProfiles, { maxLayers: 4 }).error.code, 'chart-layer-ceiling-exceeded')
  assert.equal(tryCreateChartModel(allProfiles, { maxDatums: 5 }).error.code, 'chart-datum-ceiling-exceeded')
})

test('patch and replacement generations reject stale writes and preserve no-ops', () => {
  const initial = createChartModel({ layers: [{ id: 'points', profile: 'point', data: [{ id: 1, x: 0, y: 0 }] }] })
  assert.equal(tryApplyChartPatch(initial, { operations: [] }).value, initial)
  assert.equal(tryReplaceChartModel(initial, initial.toModel()).value, initial)

  const inserted = tryApplyChartPatch(initial, {
    expectedGeneration: 0,
    operations: [{ type: 'insert', layerID: 'points', index: 1, data: [{ id: '2', x: 1, y: 1 }] }],
  }).value
  assert.equal(inserted.generation, 1)
  assert.deepEqual(inserted.identities, [1, '2'])
  assert.equal(tryApplyChartPatch(inserted, { expectedGeneration: 0, operations: [] }).error.code, 'chart-stale-generation')

  const replaced = tryApplyChartPatch(inserted, {
    operations: [{ type: 'replace', layerID: 'points', index: 1, data: [{ id: '2', x: 2, y: 3 }] }],
  }).value
  assert.equal(replaced.generation, 2)
  assert.equal(replaced.toModel().layers[0].data[1].y, 3)
  assert.equal(replaced.diagnostics.normalizedDatums, 1)
  assert.equal(replaced.diagnostics.repairedLayers, 1)
  assert.equal(replaced.diagnostics.copiedValueBlocks, 1)
  assert.ok(replaced.diagnostics.repairedIndexEntries > 0)

  const removed = tryApplyChartPatch(replaced, {
    operations: [{ type: 'remove', layerID: 'points', index: 0, count: 1 }],
  }).value
  assert.deepEqual(removed.identities, ['2'])
})
