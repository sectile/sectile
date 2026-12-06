import type { ChartDatumInfo, ChartLimits, ChartProfile } from './contracts.js';
import {
  type ChartLayerBounds,
  type ChartProfileIndex,
  materializePackedLayerValues,
  type PackedChartLayerOwner,
} from './layer-owner.js';
import type { StableID } from '@sectile/core';
import type { Sequence } from '@sectile/core/sequence';

export interface PackedChartLayer<ID extends StableID = StableID> {
  readonly id: ID;
  readonly profile: ChartProfile;
  readonly identityIndices: Uint32Array;
  readonly identityOffset: number;
  readonly values: Float64Array;
  readonly stride: number;
  readonly owner: PackedChartLayerOwner<ID>;
  readonly index: ChartProfileIndex;
}

export interface ChartCartesianBounds {
  readonly hasValues: boolean;
  readonly minimumX: number;
  readonly maximumX: number;
  readonly minimumY: number;
  readonly maximumY: number;
}

export interface ChartModelData<ID extends StableID = StableID> {
  readonly limits: Required<ChartLimits>;
  readonly identities: Sequence<ID>;
  readonly layerIndex: ReadonlyMap<ID, number>;
  readonly layers: readonly PackedChartLayer<ID>[];
  readonly cartesianBounds: ChartCartesianBounds;
  readonly datumSemantics: ReadonlyMap<ID, ChartLayerDatumSemantics>;
}

export interface ChartDatumColumns {
  readonly kind: ChartDatumInfo['kind'];
  readonly x?: ArrayLike<NonNullable<ChartDatumInfo['x']>>;
  readonly y?: ArrayLike<NonNullable<ChartDatumInfo['y']>>;
  readonly value?: Float64Array;
  readonly valueAxis?: 'x' | 'y';
  readonly end?: Float64Array;
  readonly start?: Float64Array;
  readonly role?: readonly NonNullable<ChartDatumInfo['role']>[];
  readonly delta?: Float64Array;
  readonly upper?: Float64Array;
  readonly summaries?: Float64Array;
  readonly size?: Float64Array;
}

export interface ChartLayerDatumSemantics {
  readonly columns: ChartDatumColumns;
  readonly revision: number;
}

export function reconcileChartDatumColumns(columns: ChartDatumColumns, previous?: ChartLayerDatumSemantics): ChartLayerDatumSemantics {
  const before = previous?.columns;
  if (before?.kind === columns.kind && before.valueAxis === columns.valueAxis && sameColumn(before.x, columns.x)
    && sameColumn(before.y, columns.y) && sameColumn(before.value, columns.value) && sameColumn(before.end, columns.end)
    && sameColumn(before.start, columns.start) && sameColumn(before.role, columns.role) && sameColumn(before.delta, columns.delta)
    && sameColumn(before.upper, columns.upper) && sameColumn(before.summaries, columns.summaries) && sameColumn(before.size, columns.size)) {
    return previous as ChartLayerDatumSemantics;
  }
  return { columns, revision: previous === undefined ? 0 : previous.revision + 1 };
}

function sameColumn(a?: ArrayLike<number | string>, b?: ArrayLike<number | string>): boolean {
  if (a === b) return true;
  if (a === undefined || b === undefined || a.length !== b.length) return false;
  for (let index = 0; index < a.length; index += 1) if (!Object.is(a[index], b[index])) return false;
  return true;
}

const modelData = new WeakMap<object, ChartModelData>();

const localIdentityIndices = new WeakMap<object, Uint32Array>();

const materializedValues = new WeakMap<object, Float64Array>();

export function createPackedChartLayerView<ID extends StableID>(
  owner: PackedChartLayerOwner<ID>,
  identityOffset: number,
): PackedChartLayer<ID> {
  let identityIndices = localIdentityIndices.get(owner);
  if (identityIndices === undefined) {
    identityIndices = Uint32Array.from({ length: owner.size }, (_, index) => index);
    localIdentityIndices.set(owner, identityIndices);
  }
  const view = {
    id: owner.id,
    profile: owner.profile,
    identityIndices,
    identityOffset,
    get values(): Float64Array {
      const retained = materializedValues.get(owner);
      if (retained !== undefined) return retained;
      const values = materializePackedLayerValues(owner);
      materializedValues.set(owner, values);
      return values;
    },
    stride: owner.stride,
    owner,
    index: owner.index,
  };
  return Object.freeze(view);
}

export function chartCartesianBounds(layers: readonly PackedChartLayer[]): ChartCartesianBounds {
  let hasValues = false;
  let minimumX = Number.POSITIVE_INFINITY;
  let maximumX = Number.NEGATIVE_INFINITY;
  let minimumY = Number.POSITIVE_INFINITY;
  let maximumY = Number.NEGATIVE_INFINITY;
  for (const layer of layers) {
    const bounds: ChartLayerBounds = layer.owner.bounds;
    if (!bounds.hasValues) continue;
    hasValues = true;
    minimumX = Math.min(minimumX, bounds.minimumX);
    maximumX = Math.max(maximumX, bounds.maximumX);
    minimumY = Math.min(minimumY, bounds.minimumY);
    maximumY = Math.max(maximumY, bounds.maximumY);
  }
  return Object.freeze({ hasValues, minimumX, maximumX, minimumY, maximumY });
}

export function bindChartModelData<ID extends StableID>(owner: object, data: ChartModelData<ID>): void {
  modelData.set(owner, data);
}

export function getChartModelData<ID extends StableID>(owner: object): ChartModelData<ID> {
  const data = modelData.get(owner);
  if (data === undefined) throw new Error('Chart model data is unavailable.');
  return data as ChartModelData<ID>;
}
