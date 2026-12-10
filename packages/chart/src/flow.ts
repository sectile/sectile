import { validateStableID, type StableID } from '@sectile/core/identity';
import { unwrap } from '@sectile/core/result';
import type { RevisionSnapshot } from '@sectile/core/revision';
import type { ChartResult } from './result.js';
import { tryCreatePreparedChartController, type ChartController, type PreparedChartLayout } from './internal/interaction/interaction.controller.js';
import type { ChartControlledValues, ChartState } from './internal/interaction/interaction.state.js';
import type { ChartPlotRect } from './internal/layout/layout.contracts.js';
import type { ChartLimits } from './internal/model/model.contracts.js';
import { DEFAULT_CHART_LIMITS, tryNormalizeChartLimits } from './internal/model/model.limits.js';
import { FilledPathWriter, filledVertexLimit } from './internal/projection/filled-path.js';
import type { ChartProjection, ChartRectangleBatch } from './internal/projection/project.js';
import { chartFail, chartOK } from './internal/chart.result.js';

export interface ChartFlowNode<ID extends StableID = StableID> {
  readonly id: ID;
  readonly label?: string;
}

export interface ChartFlowStage<ID extends StableID = StableID> {
  readonly id: ID;
  readonly nodes: readonly ChartFlowNode<ID>[];
}

export interface ChartFlowLink<ID extends StableID = StableID> {
  readonly id: ID;
  readonly source: ID;
  readonly target: ID;
  readonly weight: number;
  readonly label?: string;
}

export interface ChartFlowDefinition<ID extends StableID = StableID> {
  readonly stages: readonly ChartFlowStage<ID>[];
  readonly links: readonly ChartFlowLink<ID>[];
}

export interface ChartFlowOptions<ID extends StableID = StableID> extends ChartFlowDefinition<ID> {
  readonly limits?: ChartLimits;
  readonly initialValues?: Omit<ChartControlledValues<ID>, 'view'>;
  readonly controlled?: Omit<ChartControlledValues<ID>, 'view'>;
}

export type ChartFlowDatum<ID extends StableID = StableID> =
  | (Required<ChartFlowLink<ID>> & { readonly kind: 'link' })
  | (Required<ChartFlowNode<ID>> & {
    readonly kind: 'node'; readonly stageID: ID; readonly weight: number;
    readonly incomingWeight: number; readonly outgoingWeight: number;
  });

export interface ChartFlowController<ID extends StableID = StableID> {
  readonly controller: ChartController<ID>;
  getDatum(id: ID): ChartFlowDatum<ID> | null;
  replace(definition: ChartFlowDefinition<ID>, expectedRevision?: number): ChartResult<RevisionSnapshot<ChartState<ID>>>;
}

interface FlowNode<ID extends StableID> {
  readonly id: ID;
  readonly label: string;
  readonly stage: number;
  incoming: number;
  outgoing: number;
  index: number;
}

interface FlowStage<ID extends StableID> {
  readonly nodes: readonly FlowNode<ID>[];
  readonly weight: number;
}

interface FlowLink<ID extends StableID> {
  readonly source: FlowNode<ID>;
  readonly target: FlowNode<ID>;
  readonly weight: number;
}

interface Flow<ID extends StableID> {
  readonly stages: readonly FlowStage<ID>[];
  readonly links: readonly FlowLink<ID>[];
  readonly records: ReadonlyMap<ID, ChartFlowDatum<ID>>;
  readonly identities: readonly ID[];
  readonly nodeCount: number;
  readonly maximumStageWeight: number;
}

const RIBBON_SEGMENTS = 7;
const NODE_COLOR = [32, 65, 98, 255] as const;

export function createChartFlowController<ID extends StableID>(options: ChartFlowOptions<ID>): ChartFlowController<ID> {
  return unwrap(tryCreateChartFlowController(options));
}

export function tryCreateChartFlowController<ID extends StableID>(options: ChartFlowOptions<ID>): ChartResult<ChartFlowController<ID>> {
  if (options === null || typeof options !== 'object') return invalidFlow('Chart flow requires stages and links.');
  const limits = tryNormalizeChartLimits(options.limits ?? {}, DEFAULT_CHART_LIMITS);
  if (!limits.ok) return limits;
  const initial = prepareFlow(options, limits.value);
  if (!initial.ok) return initial;
  let current: Flow<ID> | null = initial.value;
  const layout = (flow: Flow<ID>): PreparedChartLayout<ID> => ({
    identities: flow.identities,
    project: (_viewport, plot, maximum) => projectFlow(flow, plot, maximum),
    accept: () => { current = flow; },
  });
  const owner = tryCreatePreparedChartController(layout(initial.value), limits.value, options.initialValues, options.controlled, () => { current = null; });
  if (!owner.ok) return owner;
  return chartOK(Object.freeze({
    controller: owner.value.controller,
    getDatum: (id: ID) => current?.records.get(id) ?? null,
    replace(definition: ChartFlowDefinition<ID>, expectedRevision?: number) {
      return owner.value.replace(() => {
        const next = prepareFlow(definition, limits.value);
        return next.ok ? chartOK(layout(next.value)) : next;
      }, expectedRevision);
    },
  }));
}

