import type { StableID } from '@sectile/core';
import { unwrap } from '@sectile/core/result';
import { tryCreateTree, type Tree, type TreeNodeInput } from '@sectile/core/tree';
import type { RevisionSnapshot } from '@sectile/core/revision';
import type { ChartController } from './controller.js';
import type { ChartControlledValues, ChartState } from './interaction.js';
import type { ChartLimits } from './model.js';
import type { ChartResult } from './result.js';
import { tryCreatePreparedChartController, type PreparedChartLayout } from './internal/interaction/controller.js';
import { DEFAULT_CHART_LIMITS, tryNormalizeChartLimits } from './internal/model/limits.js';
import { chartFail, chartOK } from './internal/result.js';
import type { ChartRectangleBatch } from './projection.js';

export interface ChartHierarchyNode<ID extends StableID = StableID> extends TreeNodeInput<ID> {
  readonly weight?: number;
  readonly label?: string;
}

export interface ChartHierarchyDefinition<ID extends StableID = StableID> {
  readonly nodes: readonly ChartHierarchyNode<ID>[];
  readonly rootID?: ID;
  readonly visibleDepth?: number;
}

export interface ChartHierarchyOptions<ID extends StableID = StableID> extends ChartHierarchyDefinition<ID> {
  readonly limits?: ChartLimits;
  readonly initialValues?: Omit<ChartControlledValues<ID>, 'view'>;
  readonly controlled?: Omit<ChartControlledValues<ID>, 'view'>;
}

export interface ChartHierarchyDatum<ID extends StableID = StableID> {
  readonly id: ID;
  readonly parentID: ID | null;
  readonly label: string;
  readonly weight: number;
  readonly depth: number;
}

export interface ChartHierarchyController<ID extends StableID = StableID> {
  readonly controller: ChartController<ID>;
  getRoot(): ID | null;
  getPath(id: ID): readonly ID[] | null;
  getDatum(id: ID): ChartHierarchyDatum<ID> | null;
  setRoot(id: ID, expectedRevision?: number): ChartResult<RevisionSnapshot<ChartState<ID>>>;
  replace(definition: ChartHierarchyDefinition<ID>, expectedRevision?: number): ChartResult<RevisionSnapshot<ChartState<ID>>>;
}

interface Hierarchy<ID extends StableID> {
  readonly tree: Tree<ID>;
  readonly root: ID;
  readonly records: ReadonlyMap<ID, ChartHierarchyDatum<ID>>;
  readonly positiveChildren: ReadonlyMap<ID, readonly ID[]>;
}

interface HierarchyView<ID extends StableID> {
  readonly hierarchy: Hierarchy<ID>;
  readonly root: ID;
  readonly limit: number;
}

const MAXIMUM_DEPTH = 64;
const NODE_PALETTE = [
  [57, 104, 175], [45, 128, 112], [152, 97, 170], [175, 106, 72], [76, 117, 147],
] as const;

export function createChartHierarchyController<ID extends StableID>(options: ChartHierarchyOptions<ID>): ChartHierarchyController<ID> {
  return unwrap(tryCreateChartHierarchyController(options));
}

