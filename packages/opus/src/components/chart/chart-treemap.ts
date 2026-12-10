import type { ChartHierarchyController } from '@sectile/chart/hierarchy'
import {
  CHART_RECTANGLE_STRIDE,
  type ChartProjection,
  type ChartRectangleBatch,
} from '@sectile/chart/projection'
import type { ChartID } from './chart-data'

export interface ChartTreemapMark {
  readonly group: boolean
  readonly branch: ChartID
  readonly colorIndex: number
}

type TreemapProjection = ChartProjection & { readonly treemap?: ReadonlyMap<ChartID, ChartTreemapMark> }
type Rectangle = { x: number; y: number; width: number; height: number }

export function chartTreemapMarks(projection: Pick<ChartProjection, 'batches'>) {
  return (projection as TreemapProjection).treemap
}

export function treemapHeader({ width, height }: Pick<Rectangle, 'width' | 'height'>) {
  return Math.min(28, height * 0.28, width * 0.5)
}

function nestTreemap(projection: ChartProjection, parentOf: (id: ChartID) => ChartID | null | undefined): TreemapProjection {
  // Sectile emits treemap nodes in preorder, each in the full bounds of its parent.
  const batch = projection.batches[0]
  if (batch?.type !== 'rectangle') return projection

  const nodes = new Map<ChartID, { offset: number; parent: ChartID | null | undefined; group: boolean }>()
  for (const [index, identity] of batch.identityIndices.entries()) {
    const id = projection.identities[identity]!
    const parent = parentOf(id)
    const entry = parent == null ? undefined : nodes.get(parent)
    if (entry) entry.group = true
    nodes.set(id, { offset: index * CHART_RECTANGLE_STRIDE, parent, group: false })
  }

  const marks = new Map<ChartID, ChartTreemapMark>()
  const bounds = new Map<ChartID, { outer: Rectangle; content: Rectangle }>()
  const rectangles = batch.rectangles.slice()
  let branchIndex = 0
  for (const [id, { offset, parent, group }] of nodes) {
    const x = batch.rectangles[offset]!
    const y = batch.rectangles[offset + 1]!
    const width = batch.rectangles[offset + 2]!
    const height = batch.rectangles[offset + 3]!
    const parentBounds = parent == null ? undefined : bounds.get(parent)
    const outer = { x, y, width, height }
    const placed = { ...outer }
    if (parentBounds && parentBounds.outer.width > 0 && parentBounds.outer.height > 0) {
      const { outer: source, content } = parentBounds
      const scaleX = content.width / source.width
      const scaleY = content.height / source.height
      placed.x = content.x + (x - source.x) * scaleX
      placed.y = content.y + (y - source.y) * scaleY
      placed.width *= scaleX
      placed.height *= scaleY
    }
    const gap = Math.min(parentBounds ? 3 : 5, placed.width * 0.06, placed.height * 0.06)
    placed.x += gap
    placed.y += gap
    placed.width -= gap * 2
    placed.height -= gap * 2
    if (group) {
      const header = treemapHeader(placed)
      const inset = Math.min(6, placed.width * 0.08, placed.height * 0.08)
      bounds.set(id, { outer, content: {
        x: placed.x + inset, y: placed.y + header,
        width: placed.width - inset * 2, height: placed.height - header - inset,
      } })
    }
    rectangles.set([placed.x, placed.y, placed.width, placed.height], offset)
    const parentMark = parent == null ? undefined : marks.get(parent)
    marks.set(id, { group, branch: parentMark?.branch ?? id, colorIndex: parentMark?.colorIndex ?? branchIndex++ })
  }
  const nested: ChartRectangleBatch = { ...batch, rectangles }
  return { ...projection, batches: [nested, ...projection.batches.slice(1)], treemap: marks }
}

export function withNestedTreemap(model: ChartHierarchyController<ChartID>): ChartHierarchyController<ChartID> {
  const controller = model.controller
  const nested = new WeakMap<ChartProjection, TreemapProjection>()
  return { ...model, controller: {
    getModel: controller.getModel.bind(controller),
    getDefinition: controller.getDefinition.bind(controller),
    getSnapshot: controller.getSnapshot.bind(controller),
    replaceModel: controller.replaceModel.bind(controller),
    replaceDefinition: controller.replaceDefinition.bind(controller),
    applyPatch: controller.applyPatch.bind(controller),
    syncControlledValues: controller.syncControlledValues.bind(controller),
    dispatch: controller.dispatch.bind(controller),
    subscribeSnapshots: controller.subscribeSnapshots.bind(controller),
    subscribeCommands: controller.subscribeCommands.bind(controller),
    dispose: controller.dispose.bind(controller),
    project(input) {
      const result = controller.project(input)
      if (!result.ok || result.value.batches[0]?.type !== 'rectangle') return result
      let value = nested.get(result.value)
      if (!value) {
        value = nestTreemap(result.value, id => model.getDatum(id)?.parentID)
        nested.set(result.value, value)
      }
      return { ...result, value }
    },
  } }
}