function prepareFlow<ID extends StableID>(definition: ChartFlowDefinition<ID>, limits: Readonly<Required<ChartLimits>>): ChartResult<Flow<ID>> {
  if (definition === null || typeof definition !== 'object') return invalidFlow('Chart flow requires stages and links.');
  try {
    const { stages, links } = definition;
    if (!Array.isArray(stages) || stages.length < 2 || stages.length > 64 || !Array.isArray(links)) {
      return invalidFlow('Chart flow requires two through 64 stages and an array of links.');
    }
    const nodeGroups: Array<readonly ChartFlowNode<ID>[]> = [];
    const stageIDs: ID[] = [];
    const knownStages = new Set<ID>();
    let total = links.length;
    for (const stage of stages as readonly ChartFlowStage<ID>[]) {
      const { id, nodes } = stage;
      if (validateStableID(id, limits.maxIDCodeUnits) !== null || knownStages.has(id) || !Array.isArray(nodes)) {
        return invalidFlow('Every flow stage needs a distinct stable ID and a node array.');
      }
      total += nodes.length;
      if (total > limits.maxDatums) return chartFail('resource-rejection', 'chart-datum-ceiling-exceeded', 'Flow nodes and links exceed the datum ceiling.');
      knownStages.add(id);
      stageIDs.push(id);
      nodeGroups.push(nodes);
    }
    const nodesByID = new Map<ID, FlowNode<ID>>();
    const nodesByStage: FlowNode<ID>[][] = [];
    for (const [stage, nodes] of nodeGroups.entries()) {
      const group: FlowNode<ID>[] = [];
      for (const { id, label } of nodes) {
        if (validateStableID(id, limits.maxIDCodeUnits) !== null || nodesByID.has(id) || (label !== undefined && typeof label !== 'string')) {
          return invalidFlow('Every flow node needs a distinct stable ID and a valid label.');
        }
        const node: FlowNode<ID> = { id, label: label ?? String(id), stage, incoming: 0, outgoing: 0, index: -1 };
        nodesByID.set(id, node);
        group.push(node);
      }
      nodesByStage.push(group);
    }
    const records = new Map<ID, ChartFlowDatum<ID>>();
    const visibleLinks: FlowLink<ID>[] = [];
    const linkIDs: ID[] = [];
    for (const link of links as readonly ChartFlowLink<ID>[]) {
      const { id, source: sourceID, target: targetID, weight, label } = link;
      if (validateStableID(id, limits.maxIDCodeUnits) !== null || nodesByID.has(id) || records.has(id)) {
        return invalidFlow('Flow links and nodes need distinct stable IDs.');
      }
      const source = nodesByID.get(sourceID), target = nodesByID.get(targetID);
      if (source === undefined || target === undefined || source.stage >= target.stage) {
        return invalidFlow('Flow links must connect nodes in strictly increasing stage order.');
      }
      if (!Number.isFinite(weight) || weight < 0 || (label !== undefined && typeof label !== 'string')) {
        return invalidFlow('Flow links need finite non-negative weights and valid labels.');
      }
      source.outgoing += weight;
      target.incoming += weight;
      if (!Number.isFinite(source.outgoing) || !Number.isFinite(target.incoming)) return invalidFlow('Flow totals must remain finite.');
      records.set(id, Object.freeze({ kind: 'link', id, source: sourceID, target: targetID, weight,
        label: label ?? `${source.label} → ${target.label}, ${weight}` }));
      if (weight > 0) { visibleLinks.push({ source, target, weight }); linkIDs.push(id); }
    }
    const identities: ID[] = [];
    const flowStages: FlowStage<ID>[] = [];
    let maximumStageWeight = 0;
    for (const [index, nodes] of nodesByStage.entries()) {
      const drawable: FlowNode<ID>[] = [];
      let stageWeight = 0;
      for (const node of nodes) {
        const weight = nodeWeight(node);
        records.set(node.id, Object.freeze({ kind: 'node', id: node.id, label: node.label, stageID: stageIDs[index]!, weight,
          incomingWeight: node.incoming, outgoingWeight: node.outgoing }));
        if (weight === 0) continue;
        stageWeight += weight;
        if (!Number.isFinite(stageWeight)) return invalidFlow('Flow stage totals must remain finite.');
        node.index = identities.length;
        identities.push(node.id);
        drawable.push(node);
      }
      maximumStageWeight = Math.max(maximumStageWeight, stageWeight);
      flowStages.push({ nodes: drawable, weight: stageWeight });
    }
    return chartOK({ stages: flowStages, links: visibleLinks, records, nodeCount: identities.length,
      identities: Object.freeze(identities.concat(linkIDs)), maximumStageWeight });
  } catch {
    return invalidFlow('Chart flow fields must be readable.');
  }
}

