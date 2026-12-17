import assert from 'node:assert/strict'
import test from 'node:test'
import { createChartDefinition } from '../../.verification-dist/definition.js'
import { createChartModel } from '../../.verification-dist/model.js'
import { createChartProjection } from '../../.verification-dist/projection.js'
import {
  createChartAxisBands,
  hitTestChartProjection,
  queryChartColumn,
  inspectChartProjectionHitTest,
  prepareChartProjectionQueries,
  tryHitTestChartProjection,
} from '../../.verification-dist/query.js'

function project(layers) {
  return createChartProjection(createChartModel({ layers }), { viewport: { width: 100, height: 100 } })
}

function projectDefinition(coordinate, layers, viewport = { width: 240, height: 160 }) {
  return createChartProjection(createChartDefinition({ coordinate, layers }), { viewport })
}

test('hit coordinates are captured once and unreadable coordinates return typed errors', () => {
  const projection = project([{ id: 'p', profile: 'point', data: [
    { id: 'origin', x: 0, y: 0 }, { id: 'far', x: 10, y: 10 },
  ] }])
  let xReads = 0
  let yReads = 0
  const result = tryHitTestChartProjection(projection, {
    get x() { xReads += 1; return xReads === 1 ? 0 : 100 },
    get y() { yReads += 1; return yReads === 1 ? 100 : 0 },
    radius: 1,
  })
  assert.equal(result.ok, true)
  assert.equal(result.value[0].id, 'origin')
  assert.equal(xReads, 1)
  assert.equal(yReads, 1)
  assert.equal(tryHitTestChartProjection(projection, { get x() { throw new Error('unreadable') }, y: 0 }).ok, false)
})

test('packed query index resolves points, line segments, rectangles, cells, and arcs', () => {
  const cases = [
    [project([{ id: 'p', profile: 'point', data: [{ id: 1, x: 0, y: 0 }, { id: 2, x: 10, y: 10 }] }]), { x: 1, y: 99 }, 1],
    [project([{ id: 'l', profile: 'ordered-series', data: [{ id: 1, x: 0, y: 0 }, { id: 2, x: 10, y: 10 }] }]), { x: 75, y: 25 }, 2],
    [project([{ id: 'r', profile: 'cartesian-segment', data: [{ id: 1, x1: 0, y1: 0, x2: 10, y2: 10 }] }]), { x: 50, y: 50 }, 1],
    [project([{ id: 'c', profile: 'grid-cell', data: [{ id: 1, column: 0, row: 0, value: 5 }] }]), { x: 50, y: 50 }, 1],
    [project([{ id: 'a', profile: 'radial-segment', data: [{ id: 1, value: 1 }] }]), { x: 90, y: 50 }, 1],
  ]
  for (const [projection, coordinate, expected] of cases) {
    assert.equal(hitTestChartProjection(projection, { ...coordinate, radius: 4 })[0].id, expected)
  }
})

test('hit ordering prefers distance then visually later layers', () => {
  const projection = project([
    { id: 'back', profile: 'point', data: [{ id: 1, x: 0, y: 0 }, { id: 2, x: 1, y: 1 }] },
    { id: 'front', profile: 'point', data: [{ id: '1', x: 0, y: 0 }, { id: '2', x: 1, y: 1 }] },
  ])
  const hits = hitTestChartProjection(projection, { x: 0, y: 100, radius: 1, maximumHits: 2 })
  assert.deepEqual(hits.map((hit) => hit.id), ['1', 1])
})

