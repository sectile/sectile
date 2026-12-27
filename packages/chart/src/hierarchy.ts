import type { StableID } from '@sectile/core'
import { unwrap } from '@sectile/core/result'
import { tryCreateTree, type Tree, type TreeNodeInput } from '@sectile/core/tree'
import type { RevisionSnapshot } from '@sectile/core/revision'
import type { ChartResult } from './result.js'
import { tryCreatePreparedChartController, type ChartController, type PreparedChartLayout } from './internal/interaction/interaction.controller.js'
import type { ChartControlledValues, ChartState } from './internal/interaction/interaction.state.js'
import type { ChartLimits } from './internal/model/model.contracts.js'
import { DEFAULT_CHART_LIMITS, tryNormalizeChartLimits } from './internal/model/model.limits.js'
import { MAXIMUM_CHART_REPRESENTATIVES } from './internal/projection/projection.input.js'
import type { ChartArcBatch, ChartRectangleBatch } from './internal/projection/project.js'
import { chartFail, chartOK } from './internal/chart.result.js'

export interface ChartHierarchyNode<ID extends StableID = StableID> extends TreeNodeInput<ID> {
  readonly weight?: number
  readonly label?: string
}

/** Pixel spacing of treemap rectangles. Each value shrinks on small rectangles so no size turns negative. */
export interface ChartTreemapSpacing {
  /** Inset on every side of each rectangle, so siblings sit twice this apart. At most 6% of the rectangle. */
  readonly gap?: number
  /** Space at the top of a rectangle whose children are shown, such as for its label. See `chartTreemapHeader`. */
  readonly header?: number
  /** Inset between a shown parent's other edges and its children. At most 8% of the parent. */
  readonly padding?: number
}

export interface ChartHierarchyDefinition<ID extends StableID = StableID> {
  readonly nodes: readonly ChartHierarchyNode<ID>[]
  readonly rootID?: ID
  readonly visibleDepth?: number
  readonly layout?: 'treemap' | 'sunburst'
  /** Nest treemap children inside their parent's header and padding. Without it, children fill their parent. */
  readonly treemap?: ChartTreemapSpacing
}

/** The header height a treemap parent of this size receives: at most 28% of its height and half its width. */
export function chartTreemapHeader(header: number, width: number, height: number): number {
  return Math.max(0, Math.min(header, height * 0.28, width * 0.5))
}

export interface ChartHierarchyOptions<ID extends StableID = StableID> extends ChartHierarchyDefinition<ID> {
  readonly limits?: ChartLimits
  readonly initialValues?: Omit<ChartControlledValues<ID>, 'view'>
  readonly controlled?: Omit<ChartControlledValues<ID>, 'view'>
}

export interface ChartHierarchyDatum<ID extends StableID = StableID> {
  readonly id: ID
  readonly parentID: ID | null
  readonly label: string
  readonly weight: number
  readonly depth: number
}

export interface ChartHierarchyController<ID extends StableID = StableID> {
  readonly controller: ChartController<ID>
  getRoot(): ID | null
  getPath(id: ID): readonly ID[] | null
  getDatum(id: ID): ChartHierarchyDatum<ID> | null
  setRoot(id: ID, expectedRevision?: number): ChartResult<RevisionSnapshot<ChartState<ID>>>
  replace(definition: ChartHierarchyDefinition<ID>, expectedRevision?: number): ChartResult<RevisionSnapshot<ChartState<ID>>>
}

interface Hierarchy<ID extends StableID> {
  readonly tree: Tree<ID>
  readonly root: ID
  readonly records: ReadonlyMap<ID, ChartHierarchyDatum<ID>>
  readonly positiveChildren: ReadonlyMap<ID, readonly ID[]>
}

interface HierarchyView<ID extends StableID> {
  readonly hierarchy: Hierarchy<ID>
  readonly root: ID
  readonly limit: number
  readonly layout: 'treemap' | 'sunburst'
  readonly spacing: Readonly<Required<ChartTreemapSpacing>> | undefined
}

const MAXIMUM_DEPTH = 64
const NODE_PALETTE = [
  [57, 104, 175], [45, 128, 112], [152, 97, 170], [175, 106, 72], [76, 117, 147],
] as const

