import type { ChartProjection } from '@sectile/chart/projection'
import type { ChartRootSlotProps } from '@sectile/vue/chart'
import { retainChartColorSlots } from './chart.style'
import type { ChartID } from './chart-data'
import type { ChartMarks, ChartPaint } from './chart-painter'

/** What a projection of a hierarchy or a flow leaves to the painter, which only knows the marks by their IDs. */
export interface ChartMarkDetails {
  readonly label: string
  /** The palette color of a mark, which it keeps while others join and leave. The nodes of a flow share one color instead. */
  readonly colorIndex?: number
  /** A tile of a treemap has the color of its branch, and a group leaves room for its name above its children. */
  readonly tile?: { readonly group: boolean; readonly branch: ChartID }
}

interface DescribedChart {
  readonly controller: NonNullable<ChartRootSlotProps['controller']>
  getDatum(id: ChartID): { readonly label: string } | null
}

/** The marks of each projection by its identities, which a mark keeps while it leaves for the next projection. */
const projections = new WeakMap<ChartProjection['identities'], ReadonlyMap<ChartID, ChartMarkDetails>>()

export function chartMarkDetails({ identities }: Pick<ChartProjection, 'identities'>) {
  return projections.get(identities)
}

/** The palette color of each mark of a batch: the one its details keep for it, or the one of its place. */
export function chartOwnColors({ frame, style: { palette } }: ChartPaint, { batch, datumAt }: ChartMarks) {
  const details = chartMarkDetails(batch.departing ?? frame)
  return (mark: number) => palette[(details?.get(datumAt(mark)!)?.colorIndex ?? batch.identityIndices[mark]!) % palette.length]!
}

function readTiles({ identities }: ChartProjection, parentOf: (id: ChartID) => ChartID | null | undefined) {
  // The owner emits treemap nodes in preorder, so a parent is read before its children.
  const tiles = new Map<ChartID, { group: boolean; readonly branch: ChartID }>()
  for (const id of identities) {
    const parentID = parentOf(id)
    const parent = parentID == null ? undefined : tiles.get(parentID)
    if (parent) parent.group = true
    tiles.set(id, { group: false, branch: parent?.branch ?? id })
  }
  return tiles
}

/** The slices of a sunburst and the links of a flow, without its nodes, which would use up colors they do not show. */
function readColored({ identities, batches }: ChartProjection) {
  const colored = new Set<number>()
  for (const batch of batches) if (batch.type !== 'rectangle') for (const identity of batch.identityIndices) colored.add(identity)
  return Array.from(colored, identity => identities[identity]!)
}

/** Reads the names and colors of the marks of each projection. A chart with `parentOf` can be a treemap. */
export function withMarkDetails<Chart extends DescribedChart>(chart: Chart, parentOf?: (id: ChartID) => ChartID | null | undefined): Chart {
  const { controller } = chart
  const slots = new Map<ChartID, number>()
  function describe(projection: ChartProjection) {
    const { identities, batches } = projection
    if (projections.has(identities)) return
    const tiles = parentOf && batches[0]?.type === 'rectangle' ? readTiles(projection, parentOf) : undefined
    const colors = retainChartColorSlots(slots, tiles ? Array.from(tiles.values(), ({ branch }) => branch) : readColored(projection))
    projections.set(identities, new Map(identities.map(id => {
      const tile = tiles?.get(id)
      const colorIndex = colors.get(tile?.branch ?? id)
      return [id, { label: chart.getDatum(id)?.label ?? '', ...(colorIndex === undefined ? {} : { colorIndex }), ...(tile ? { tile } : {}) }]
    })))
  }
  return { ...chart, controller: {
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
      if (result.ok) describe(result.value)
      return result
    },
  } satisfies DescribedChart['controller'] }
}