test('maximumHits bounds dense exact-hit retention across cardinalities', () => {
  for (const size of [1_000, 4_000, 16_000, 64_000, 128_000]) {
    const data = Array.from({ length: size }, (_, id) => ({ id, x: 0, y: 0 }))
    const projection = createChartProjection(
      createChartModel({ layers: [{ id: 'points', profile: 'point', data }] }, { maxDatums: size }),
      { viewport: { width: 100, height: 100 }, maximumRepresentatives: size },
    )
    prepareChartProjectionQueries(projection)
    const batch = projection.batches[0]
    const inspected = inspectChartProjectionHitTest(projection, {
      x: batch.positions[0],
      y: batch.positions[1],
      radius: 0,
      maximumHits: 1,
    })
    assert.equal(inspected.diagnostics.testedPrimitives, size)
    assert.equal(inspected.diagnostics.retainedCandidates, 1)
    assert.equal(inspected.hits.length, 1)
    assert.equal(inspected.hits[0].id, 0)
  }

  const data = Array.from({ length: 1_024 }, (_, id) => ({ id, x: 0, y: 0 }))
  const projection = createChartProjection(
    createChartModel({ layers: [{ id: 'points', profile: 'point', data }] }, { maxDatums: data.length }),
    { viewport: { width: 100, height: 100 }, maximumRepresentatives: data.length },
  )
  const batch = projection.batches[0]
  const inspected = inspectChartProjectionHitTest(projection, {
    x: batch.positions[0],
    y: batch.positions[1],
    radius: 0,
    maximumHits: 7,
  })
  assert.equal(inspected.diagnostics.retainedCandidates, 7)
  assert.deepEqual(inspected.hits.map((hit) => hit.id), [0, 1, 2, 3, 4, 5, 6])
})

test('ranked ties retain only requested line and bar candidates', () => {
  const lineSize = 2_048
  const lineData = Array.from({ length: lineSize }, (_, id) => ({ id, x: 0, y: id }))
  const line = createChartProjection(
    createChartModel({ layers: [{ id: 'line', profile: 'ordered-series', data: lineData }] }, { maxDatums: lineSize }),
    { viewport: { width: 100, height: 100 }, maximumRepresentatives: lineSize },
  )
  prepareChartProjectionQueries(line)
  const lineBatch = line.batches[0]
  const target = lineSize >>> 1
  const lineInspection = inspectChartProjectionHitTest(line, {
    x: lineBatch.positions[target * 2],
    y: lineBatch.positions[target * 2 + 1],
    maximumHits: 1,
  })
  assert.equal(lineInspection.diagnostics.testedPrimitives, lineSize)
  assert.equal(lineInspection.diagnostics.retainedCandidates, 1)
  assert.equal(lineInspection.hits[0].id, target)

  const barCount = 1_024
  const bars = projectDefinition({ kind: 'cartesian', axes: [
    { id: 'category', orientation: 'x', scale: 'categorical', field: 'category' },
    { id: 'value', orientation: 'y', scale: 'linear', field: 'value' },
  ] }, [{ id: 'bars', kind: 'bar', xAxis: 'category', yAxis: 'value', data: [
    ...Array.from({ length: barCount }, (_, id) => ({ id: `a-${id}`, category: 'A', value: 1 })),
    { id: 'b', category: 'B', value: 100 },
  ] }])
  prepareChartProjectionQueries(bars)
  const barBatch = bars.batches[0]
  const barInspection = inspectChartProjectionHitTest(bars, {
    x: barBatch.rectangles[0] + barBatch.rectangles[2] / 2,
    y: bars.layout.plot.y,
    maximumHits: 1,
  })
  assert.equal(barInspection.diagnostics.testedPrimitives, barCount)
  assert.equal(barInspection.diagnostics.retainedCandidates, 1)
  assert.equal(barInspection.hits[0].id, 'a-0')
})

test('line queries assign the plot to nearest X regions with Y as the series tie-breaker', () => {
  const projection = project([
    { id: 'back', profile: 'ordered-series', data: [{ id: 'back-a', x: 0, y: 0 }, { id: 'back-b', x: 10, y: 10 }] },
    { id: 'front', profile: 'ordered-series', data: [{ id: 'front-a', x: 0, y: 8 }, { id: 'front-b', x: 10, y: 2 }] },
  ])
  assert.equal(hitTestChartProjection(projection, { x: 49, y: 100 })[0].id, 'back-a')
  assert.equal(hitTestChartProjection(projection, { x: 51, y: 0 })[0].id, 'back-b')
  assert.equal(hitTestChartProjection(projection, { x: 1, y: 20 })[0].id, 'front-a')
  assert.deepEqual(hitTestChartProjection(projection, { x: -1, y: 50 }), [])

  const inspected = inspectChartProjectionHitTest(projection, { x: 49, y: 100 })
  assert.equal(inspected.hits[0].id, 'back-a')
  assert.equal(inspected.diagnostics.searchedPartitions, 2)
  assert.ok(inspected.diagnostics.testedPrimitives <= 4)
})

