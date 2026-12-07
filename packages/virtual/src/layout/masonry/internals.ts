export interface MasonryLayoutWork {
  readonly representation: 'uniform' | 'materialized' | 'indexed';
  readonly copiedPlacements: number;
  readonly recomputedPlacements: number;
  readonly retainedPlacements: number;
  readonly changedLanes?: number;
  readonly indexedItems?: number;
}

const internalsByState = new WeakMap<object, object>();

export function registerMasonryInternals(state: object, value: object): void {
  internalsByState.set(state, value);
}

export function masonryInternals<Value extends object>(state: object): Value | undefined {
  return internalsByState.get(state) as Value | undefined;
}

export function masonryLayoutWork(state: object): MasonryLayoutWork | null {
  const value = internalsByState.get(state) as {
    readonly kind: 'uniform' | 'packed' | 'indexed';
    readonly extent: number | null;
    readonly recomputeStart: number;
    readonly placements?: readonly unknown[];
    readonly changedLanes?: number;
    readonly indexedItems?: number;
  } | undefined;
  if (value === undefined) return null;
  const retained = value.placements?.length ?? 0;
  return Object.freeze({
    representation: value.kind === 'packed' ? 'materialized' : value.kind,
    copiedPlacements: value.recomputeStart ?? 0,
    recomputedPlacements: retained - (value.recomputeStart ?? 0),
    retainedPlacements: retained,
    ...(value.changedLanes === undefined ? {} : { changedLanes: value.changedLanes }),
    ...(!value.indexedItems ? {} : { indexedItems: value.indexedItems }),
  });
}