export function createChartHierarchyController<ID extends StableID>(options: ChartHierarchyOptions<ID>): ChartHierarchyController<ID> {
  return unwrap(tryCreateChartHierarchyController(options))
}

export function tryCreateChartHierarchyController<ID extends StableID>(options: ChartHierarchyOptions<ID>): ChartResult<ChartHierarchyController<ID>> {
  if (options === null || typeof options !== 'object') return invalidHierarchy('A chart hierarchy requires one rooted tree.')
  const limits = tryNormalizeChartLimits(options.limits ?? {}, DEFAULT_CHART_LIMITS)
  if (!limits.ok) return limits
  const prepared = prepareHierarchy(options.nodes, limits.value)
  if (!prepared.ok) return prepared
  const spacing = treemapSpacing(options.treemap)
  if (!spacing.ok) return spacing
  const initial = createHierarchyView(prepared.value, options.rootID === undefined ? prepared.value.root : options.rootID,
    options.visibleDepth === undefined ? 2 : options.visibleDepth, options.layout === undefined ? 'treemap' : options.layout, spacing.value)
  if (!initial.ok) return initial
  let current: HierarchyView<ID> | null = initial.value
  const layout = (view: HierarchyView<ID>) => prepareLayout(view, () => { current = view })
  const first = layout(initial.value)
  if (!first.ok) return first
  const result = tryCreatePreparedChartController(first.value, limits.value, options.initialValues, options.controlled, () => { current = null })
  if (!result.ok) return result
  const owner = result.value
  return chartOK(Object.freeze({
    controller: owner.controller,
    getRoot: () => current?.root ?? null,
    getDatum: (id: ID) => current?.hierarchy.records.get(id) ?? null,
    getPath: (id: ID) => {
      const ancestors = current?.hierarchy.tree.ancestorsOf(id)
      return ancestors == null ? null : Object.freeze([...ancestors].reverse().concat(id))
    },
    setRoot: (id: ID, expectedRevision?: number): ChartResult<RevisionSnapshot<ChartState<ID>>> => {
      if (current === null) return disposedHierarchy()
      if (id === current.root && (expectedRevision === undefined || expectedRevision === owner.controller.getSnapshot().revision)) {
        return chartOK(owner.controller.getSnapshot())
      }
      const prior = current
      return owner.replace(() => {
        const next = createHierarchyView(prior.hierarchy, id, prior.limit, prior.layout, prior.spacing)
        return next.ok ? layout(next.value) : next
      }, expectedRevision)
    },
    replace: (definition: ChartHierarchyDefinition<ID>, expectedRevision?: number): ChartResult<RevisionSnapshot<ChartState<ID>>> => {
      if (current === null) return disposedHierarchy()
      const prior = current
      return owner.replace(() => {
        if (definition === null || typeof definition !== 'object') return invalidHierarchy('A chart hierarchy requires one rooted tree.')
        try {
          const { nodes, rootID, visibleDepth, layout: nextLayout, treemap } = definition
          const next = prepareHierarchy(nodes, limits.value)
          if (!next.ok) return next
          const spacing = treemap === undefined ? chartOK(prior.spacing) : treemapSpacing(treemap)
          if (!spacing.ok) return spacing
          const root = rootID === undefined ? (next.value.tree.has(prior.root) ? prior.root : next.value.root) : rootID
          const view = createHierarchyView(next.value, root, visibleDepth === undefined ? prior.limit : visibleDepth,
            nextLayout === undefined ? prior.layout : nextLayout, spacing.value)
          return view.ok ? layout(view.value) : view
        } catch { return invalidHierarchy('Hierarchy definition fields must be readable.') }
      }, expectedRevision)
    },
  }))
}