test('line queries inspect every datum tied at the nearest X and choose by Y', () => {
  const projection = project([{ id: 'line', profile: 'ordered-series', data: [
    { id: 'low', x: 0, y: 0 }, { id: 'middle', x: 0, y: 5 }, { id: 'high', x: 0, y: 10 },
    { id: 'end', x: 10, y: 10 },
  ] }])
  const inspected = inspectChartProjectionHitTest(projection, { x: 1, y: 50 })
  assert.equal(inspected.hits[0].id, 'middle')
  assert.equal(inspected.diagnostics.searchedPartitions, 1)
  assert.equal(inspected.diagnostics.testedPrimitives, 3)
})

test('scatter queries use bounded two-dimensional nearest regions', () => {
  const projection = project([{ id: 'points', profile: 'point', data: [
    { id: 'left', x: 0, y: 0 }, { id: 'right', x: 10, y: 10 },
  ] }])
  assert.equal(hitTestChartProjection(projection, { x: 24, y: 100 })[0].id, 'left')
  assert.deepEqual(hitTestChartProjection(projection, { x: 24, y: 100, radius: 20 }), [])
  const inspected = inspectChartProjectionHitTest(projection, { x: 24, y: 100 })
  assert.ok(inspected.diagnostics.visitedIndexNodes <= 2)
  assert.ok(inspected.diagnostics.testedPrimitives <= 2)
})

test('spatial point queries match a full scan while testing only primitives inside the query square', () => {
  const size = 4_000
  let seed = 17
  const random = () => { seed = (Math.imul(seed, 1_103_515_245) + 12_345) >>> 0; return seed / 2 ** 32 }
  // Rounded coordinates repeat, so equal distances exercise the primitive-order tie-break.
  const data = Array.from({ length: size }, (_, id) => ({ id, x: Math.round(random() * 200), y: Math.round(random() * 200) }))
  const projection = createChartProjection(
    createChartModel({ layers: [{ id: 'points', profile: 'point', data }] }, { maxDatums: size }),
    { viewport: { width: 400, height: 300 }, maximumRepresentatives: size },
  )
  const { positions } = projection.batches[0]
  for (let query = 0; query < 64; query += 1) {
    const x = random() * 400
    const y = random() * 300
    const radius = 2 + (query % 4) * 3
    const maximumHits = query % 2 === 0 ? 1 : 256
    const inside = []
    let insideSquare = 0
    for (let primitive = 0; primitive < size; primitive += 1) {
      const px = positions[primitive * 2]
      const py = positions[primitive * 2 + 1]
      if (px <= x + radius && px >= x - radius && py <= y + radius && py >= y - radius) insideSquare += 1
      const distanceSquared = (x - px) * (x - px) + (y - py) * (y - py)
      if (distanceSquared <= radius * radius) inside.push({ primitive, distanceSquared })
    }
    inside.sort((left, right) => left.distanceSquared - right.distanceSquared || left.primitive - right.primitive)
    const inspected = inspectChartProjectionHitTest(projection, { x, y, radius, maximumHits })
    assert.deepEqual(
      inspected.hits.map((hit) => hit.id),
      inside.slice(0, maximumHits).map(({ primitive }) => projection.identities[projection.batches[0].identityIndices[primitive]]),
    )
    assert.equal(inspected.diagnostics.testedPrimitives, insideSquare)
    // A full traversal visits at least one leaf per eight records.
    assert.ok(inspected.diagnostics.visitedIndexNodes < size / 8)
  }
})

