import assert from 'node:assert/strict'
import test from 'node:test'
import { chartTreemapHeader, createChartHierarchyController, tryCreateChartHierarchyController } from '../../.verification-dist/hierarchy.js'
import { cloneChartProjection } from '../../.verification-dist/projection.js'
import { hitTestChartProjection } from '../../.verification-dist/query.js'

const nodes = [
  { id: 'root', parentID: null }, { id: 'a', parentID: 'root', label: 'Group A' }, { id: 'b', parentID: 'root', weight: 6 },
  { id: 'a1', parentID: 'a', weight: 1 }, { id: 'a2', parentID: 'a', weight: 3 }, { id: 'zero', parentID: 'a', weight: 0 },
]
const viewport = { width: 500, height: 200 }

test('treemap partitions parents by checked weights and hits the deepest visible node', () => {
  const tree = createChartHierarchyController({ nodes })
  const frame = tree.controller.project({ viewport }).value
  assert.deepEqual(frame.identities, ['a', 'a1', 'a2', 'b'])
  const [batch] = frame.batches
  const shape = (index) => Array.from(batch.rectangles.slice(index * 4, index * 4 + 4))
  assert.deepEqual(shape(0), [0, 0, 200, 200])
  assert.deepEqual(shape(1), [0, 0, 200, 50])
  assert.deepEqual(shape(2), [0, 50, 200, 150])
  assert.deepEqual(shape(3), [200, 0, 300, 200])
  assert.deepEqual(Array.from(batch.holders), [0, 0, 0, 3])
  const [copy] = cloneChartProjection(frame).batches
  assert.deepEqual(copy.holders, batch.holders)
  assert.notEqual(copy.holders.buffer, batch.holders.buffer)
  assert.equal(hitTestChartProjection(frame, { x: 100, y: 100 })[0].id, 'a2')
  assert.deepEqual(tree.getPath('a2'), ['root', 'a', 'a2'])
  assert.equal(tree.getDatum('a').weight, 4)
  assert.equal(tree.getDatum('zero').weight, 0)
  assert.equal(tree.controller.project({ viewport, maximumRepresentatives: 3 }).ok, false)
  assert.equal(tree.controller.replaceModel({ layers: [] }).ok, false)
  assert.equal(tree.controller.applyPatch({ operations: [] }).ok, false)
  tree.controller.dispose()
  assert.equal(tree.getRoot(), null)
  assert.equal(tree.setRoot('a').ok, false)
})

test('treemap spacing nests children inside their parent header and padding, and hits what it draws', () => {
  const tree = createChartHierarchyController({ nodes, treemap: { gap: 2, header: 20, padding: 4 } })
  const shapes = () => {
    const [batch] = tree.controller.project({ viewport }).value.batches
    return Array.from({ length: batch.rectangles.length / 4 }, (_, index) => Array.from(batch.rectangles.slice(index * 4, index * 4 + 4)))
  }
  // Group A keeps a 20px header and 4px padding; its children fill the remaining 188 by 172 box.
  assert.deepEqual(shapes(), [[2, 2, 196, 196], [8, 24, 184, 39], [8, 67, 184, 125], [202, 2, 296, 196]])
  const frame = tree.controller.project({ viewport }).value
  assert.equal(hitTestChartProjection(frame, { x: 100, y: 30 })[0].id, 'a1')
  assert.equal(hitTestChartProjection(frame, { x: 100, y: 12 })[0].id, 'a')
  assert.ok(Math.abs(chartTreemapHeader(28, 100, 50) - 14) < 1e-9)
  assert.equal(chartTreemapHeader(28, 40, 200), 20)

  assert.equal(tree.replace({ nodes }).ok, true)
  assert.deepEqual(shapes()[0], [2, 2, 196, 196])
  assert.equal(tree.replace({ nodes, treemap: {} }).ok, true)
  assert.deepEqual(shapes()[1], [0, 0, 200, 50])
  for (const treemap of [{ gap: -1 }, { header: Infinity }, { padding: '4' }, null]) {
    assert.equal(tryCreateChartHierarchyController({ nodes, treemap }).ok, false)
    assert.equal(tree.replace({ nodes, treemap }).ok, false)
  }
})

test('focused hierarchy retains visible cursors and reconciles removed cursors and controlled proposals', () => {
  const tree = createChartHierarchyController({ nodes })
  tree.controller.dispatch({ type: 'set-cursor', id: 'a2' })
  assert.equal(tree.setRoot('a').ok, true)
  assert.equal(tree.controller.getSnapshot().state.cursor, 'a2')
  assert.equal(tree.setRoot('b').ok, true)
  assert.deepEqual(tree.controller.getModel().identities, ['b'])
  assert.equal(tree.controller.getSnapshot().state.cursor, 'b')
  assert.equal(tree.replace({ nodes, rootID: 'stranger' }).ok, false)
  assert.equal(tree.getRoot(), 'b')
  const resized = tree.controller.project({ viewport: { width: 250, height: 240 } }).value
  assert.deepEqual([...resized.batches[0].rectangles], [0, 0, 250, 240])
  assert.equal(tree.setRoot('zero').ok, true)
  assert.deepEqual(tree.controller.getModel().identities, [])
  assert.deepEqual(tree.controller.project({ viewport }).value.batches, [])
  tree.controller.dispose()

  const controlled = createChartHierarchyController({ nodes, controlled: { cursor: 'a1' } })
  const commands = []
  controlled.controller.subscribeCommands((command) => commands.push(command))
  assert.equal(controlled.setRoot('b').ok, true)
  assert.equal(controlled.controller.getSnapshot().state.cursor, null)
  assert.ok(commands.some((command) => command.type === 'cursor-change-requested' && command.id === null))
  controlled.controller.dispose()
})