function prepareHierarchy<ID extends StableID>(nodes: readonly ChartHierarchyNode<ID>[], limits: Readonly<Required<ChartLimits>>): ChartResult<Hierarchy<ID>> {
  if (!Array.isArray(nodes)) return invalidHierarchy('Chart hierarchy nodes must be an array.')
  if (nodes.length > limits.maxDatums) return chartFail('resource-rejection', 'chart-datum-ceiling-exceeded', 'Chart hierarchy exceeds its datum ceiling.')
  const inputs: ChartHierarchyNode<ID>[] = []
  const source = new Map<ID, ChartHierarchyNode<ID>>()
  try {
    for (const node of nodes) {
      if (node === null || typeof node !== 'object') return invalidHierarchy('Chart hierarchy nodes must be objects.')
      const { id, parentID, weight, label } = node
      if (label !== undefined && typeof label !== 'string') return invalidHierarchy('Chart hierarchy labels must be strings.')
      if (weight !== undefined && (!Number.isFinite(weight) || weight < 0)) return invalidHierarchy('Chart hierarchy weights must be finite and non-negative.')
      const captured: ChartHierarchyNode<ID> = { id, parentID, ...(weight === undefined ? {} : { weight }), ...(label === undefined ? {} : { label }) }
      inputs.push(captured)
      source.set(id, captured)
    }
  } catch { return invalidHierarchy('Chart hierarchy node fields must be readable.') }
  const tree = tryCreateTree(inputs, { maxItems: limits.maxDatums, maxIDCodeUnits: limits.maxIDCodeUnits, maxDepth: MAXIMUM_DEPTH })
  if (!tree.ok) return invalidHierarchy(tree.error.message)
  if (tree.value.roots.size !== 1) return invalidHierarchy('Chart hierarchies must have exactly one root.')
  const root = tree.value.roots.at(0) as ID
  const records = new Map<ID, ChartHierarchyDatum<ID>>()
  const positiveChildren = new Map<ID, readonly ID[]>()
  for (const id of tree.value.postorder().ids) {
    const node = source.get(id) as ChartHierarchyNode<ID>
    const children = tree.value.childrenOf(id)?.ids ?? []
    const positive: ID[] = []
    let weight = 0
    if (children.length === 0) {
      if (node.weight === undefined) return invalidHierarchy('Every hierarchy leaf requires a weight.')
      weight = node.weight
    } else {
      for (const child of children) {
        const childWeight = records.get(child)?.weight ?? 0
        if (childWeight > 0) positive.push(child)
        weight += childWeight
      }
      if (!Number.isFinite(weight)) return invalidHierarchy('Hierarchy branch weights must remain finite.')
    }
    records.set(id, Object.freeze({ id, parentID: node.parentID, depth: tree.value.depthOf(id) as number, label: node.label ?? String(id), weight }))
    if (positive.length > 0) positiveChildren.set(id, Object.freeze(positive))
  }
  return chartOK({ tree: tree.value, root, records, positiveChildren })
}

function createHierarchyView<ID extends StableID>(hierarchy: Hierarchy<ID>, root: ID, limit: number, layout: HierarchyView<ID>['layout'],
  spacing: HierarchyView<ID>['spacing']): ChartResult<HierarchyView<ID>> {
  if (!hierarchy.tree.has(root)) return invalidHierarchy('The visible hierarchy root must be an existing node.')
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > MAXIMUM_DEPTH) return invalidHierarchy('Hierarchy visible depth must be from one through 64.')
  if (layout !== 'treemap' && layout !== 'sunburst') return invalidHierarchy('Hierarchy layout must be treemap or sunburst.')
  return chartOK({ hierarchy, root, limit, layout, spacing })
}

function treemapSpacing(input: ChartTreemapSpacing | undefined): ChartResult<HierarchyView<StableID>['spacing']> {
  if (input === undefined) return chartOK(undefined)
  if (input === null || typeof input !== 'object') return invalidHierarchy('Treemap spacing must be an object.')
  try {
    const { gap = 0, header = 0, padding = 0 } = input
    for (const value of [gap, header, padding]) {
      if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return invalidHierarchy('Treemap spacing must be finite and non-negative.')
    }
    return chartOK(Object.freeze({ gap, header, padding }))
  } catch { return invalidHierarchy('Treemap spacing fields must be readable.') }
}

interface Bounds { readonly left: number; readonly top: number; readonly right: number; readonly bottom: number }