export function tryCreateChartHierarchyController<ID extends StableID>(options: ChartHierarchyOptions<ID>): ChartResult<ChartHierarchyController<ID>> {
  if (options === null || typeof options !== 'object') return invalidHierarchy('A chart hierarchy requires one rooted tree.');
  const limits = tryNormalizeChartLimits(options.limits ?? {}, DEFAULT_CHART_LIMITS);
  if (!limits.ok) return limits;
  const prepared = prepareHierarchy(options.nodes, limits.value);
  if (!prepared.ok) return prepared;
  const initial = createHierarchyView(prepared.value, options.rootID === undefined ? prepared.value.root : options.rootID,
    options.visibleDepth === undefined ? 2 : options.visibleDepth);
  if (!initial.ok) return initial;
  let current: HierarchyView<ID> | null = initial.value;
  const layout = (view: HierarchyView<ID>): PreparedChartLayout<ID> => prepareTreemap(view, () => { current = view; });
  const result = tryCreatePreparedChartController(layout(initial.value), limits.value, options.initialValues, options.controlled, () => { current = null; });
  if (!result.ok) return result;
  const owner = result.value;
  return chartOK(Object.freeze({
    controller: owner.controller,
    getRoot: () => current?.root ?? null,
    getDatum: (id: ID) => current?.hierarchy.records.get(id) ?? null,
    getPath: (id: ID) => {
      const ancestors = current?.hierarchy.tree.ancestorsOf(id);
      return ancestors == null ? null : Object.freeze([...ancestors].reverse().concat(id));
    },
    setRoot: (id: ID, expectedRevision?: number): ChartResult<RevisionSnapshot<ChartState<ID>>> => {
      if (current === null) return disposedHierarchy();
      if (id === current.root && (expectedRevision === undefined || expectedRevision === owner.controller.getSnapshot().revision)) {
        return chartOK(owner.controller.getSnapshot());
      }
      const next = createHierarchyView(current.hierarchy, id, current.limit);
      return next.ok ? owner.replace(layout(next.value), expectedRevision) : next;
    },
    replace: (definition: ChartHierarchyDefinition<ID>, expectedRevision?: number): ChartResult<RevisionSnapshot<ChartState<ID>>> => {
      if (current === null) return disposedHierarchy();
      if (definition === null || typeof definition !== 'object') return invalidHierarchy('A chart hierarchy requires one rooted tree.');
      const next = prepareHierarchy(definition.nodes, limits.value);
      if (!next.ok) return next;
      const root = definition.rootID === undefined ? (next.value.tree.has(current.root) ? current.root : next.value.root) : definition.rootID;
      const view = createHierarchyView(next.value, root, definition.visibleDepth === undefined ? current.limit : definition.visibleDepth);
      return view.ok ? owner.replace(layout(view.value), expectedRevision) : view;
    },
  }));
}

function prepareHierarchy<ID extends StableID>(nodes: readonly ChartHierarchyNode<ID>[], limits: Readonly<Required<ChartLimits>>): ChartResult<Hierarchy<ID>> {
  if (!Array.isArray(nodes)) return invalidHierarchy('Chart hierarchy nodes must be an array.');
  if (nodes.length > limits.maxDatums) return chartFail('resource-rejection', 'chart-datum-ceiling-exceeded', 'Chart hierarchy exceeds its datum ceiling.');
  const inputs: ChartHierarchyNode<ID>[] = [];
  const source = new Map<ID, ChartHierarchyNode<ID>>();
  try {
    for (const node of nodes) {
      if (node === null || typeof node !== 'object') return invalidHierarchy('Chart hierarchy nodes must be objects.');
      const { id, parentID, weight, label } = node;
      if (label !== undefined && typeof label !== 'string') return invalidHierarchy('Chart hierarchy labels must be strings.');
      if (weight !== undefined && (!Number.isFinite(weight) || weight < 0)) return invalidHierarchy('Chart hierarchy weights must be finite and non-negative.');
      const captured: ChartHierarchyNode<ID> = { id, parentID, ...(weight === undefined ? {} : { weight }), ...(label === undefined ? {} : { label }) };
      inputs.push(captured);
      source.set(id, captured);
    }
  } catch { return invalidHierarchy('Chart hierarchy node fields must be readable.'); }
  const tree = tryCreateTree(inputs, { maxItems: limits.maxDatums, maxIDCodeUnits: limits.maxIDCodeUnits, maxDepth: MAXIMUM_DEPTH });
  if (!tree.ok) return invalidHierarchy(tree.error.message);
  if (tree.value.roots.size !== 1) return invalidHierarchy('Chart hierarchies must have exactly one root.');
  const root = tree.value.roots.at(0) as ID;
  const records = new Map<ID, ChartHierarchyDatum<ID>>();
  const positiveChildren = new Map<ID, readonly ID[]>();
  for (const id of tree.value.postorder().ids) {
    const node = source.get(id) as ChartHierarchyNode<ID>;
    const children = tree.value.childrenOf(id)?.ids ?? [];
    const positive: ID[] = [];
    let weight = 0;
    if (children.length === 0) {
      if (node.weight === undefined) return invalidHierarchy('Every hierarchy leaf requires a weight.');
      weight = node.weight;
    } else {
      for (const child of children) {
        const childWeight = records.get(child)?.weight ?? 0;
        if (childWeight > 0) positive.push(child);
        weight += childWeight;
      }
      if (!Number.isFinite(weight)) return invalidHierarchy('Hierarchy branch weights must remain finite.');
    }
    records.set(id, Object.freeze({ id, parentID: node.parentID, depth: tree.value.depthOf(id) as number, label: node.label ?? String(id), weight }));
    if (positive.length > 0) positiveChildren.set(id, Object.freeze(positive));
  }
  return chartOK({ tree: tree.value, root, records, positiveChildren });
}