test('vertical and horizontal bars use their categorical axis regions', () => {
  const vertical = projectDefinition({ kind: 'cartesian', axes: [
    { id: 'category', orientation: 'x', scale: 'categorical', field: 'category' },
    { id: 'value', orientation: 'y', scale: 'linear', field: 'value' },
  ] }, [{ id: 'bars', kind: 'bar', xAxis: 'category', yAxis: 'value', data: [
    { id: 'small', category: 'A', value: 1 }, { id: 'large', category: 'B', value: 10 },
  ] }])
  const verticalBatch = vertical.batches[0]
  const verticalX = verticalBatch.rectangles[0] + verticalBatch.rectangles[2] / 2
  assert.equal(hitTestChartProjection(vertical, { x: verticalX, y: vertical.layout.plot.y })[0].id, 'small')
  const verticalInspection = inspectChartProjectionHitTest(vertical, { x: verticalX, y: vertical.layout.plot.y })
  assert.equal(verticalInspection.diagnostics.searchedPartitions, 1)
  assert.equal(verticalInspection.diagnostics.testedPrimitives, 1)

  const horizontal = projectDefinition({ kind: 'cartesian', axes: [
    { id: 'value', orientation: 'x', scale: 'linear', field: 'value' },
    { id: 'category', orientation: 'y', scale: 'categorical', field: 'category' },
  ] }, [{ id: 'bars', kind: 'bar', orientation: 'horizontal', xAxis: 'value', yAxis: 'category', data: [
    { id: 'small', category: 'A', value: 1 }, { id: 'large', category: 'B', value: 10 },
  ] }])
  const horizontalBatch = horizontal.batches[0]
  const horizontalY = horizontalBatch.rectangles[1] + horizontalBatch.rectangles[3] / 2
  assert.equal(hitTestChartProjection(horizontal, { x: horizontal.layout.plot.x + horizontal.layout.plot.width, y: horizontalY })[0].id, 'small')
})

test('heatmaps keep empty logical cells inactive', () => {
  const projection = projectDefinition({ kind: 'cartesian', axes: [
    { id: 'column', orientation: 'x', scale: 'categorical', field: 'column' },
    { id: 'row', orientation: 'y', scale: 'categorical', field: 'row' },
  ] }, [{ id: 'heat', kind: 'heatmap', xAxis: 'column', yAxis: 'row', data: [
    { id: 'a1', column: 'A', row: '1', value: 1 }, { id: 'b2', column: 'B', row: '2', value: 2 },
  ] }])
  const cells = projection.batches[0].cells
  const emptyX = cells[0] + cells[2] / 2
  const emptyY = cells[6] + cells[8] / 2
  assert.deepEqual(hitTestChartProjection(projection, { x: emptyX, y: emptyY }), [])
})

test('pie and donut queries respect visible sectors and the donut hole', () => {
  const pie = project([{ id: 'pie', profile: 'radial-segment', data: [{ id: 'share', value: 1 }] }])
  const pieArc = pie.batches[0].arcs
  assert.equal(hitTestChartProjection(pie, { x: pieArc[0] + pieArc[3] / 2, y: pieArc[1] })[0].id, 'share')
  assert.deepEqual(hitTestChartProjection(pie, { x: pieArc[0] + pieArc[3] + 1, y: pieArc[1] }), [])

  const donut = project([{ id: 'donut', profile: 'radial-segment', data: [{ id: 'share', value: 1, innerRadius: 0.5 }] }])
  const donutArc = donut.batches[0].arcs
  assert.equal(hitTestChartProjection(donut, { x: donutArc[0] + (donutArc[2] + donutArc[3]) / 2, y: donutArc[1] })[0].id, 'share')
  assert.deepEqual(hitTestChartProjection(donut, { x: donutArc[0], y: donutArc[1] }), [])
})

test('mixed charts prioritize an exact area before a line X region', () => {
  const projection = project([
    { id: 'line', profile: 'ordered-series', data: [
      { id: 'line-start', x: 0, y: 0 }, { id: 'line-end', x: 10, y: 10 },
    ] },
    { id: 'area', profile: 'cartesian-segment', data: [
      { id: 'bar', x1: 4, y1: 4, x2: 6, y2: 6 },
    ] },
  ])
  assert.equal(hitTestChartProjection(projection, { x: 50, y: 50 })[0].id, 'bar')
  assert.equal(hitTestChartProjection(projection, { x: 25, y: 90 })[0].id, 'line-start')
})