interface VisibleNode<ID extends StableID, Shape> {
  readonly id: ID
  readonly depth: number
  readonly shape: Shape
}

function prepareLayout<ID extends StableID>(view: HierarchyView<ID>, accept: () => void): ChartResult<PreparedChartLayout<ID>> {
  return view.layout === 'treemap' ? prepareTreemap(view, accept) : prepareSunburst(view, accept)
}

function collectVisible<ID extends StableID, Shape>(view: HierarchyView<ID>, initial: Shape,
  split: (shape: Shape, depth: number) => { readonly start: number; readonly end: number; child(start: number, end: number): Shape },
): ChartResult<readonly VisibleNode<ID, Shape>[]> {
  const { hierarchy, root, limit } = view
  const visible: VisibleNode<ID, Shape>[] = []
  const stack: VisibleNode<ID, Shape>[] = []
  if ((hierarchy.records.get(root)?.weight ?? 0) > 0) stack.push({ id: root, depth: 0, shape: initial })
  while (stack.length > 0) {
    const node = stack.pop() as VisibleNode<ID, Shape>
    const children = hierarchy.positiveChildren.get(node.id)
    if (node.depth !== 0 || children === undefined) visible.push(node)
    if (children === undefined || node.depth === limit) continue
    const count = visible.length + stack.length + children.length
    if (count > MAXIMUM_CHART_REPRESENTATIVES) return visibleCeiling(count, MAXIMUM_CHART_REPRESENTATIVES)
    const weight = hierarchy.records.get(node.id)?.weight as number
    const { start, end, child } = split(node.shape, node.depth)
    let edge = end
    for (let index = children.length - 1; index >= 0; index--) {
      const id = children[index] as ID
      const boundary = index === 0 ? start : Math.max(start, edge - (end - start) * ((hierarchy.records.get(id)?.weight as number) / weight))
      stack.push({ id, depth: node.depth + 1, shape: child(boundary, edge) })
      edge = boundary
    }
  }
  return chartOK(visible)
}

function prepareTreemap<ID extends StableID>(view: HierarchyView<ID>, accept: () => void): ChartResult<PreparedChartLayout<ID>> {
  const result = collectVisible(view, { left: 0, top: 0, right: 1, bottom: 1 }, (bounds, depth) => depth % 2 === 1
    ? { start: bounds.top, end: bounds.bottom, child: (top, bottom) => ({ ...bounds, top, bottom }) }
    : { start: bounds.left, end: bounds.right, child: (left, right) => ({ ...bounds, left, right }) })
  if (!result.ok) return result
  const visible = result.value
  const path: number[] = []
  const holders = Uint32Array.from(visible, ({ depth }, index) => {
    path[depth] = index
    return path[depth - 1] ?? index
  })
  return chartOK({
    identities: Object.freeze(visible.map((node) => node.id)),
    accept,
    project(_viewport, plot, maximum) {
      if (visible.length > maximum) return visibleCeiling(visible.length, maximum)
      const rectangles = new Float32Array(visible.length * 4)
      const { spacing, hierarchy, limit } = view
      // Visible nodes arrive in preorder, so a shown parent's content box is ready before its children.
      const parents = spacing && new Map<ID, { readonly shape: Bounds; readonly x: number; readonly y: number; readonly width: number; readonly height: number }>()
      for (let index = 0; index < visible.length; index++) {
        const { id, depth, shape } = visible[index]!
        const { left, top, right, bottom } = shape
        const parent = parents?.get(hierarchy.records.get(id)?.parentID as ID)
        let x: number, y: number, width: number, height: number
        if (parent) {
          const scaleX = parent.width / (parent.shape.right - parent.shape.left), scaleY = parent.height / (parent.shape.bottom - parent.shape.top)
          x = parent.x + (left - parent.shape.left) * scaleX
          y = parent.y + (top - parent.shape.top) * scaleY
          width = (right - left) * scaleX
          height = (bottom - top) * scaleY
        } else {
          x = plot.x + left * plot.width
          y = plot.y + top * plot.height
          width = (right - left) * plot.width
          height = (bottom - top) * plot.height
        }
        if (spacing && parents) {
          const gap = Math.max(0, Math.min(spacing.gap, width * 0.06, height * 0.06))
          x += gap; y += gap; width -= gap * 2; height -= gap * 2
          if (depth < limit && hierarchy.positiveChildren.has(id) && right > left && bottom > top) {
            const header = chartTreemapHeader(spacing.header, width, height)
            const inset = Math.max(0, Math.min(spacing.padding, width * 0.08, height * 0.08))
            parents.set(id, { shape, x: x + inset, y: y + header, width: width - inset * 2, height: height - header - inset })
          }
        }
        rectangles[index * 4] = x
        rectangles[index * 4 + 1] = y
        rectangles[index * 4 + 2] = width
        rectangles[index * 4 + 3] = height
      }
      const batch: ChartRectangleBatch = Object.freeze({ type: 'rectangle', layerIndex: 0, hit: 'exact', rectangles, holders, ...hierarchyMarks(visible.length) })
      return chartOK({ profile: 'cartesian-segment', batches: Object.freeze(visible.length === 0 ? [] : [batch]),
        diagnostics: hierarchyDiagnostics(view, visible.length) })
    },
  })
}

