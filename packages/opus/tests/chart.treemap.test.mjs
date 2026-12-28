import assert from 'node:assert/strict'
import test from 'node:test'
import { createChartHierarchyController } from '@sectile/chart/hierarchy'
import { hitTestChartProjection } from '@sectile/chart/query'
import { chartMarkDetails, withMarkDetails } from '../dist/components/chart/chart-mark-details.js'
import { treemapSpacing } from '../dist/components/chart/chart-treemap.js'

test('treemap group headers and children have separate pointer targets', t => {
  const hierarchy = createChartHierarchyController({
    nodes: [
      { id: 'budget', parentID: null },
      { id: 'operations', parentID: 'budget' },
      { id: 'research', parentID: 'budget', weight: 30 },
      { id: 'hosting', parentID: 'operations', weight: 45 },
      { id: 'support', parentID: 'operations', weight: 25 },
    ],
    treemap: treemapSpacing,
  })
  t.after(() => hierarchy.controller.dispose())
  const chart = withMarkDetails(hierarchy, id => hierarchy.getDatum(id)?.parentID)
  assert.equal(chart.controller.getSnapshot(), hierarchy.controller.getSnapshot())
  const input = { viewport: { width: 320, height: 200 } }
  const original = hierarchy.controller.project(input).value
  const projection = chart.controller.project(input).value
  assert.equal(chart.controller.project(input).value, projection)
  function bounds(id) {
    const batch = projection.batches[0]
    const index = batch.identityIndices.indexOf(projection.identities.indexOf(id))
    return batch.rectangles.subarray(index * 4, index * 4 + 4)
  }
  function hit(x, y) {
    return hitTestChartProjection(projection, { x, y, maximumHits: 1 })[0]?.id
  }
  const [x, y, width, height] = bounds('operations')
  const [left, top, childWidth, childHeight] = bounds('hosting')
  assert.ok(left > x && left + childWidth < x + width)
  assert.ok(top > y + 16 && top + childHeight < y + height)
  assert.equal(hit(x + width / 2, y + 12), 'operations')
  assert.equal(hit(left + childWidth / 2, top + childHeight / 2), 'hosting')
  assert.deepEqual(chartMarkDetails(projection).get('support'), { label: 'support', colorIndex: 0, tile: { group: false, branch: 'operations' } })
  assert.equal(chartMarkDetails(projection).get('operations').tile.group, true)
  // The owner nests the rectangles, so Opus paints and hit-tests the projection it receives.
  assert.deepEqual(Array.from(projection.batches[0].rectangles), Array.from(original.batches[0].rectangles))
  // A tile that leaves for the next projection is still found by the identities it came with.
  assert.ok(chart.replace({ nodes: [{ id: 'other', parentID: null }, { id: 'rest', parentID: 'other', weight: 1 }], treemap: treemapSpacing }).ok)
  const next = chart.controller.project(input).value
  assert.equal(chartMarkDetails(next).get('support'), undefined)
  assert.equal(chartMarkDetails({ identities: projection.identities }).get('support').tile.branch, 'operations')
})