test('query ceilings and invalid coordinates fail before index construction', () => {
  const projection = project([{ id: 'p', profile: 'point', data: [{ id: 1, x: 0, y: 0 }] }])
  assert.equal(tryHitTestChartProjection(projection, { x: Number.NaN, y: 0 }).error.code, 'chart-query-invalid')
  assert.equal(tryHitTestChartProjection(projection, { x: 0, y: 0, maximumHits: 257 }).error.code, 'chart-query-invalid')
  const empty = inspectChartProjectionHitTest(projection, { x: 0, y: 0, maximumHits: 0 })
  assert.deepEqual(empty.hits, [])
  assert.deepEqual(empty.diagnostics, {
    visitedIndexNodes: 0,
    testedPrimitives: 0,
    searchedPartitions: 0,
    retainedCandidates: 0,
  })
})

test('column queries pick the nearest x column, keep the previous series until another is clearly closer, and stay inside the plot', () => {
  const lines = projectDefinition({ kind: 'cartesian', axes: [
    { id: 'x', orientation: 'x', scale: 'linear', field: 'x' },
    { id: 'y', orientation: 'y', scale: 'linear', field: 'y' },
  ] }, [
    { id: 'low', kind: 'line', xAxis: 'x', yAxis: 'y', data: [{ id: 'low-0', x: 0, y: 0 }, { id: 'low-10', x: 10, y: 4 }] },
    { id: 'high', kind: 'line', xAxis: 'x', yAxis: 'y', data: [{ id: 'high-0', x: 0, y: 10 }, { id: 'high-10', x: 10, y: 6 }] },
  ])
  const { plot } = lines.layout
  const at = (fraction, value) => ({ x: plot.x + plot.width * fraction, y: plot.y + plot.height * (1 - value / 10) })
  const hit = queryChartColumn(lines, at(0.9, 4.5))
  assert.equal(hit.id, 'low-10')
  assert.equal(lines.batches[hit.batchIndex].layerIndex, hit.layerIndex)
  assert.equal(lines.identities[hit.identityIndex], 'low-10')
  assert.equal(queryChartColumn(lines, at(0.1, 6)).id, 'high-0')
  // Slightly closer to the other series keeps the previous one; clearly closer switches.
  assert.equal(queryChartColumn(lines, { ...at(1, 5.2), previousLayerIndex: hit.layerIndex }).id, 'low-10')
  assert.equal(queryChartColumn(lines, { ...at(1, 5.2), previousLayerIndex: hit.layerIndex, hysteresis: 0 }).id, 'high-10')
  assert.equal(queryChartColumn(lines, { x: plot.x - 20, y: plot.y }), null)
  assert.equal(queryChartColumn(lines, { x: plot.x - 8, y: plot.y }).id, 'high-0')
  assert.equal(queryChartColumn(lines, { x: Number.NaN, y: 0 }), null)
  assert.equal(queryChartColumn(project([{ id: 'p', profile: 'point', data: [{ id: 'a', x: 0, y: 0 }] }]), { x: 0, y: 0 }), null)
})

test('axis bands group marks by key and split the extent at the midpoints between groups', () => {
  const { bands, at } = createChartAxisBands([
    { key: 'a', position: 10 }, { key: 'b', position: 50 }, { key: 'a', position: 20 }, { key: 'c', position: 90 }, { key: 'd', position: Number.NaN },
  ], { start: 0, end: 100 })
  assert.deepEqual(bands.map(({ key, position, start, end }) => [key, position, start, end]), [['a', 15, 0, 32.5], ['b', 50, 32.5, 70], ['c', 90, 70, 100]])
  assert.equal(at(0).key, 'a')
  assert.equal(at(32.5).key, 'a')
  assert.equal(at(33).key, 'b')
  assert.equal(at(100).key, 'c')
  assert.equal(at(101), undefined)
  assert.equal(createChartAxisBands([], { start: 0, end: 1 }).at(0.5), undefined)
})