function prepareSunburst<ID extends StableID>(view: HierarchyView<ID>, accept: () => void): ChartResult<PreparedChartLayout<ID>> {
  const result = collectVisible(view, { start: 0, end: Math.PI * 2 }, (span) => ({ ...span, child: (start, end) => ({ start, end }) }))
  if (!result.ok) return result
  const visible = result.value
  const rings = visible.reduce((deepest, node) => Math.max(deepest, node.depth), 1)
  return chartOK({
    identities: Object.freeze(visible.map((node) => node.id)),
    accept,
    project(_viewport, plot, maximum) {
      if (visible.length > maximum) return visibleCeiling(visible.length, maximum)
      const arcs = new Float32Array(visible.length * 6)
      const centerX = plot.x + plot.width / 2
      const centerY = plot.y + plot.height / 2
      const thickness = Math.min(plot.width, plot.height) / (2 * rings)
      for (let index = 0; index < visible.length; index++) {
        const node = visible[index]!
        const ring = Math.max(0, node.depth - 1)
        const offset = index * 6
        arcs[offset] = centerX
        arcs[offset + 1] = centerY
        arcs[offset + 2] = ring * thickness
        arcs[offset + 3] = (ring + 1) * thickness
        arcs[offset + 4] = node.shape.start
        arcs[offset + 5] = node.shape.end
      }
      const batch: ChartArcBatch = Object.freeze({ type: 'arc', layerIndex: 0, hit: 'outer-first', arcs, ...hierarchyMarks(visible.length) })
      return chartOK({ profile: 'radial-segment', coordinate: 'radial', batches: Object.freeze(visible.length === 0 ? [] : [batch]),
        diagnostics: hierarchyDiagnostics(view, visible.length) })
    },
  })
}

function hierarchyMarks(count: number) {
  const colors = new Uint8Array(count * 4)
  for (let index = 0; index < count; index++) {
    colors.set(NODE_PALETTE[index % NODE_PALETTE.length]!, index * 4)
    colors[index * 4 + 3] = 255
  }
  return { colors, identityIndices: Uint32Array.from({ length: count }, (_, index) => index) }
}

function hierarchyDiagnostics(view: HierarchyView<StableID>, count: number) {
  return Object.freeze({ sourceDatums: view.hierarchy.tree.size, emittedPrimitives: count, representedDatums: count, fullSourceScans: 0 })
}

function visibleCeiling<T>(actual: number, ceiling: number): ChartResult<T> {
  return chartFail('resource-rejection', 'chart-projection-ceiling-exceeded', 'Visible hierarchy nodes exceed the representative limit.', { actual, ceiling })
}

function invalidHierarchy<T>(message: string): ChartResult<T> { return chartFail('construction', 'chart-definition-invalid', message) }
function disposedHierarchy<T>(): ChartResult<T> { return chartFail('transition-rejection', 'chart-controller-disposed', 'Chart hierarchy is disposed.') }