function createHierarchyView<ID extends StableID>(hierarchy: Hierarchy<ID>, root: ID, limit: number): ChartResult<HierarchyView<ID>> {
  if (!hierarchy.tree.has(root)) return invalidHierarchy('The visible hierarchy root must be an existing node.');
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > MAXIMUM_DEPTH) return invalidHierarchy('Hierarchy visible depth must be from one through 64.');
  return chartOK({ hierarchy, root, limit });
}

interface VisibleNode<ID extends StableID> {
  readonly id: ID;
  readonly depth: number;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

function prepareTreemap<ID extends StableID>(view: HierarchyView<ID>, accept: () => void): PreparedChartLayout<ID> {
  const { hierarchy, root, limit } = view;
  const initial = { id: root, depth: 0, x: 0, y: 0, width: 1, height: 1 };
  const visible: VisibleNode<ID>[] = [];
  const stack: VisibleNode<ID>[] = [];
  if ((hierarchy.records.get(root)?.weight ?? 0) > 0) stack.push(initial);
  while (stack.length > 0) {
    const node = stack.pop() as VisibleNode<ID>;
    const children = hierarchy.positiveChildren.get(node.id);
    if (node.depth !== 0 || children === undefined) visible.push(node);
    if (children === undefined || node.depth === limit) continue;
    const weight = hierarchy.records.get(node.id)?.weight as number;
    const vertical = node.depth % 2 === 1;
    const size = vertical ? node.height : node.width;
    const start = vertical ? node.y : node.x;
    let edge = start + size;
    for (let index = children.length - 1; index >= 0; index--) {
      const id = children[index] as ID;
      const boundary = index === 0 ? start : Math.max(start, edge - size * ((hierarchy.records.get(id)?.weight as number) / weight));
      stack.push(vertical ? { ...node, id, depth: node.depth + 1, y: boundary, height: edge - boundary }
        : { ...node, id, depth: node.depth + 1, x: boundary, width: edge - boundary });
      edge = boundary;
    }
  }
  const identities = Object.freeze(visible.map((node) => node.id));
  return {
    identities,
    accept,
    project(_viewport, plot, maximum) {
      if (visible.length > maximum) return chartFail('resource-rejection', 'chart-projection-ceiling-exceeded', 'Visible hierarchy nodes exceed the representative limit.',
        { actual: visible.length, ceiling: maximum });
      const rectangles = new Float32Array(visible.length * 4);
      const colors = new Uint8Array(visible.length * 4);
      for (let index = 0; index < visible.length; index++) {
        const node = visible[index] as VisibleNode<ID>;
        rectangles[index * 4] = plot.x + node.x * plot.width;
        rectangles[index * 4 + 1] = plot.y + node.y * plot.height;
        rectangles[index * 4 + 2] = node.width * plot.width;
        rectangles[index * 4 + 3] = node.height * plot.height;
        colors.set(NODE_PALETTE[index % NODE_PALETTE.length] as readonly number[], index * 4);
        colors[index * 4 + 3] = 255;
      }
      const batch: ChartRectangleBatch = Object.freeze({ type: 'rectangle', layerIndex: 0, hit: 'exact', rectangles, colors,
        identityIndices: Uint32Array.from({ length: visible.length }, (_, index) => index) });
      return chartOK({ profile: 'cartesian-segment', batches: Object.freeze(visible.length === 0 ? [] : [batch]), diagnostics: Object.freeze({
        sourceDatums: hierarchy.tree.size, emittedPrimitives: visible.length, representedDatums: visible.length, fullSourceScans: 0,
      }) });
    },
  };
}

function invalidHierarchy<T>(message: string): ChartResult<T> { return chartFail('construction', 'chart-definition-invalid', message); }
function disposedHierarchy<T>(): ChartResult<T> { return chartFail('transition-rejection', 'chart-controller-disposed', 'Chart hierarchy is disposed.'); }