test('hierarchy rejects missing weights, invalid topology and a non-finite branch without replacing a valid view', () => {
  const tree = createChartHierarchyController({ nodes })
  const basis = tree.controller.getSnapshot()
  for (const input of [
    [{ id: 'r', parentID: null }],
    [{ id: 'a', parentID: 'b', weight: 3 }, { id: 'b', parentID: 'a', weight: 2 }],
    [{ id: 'r', parentID: null }, { id: 'a', parentID: 'r', weight: Number.MAX_VALUE }, { id: 'b', parentID: 'r', weight: Number.MAX_VALUE }],
    Array.from({ length: 67 }, (_, index) => ({ id: index, parentID: index === 0 ? null : index - 1, weight: 1 })),
  ]) {
    assert.equal(tree.replace({ nodes: input }).ok, false)
    assert.equal(tree.controller.getSnapshot(), basis)
  }
  assert.equal(tryCreateChartHierarchyController({ nodes, limits: { maxDatums: 2 } }).ok, false)
  tree.controller.dispose()
})

test('prepared replacements reject stale or superseded work before changing the active source', () => {
  const tree = createChartHierarchyController({ nodes })
  let reads = 0
  const before = tree.controller.getSnapshot().revision
  tree.setRoot('b')
  const stale = tree.replace({ get nodes() { reads++; return nodes } }, before)
  assert.equal(stale.error.code, 'stale-revision')
  assert.equal(reads, 0)
  const superseded = tree.replace({ get nodes() { tree.setRoot('a'); return nodes }, rootID: 'b' })
  assert.equal(superseded.error.code, 'stale-revision')
  assert.equal(tree.getRoot(), 'a')
  assert.equal(tree.controller.project({ viewport: { width: Number.MIN_VALUE, height: 200 } }).ok, false)
  tree.controller.dispose()
})

test('sunburst uses the same ancestry and apportions adjacent rings by sibling weight', () => {
  const tree = createChartHierarchyController({ nodes, layout: 'sunburst' })
  const frame = tree.controller.project({ viewport, insets: { top: 10, right: 30, bottom: 10, left: 0 } }).value
  const [batch] = frame.batches
  const arc = (index) => Array.from(batch.arcs.slice(index * 6, index * 6 + 6))
  const a = arc(0), first = arc(1), second = arc(2), b = arc(3)
  assert.deepEqual(frame.identities, ['a', 'a1', 'a2', 'b'])
  assert.deepEqual(a.slice(0, 4), [235, 100, 0, 45])
  assert.deepEqual(first.slice(0, 4), [235, 100, 45, 90])
  assert.equal(a[4], first[4])
  assert.equal(first[5], second[4])
  assert.equal(second[5], a[5])
  assert.equal(a[5], b[4])
  assert.equal(b[5], Math.fround(Math.PI * 2))
  assert.ok(Math.abs(first[5] / a[5] - 0.25) < 1e-7)

  const hit = (radius, angle, projection = frame) => hitTestChartProjection(projection, {
    x: 235 + radius * Math.cos(angle), y: 100 + radius * Math.sin(angle),
  })[0]?.id
  assert.equal(hit(25, 1.2), 'a')
  assert.equal(hit(45, 1.2), 'a2')
  assert.equal(hit(60, first[5]), 'a2')
  assert.equal(hit(25, 0), 'b')
  assert.equal(hit(95, 1.2), undefined)
  const clone = cloneChartProjection(frame)
  assert.equal(hit(60, 1.2, clone), 'a2')
  assert.notEqual(clone.batches[0].arcs.buffer, batch.arcs.buffer)

  tree.controller.dispatch({ type: 'set-cursor', id: 'a2' })
  assert.ok(tree.setRoot('a').ok)
  const focused = tree.controller.project({ viewport }).value
  assert.deepEqual(focused.identities, ['a1', 'a2'])
  assert.deepEqual(Array.from(focused.batches[0].arcs.slice(2, 4)), [0, 100])
  assert.equal(tree.controller.getSnapshot().state.cursor, 'a2')
  assert.equal(tree.getRoot(), 'a')
  assert.deepEqual(tree.getPath('a2'), ['root', 'a', 'a2'])
  assert.ok(tree.setRoot('zero').ok)
  assert.deepEqual(tree.controller.project({ viewport }).value.batches, [])
  tree.controller.dispose()
})
