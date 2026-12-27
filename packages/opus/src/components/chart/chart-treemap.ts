import { chartTreemapHeader, type ChartHierarchyController, type ChartTreemapSpacing } from '@sectile/chart/hierarchy'
import type { ChartProjection } from '@sectile/chart/projection'
import type { ChartID } from './chart-data'

export interface ChartTreemapMark {
  readonly group: boolean
  readonly branch: ChartID
  readonly colorIndex: number
}

/** The marks of each projection by its identities, which a tile keeps while it leaves for the next projection. */
const treemaps = new WeakMap<ChartProjection['identities'], ReadonlyMap<ChartID, ChartTreemapMark>>()

/** Spacing the hierarchy owner applies when it nests treemap children. */
export const treemapSpacing = { gap: 3, header: 28, padding: 6 } as const satisfies ChartTreemapSpacing

export function chartTreemapMarks({ identities }: Pick<ChartProjection, 'identities'>) {
  return treemaps.get(identities)
}

export function treemapHeader({ width, height }: { readonly width: number; readonly height: number }) {
  return chartTreemapHeader(treemapSpacing.header, width, height)
}

function readTreemapMarks(projection: ChartProjection, parentOf: (id: ChartID) => ChartID | null | undefined) {
  // The owner emits treemap nodes in preorder, so a parent is marked before its children.
  const batch = projection.batches[0]
  if (batch?.type !== 'rectangle' || treemaps.has(projection.identities)) return
  const marks = new Map<ChartID, ChartTreemapMark & { group: boolean }>()
  let branchIndex = 0
  for (const identity of batch.identityIndices) {
    const id = projection.identities[identity]!
    const parentID = parentOf(id)
    const parent = parentID == null ? undefined : marks.get(parentID)
    if (parent) parent.group = true
    marks.set(id, { group: false, branch: parent?.branch ?? id, colorIndex: parent?.colorIndex ?? branchIndex++ })
  }
  treemaps.set(projection.identities, marks)
}

/** Read the branch colors and group flags of each treemap projection for painting and labels. */
export function withTreemapMarks(model: ChartHierarchyController<ChartID>): ChartHierarchyController<ChartID> {
  const controller = model.controller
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
      if (result.ok) readTreemapMarks(result.value, id => model.getDatum(id)?.parentID)
      return result
    },
  } }
}
