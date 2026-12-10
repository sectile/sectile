import type { Result, StableID, SectileError } from '@sectile/core';
import type { VirtualErrorCode } from '@sectile/virtual';
import type {
  VirtualPlacement,
  VirtualRect,
  VirtualPoint,
  VirtualLayoutStrategy,
  VirtualInsets,
  VirtualLayoutPlan,
  VirtualLayoutMutation,
  VirtualScrollAlignment,
} from '@sectile/virtual/layout';

export type DOMVirtualResult<T> = Result<T, VirtualErrorCode>;

export interface VirtualizerEnvironment {
  requestFrame(callback: FrameRequestCallback): number;
  cancelFrame(handle: number): void;
  createResizeObserver(callback: ResizeObserverCallback): ResizeObserver;
}

export interface VirtualMeasurementContext<State, ID extends StableID> {
  readonly element: HTMLElement;
  readonly entry: ResizeObserverEntry;
  readonly placement: VirtualPlacement<ID>;
  readonly state: State;
}

export type VirtualMeasurementResolver<
  State,
  ID extends StableID,
  Measurement,
> = (
  context: VirtualMeasurementContext<State, ID>,
) => Measurement | readonly Measurement[] | null;

export type VirtualMeasurementBatchResolver<State, ID extends StableID, Measurement> = (
  state: State,
  entries: readonly Omit<VirtualMeasurementContext<State, ID>, 'state'>[],
) => readonly Measurement[];

export type VirtualScrollport = HTMLElement | Document;

export type VirtualViewportReader = (scrollport: VirtualScrollport) => VirtualRect;

export type VirtualScrollWriter = (
  scrollport: VirtualScrollport,
  point: VirtualPoint,
) => void;

export interface VirtualizerOptions<
  State,
  ID extends StableID,
  Measurement,
  Mutation,
> {
  readonly scrollport: VirtualScrollport;
  readonly surface: HTMLElement;
  readonly state: State;
  readonly strategy: VirtualLayoutStrategy<State, ID, Measurement, Mutation>;
  /** Base distance outside the viewport. Participating strategies can reserve more in the direction of native scroll. A zero side disables its reservation. */
  readonly overscan?: number | Partial<VirtualInsets>;
  readonly viewportInsets?: number | Partial<VirtualInsets>;
  readonly measure?: VirtualMeasurementResolver<State, ID, Measurement>;
  /** Resolves current observer entries together instead of calling measure per item. */
  readonly measureBatch?: VirtualMeasurementBatchResolver<State, ID, Measurement>;
  /** Initially observe registered items when a resolver is available. Defaults to true. */
  readonly measureItems?: boolean;
  readonly readViewport?: VirtualViewportReader;
  readonly writeScroll?: VirtualScrollWriter;
  readonly environment?: VirtualizerEnvironment;
  readonly onPlanChange?: (
    plan: VirtualLayoutPlan<ID>,
    connection: VirtualizerConnection<State, ID, Measurement, Mutation>,
  ) => void;
  readonly onStateChange?: (state: State) => void;
  readonly onError?: (error: SectileError<VirtualErrorCode>) => void;
}

export type VirtualizerPlanChangeHandler<ID extends StableID = StableID> =
  NonNullable<
    VirtualizerOptions<unknown, ID, unknown, unknown>['onPlanChange']
  >;

export type VirtualizerStateChangeHandler<State> = NonNullable<
  VirtualizerOptions<State, StableID, unknown, unknown>['onStateChange']
>;

export type VirtualizerErrorHandler = NonNullable<
  VirtualizerOptions<unknown, StableID, unknown, unknown>['onError']
>;

export interface VirtualizerConnection<
  State,
  ID extends StableID,
  Measurement,
  Mutation,
> {
  getState(): State;
  getPlan(): VirtualLayoutPlan<ID>;
  setState(state: State): DOMVirtualResult<VirtualLayoutPlan<ID>>;
  setOverscan(
    overscan?: number | Partial<VirtualInsets>,
  ): DOMVirtualResult<VirtualLayoutPlan<ID>>;
  setViewportInsets(
    viewportInsets?: number | Partial<VirtualInsets>,
  ): DOMVirtualResult<VirtualLayoutPlan<ID>>;
  registerFrame(element: HTMLElement): () => void;
  registerItem(element: HTMLElement, id: ID): () => void;
  measure(
    measurements: readonly Measurement[],
  ): DOMVirtualResult<VirtualLayoutMutation<State>>;
  mutate(mutation: Mutation, options?: VirtualizerMutationOptions): DOMVirtualResult<VirtualLayoutMutation<State>>;
  /** Returns the accepted physical point. If pending measurements change the
   * physical range, settlement follows the plan's surface-size commit.
   * Measured targets retain alignment until independent scrolling, state
   * replacement, target removal, or disconnection. */
  scrollTo(
    id: ID,
    alignment?: VirtualScrollAlignment,
  ): DOMVirtualResult<VirtualPoint>;
  refresh(): void;
  /** Lets a renderer settle a deferred correction after it applies the plan's size. */
  settleSurface(): void;
  /** Refreshes native observations after a measurement context changes. */
  refreshItemMeasurements(): void;
  flush(): DOMVirtualResult<VirtualLayoutPlan<ID>>;
  disconnect(): void;
}

export interface VirtualizerMutationOptions {
  /** Reconfigures native item observations after the new layout is accepted. */
  readonly measureItems?: boolean;
}

export interface VirtualItemStyleOptions {
  readonly width?: boolean;
  readonly height?: boolean;
}