function projectFlow<ID extends StableID>(flow: Flow<ID>, plot: ChartPlotRect, maximum: number):
  ChartResult<Pick<ChartProjection<ID>, 'profile' | 'batches' | 'diagnostics'>> {
  const representedDatums = flow.identities.length;
  const vertices = flow.links.length * RIBBON_SEGMENTS * 4;
  const triangles = flow.links.length * RIBBON_SEGMENTS * 2;
  if (representedDatums > maximum || vertices > filledVertexLimit(maximum)) {
    return chartFail('resource-rejection', 'chart-projection-ceiling-exceeded', 'Flow marks or ribbon vertices exceed the projection ceiling.',
      { representedDatums, maximum, vertices, vertexCeiling: filledVertexLimit(maximum) });
  }
  const diagnostics = Object.freeze({ sourceDatums: flow.records.size, representedDatums, emittedPrimitives: flow.nodeCount + triangles,
    fullSourceScans: 0, filledVertices: vertices, filledIndices: triangles * 3 });
  if (representedDatums === 0) return chartOK({ profile: 'layered', batches: Object.freeze([]), diagnostics });

  const gaps = flow.stages.map(({ nodes }) => nodes.length < 2 ? 0 : Math.min(8, plot.height / (2 * (nodes.length - 1))));
  let scale = Number.POSITIVE_INFINITY;
  for (const [index, stage] of flow.stages.entries()) {
    if (stage.weight === 0) continue;
    const available = plot.height - (stage.nodes.length - 1) * gaps[index]!;
    scale = Math.min(scale, available / (stage.weight / flow.maximumStageWeight));
  }
  const extent = (weight: number) => (weight / flow.maximumStageWeight) * scale;
  const nodeWidth = Math.min(18, plot.width / flow.stages.length * 0.4);
  const stageStep = (plot.width - nodeWidth) / (flow.stages.length - 1);
  const incoming = new Float64Array(flow.nodeCount);
  const outgoing = new Float64Array(flow.nodeCount);
  const rectangles = new Float32Array(flow.nodeCount * 4);
  const colors = new Uint8Array(flow.nodeCount * 4);
  for (const [index, stage] of flow.stages.entries()) {
    const x = plot.x + index * stageStep;
    const gap = gaps[index]!;
    let y = plot.y + Math.max(0, (plot.height - extent(stage.weight) - (stage.nodes.length - 1) * gap) / 2);
    for (const node of stage.nodes) {
      const height = extent(nodeWeight(node));
      const offset = node.index * 4;
      rectangles[offset] = x; rectangles[offset + 1] = y;
      rectangles[offset + 2] = nodeWidth; rectangles[offset + 3] = height;
      colors.set(NODE_COLOR, offset);
      incoming[node.index] = y;
      outgoing[node.index] = y;
      y += height + gap;
    }
  }
  const ribbons = new FilledPathWriter(vertices, triangles);
  const corners = new Float64Array(8);
  for (const [index, link] of flow.links.entries()) {
    const thickness = extent(link.weight);
    const fromX = plot.x + link.source.stage * stageStep + nodeWidth;
    const toX = plot.x + link.target.stage * stageStep;
    const fromY = outgoing[link.source.index]!, toY = incoming[link.target.index]!;
    outgoing[link.source.index] = fromY + thickness;
    incoming[link.target.index] = toY + thickness;
    let x = fromX, y = fromY;
    for (let sample = 1; sample <= RIBBON_SEGMENTS; sample++) {
      const t = sample / RIBBON_SEGMENTS;
      const nextX = fromX + t * (toX - fromX);
      const nextY = fromY + t * t * (3 - 2 * t) * (toY - fromY);
      corners[0] = x; corners[1] = y; corners[2] = nextX; corners[3] = nextY;
      corners[4] = nextX; corners[5] = nextY + thickness; corners[6] = x; corners[7] = y + thickness;
      ribbons.append(corners, 4, flow.nodeCount + index);
      x = nextX; y = nextY;
    }
  }
  const nodes: ChartRectangleBatch = Object.freeze({ type: 'rectangle', layerIndex: 1, hit: 'exact', rectangles, colors,
    identityIndices: Uint32Array.from({ length: flow.nodeCount }, (_, index) => index) });
  return chartOK({ profile: 'layered', batches: Object.freeze([ribbons.finish(0), nodes]), diagnostics });
}

function nodeWeight(node: FlowNode<StableID>): number { return Math.max(node.incoming, node.outgoing); }
function invalidFlow<T>(message: string): ChartResult<T> { return chartFail('construction', 'chart-definition-invalid', message); }
