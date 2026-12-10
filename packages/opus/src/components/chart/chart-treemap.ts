import { chartTreemapHeader, type ChartHierarchyController, type ChartTreemapSpacing } from '@sectile/chart/hierarchy'
import type { ChartProjection } from '@sectile/chart/projection'
import type { ChartID } from './chart-data'

export interface ChartTreemapMark {
  readonly group: boolean
  readonly branch: ChartID
  readonly colorIndex: number
}

type TreemapProjection = ChartProjection & { readonly treemap?: ReadonlyMap<ChartID, ChartTreemapMark> }

/** Spacing the hierarchy owner applies when it nests treemap children. */
export const treemapSpacing = { gap: 3, header: 28, padding: 6 } as const satisfies ChartTreemapSpacing

export function chartTreemapMarks(projection: Pick<ChartProjection, 'batches'>) {
  return (projection as TreemapProjection).treemap
}

export function treemapHeader({ width, height }: { readonly width: number; readonly height: number }) {
  return chartTreemapHeader(treemapSpacing.header, width, height)
}

function treemapMarks(projection: ChartProjection, parentOf: (id: ChartID) => ChartID | null | undefined): TreemapProjection {
  // The owner emits treemap nodes in preorder, so a parent is marked before its children.
  const batch = projection.batches[0]
  if (batch?.type !== 'rectangle') return projection
  const marks = new Map<ChartID, ChartTreemapMark & { group: boolean }>()
  let branchIndex = 0
  for (const identity of batch.identityIndices) {
    const id = projection.identities[identity]!
    const parentID = parentOf(id)
    const parent = parentID == null ? undefined : marks.get(parentID)
    if (parent) parent.group = true
    marks.set(id, { group: false, branch: parent?.branch ?? id, colorIndex: parent?.colorIndex ?? branchIndex++ })
  }
  return { ...projection, treemap: marks }
}

/** Attach branch colors and group flags to each treemap projection for painting and labels. */
export function withTreemapMarks(model: ChartHierarchyController<ChartID>): ChartHierarchyController<ChartID> {
  const controller = model.controller
  const marked = new WeakMap<ChartProjection, TreemapProjection>()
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
      let value = marked.get(result.value)
      if (!value) {
        value = treemapMarks(result.value, id => model.getDatum(id)?.parentID)
        marked.set(result.value, value)
      }
      return { ...result, value }
    },
  } }
}
