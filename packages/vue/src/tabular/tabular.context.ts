import { computed, inject, provide, shallowRef, type ComputedRef, type InjectionKey, type ShallowRef } from 'vue'
import type { TabularAcceptedViewState, TabularAccessState, TabularColumnState, TabularQuery, TabularRequestState, TabularRow, TabularRowSelection } from '@sectile/tabular'
import { overlayCommittedRows } from '@sectile/tabular/model'
import { stateOf, type VueProfileController } from './tabular.controller.js'
import { captureCollectionSlot } from '../internal/collection.js'
import { useHostID } from '../host-provider.js'

const NO_ROWS: readonly TabularRow[] = Object.freeze([])

interface ProfileSlots {
  readonly rows: readonly TabularRow[]
  root(): Readonly<Record<string, unknown>>
  row<Fields extends object>(fields: Fields): Readonly<Record<string, unknown>> & Readonly<Fields>
}

export interface ProfileContext<State, Event, Command, Connection> {
  readonly controller: VueProfileController<State, Event, Command>
  readonly snapshot: Readonly<ShallowRef<State>>
  readonly acceptedViewState: ComputedRef<TabularAcceptedViewState>
  readonly requestState: ComputedRef<TabularRequestState>
  readonly query: ComputedRef<TabularQuery>
  readonly rowSelection: ComputedRef<TabularRowSelection>
  readonly columnState: ComputedRef<TabularColumnState>
  readonly accessState: ComputedRef<TabularAccessState>
  readonly connection: ShallowRef<Connection | null>
  readonly slots: ProfileSlots
  /** Element id prefix for this table instance, shared by server rendering and the connection. */
  readonly idPrefix: string
}

export function provideProfile<State, Event, Command, Connection>(
  publicKey: InjectionKey<ProfileContext<State, Event, Command, Connection>>,
  privateKey: InjectionKey<ProfileContext<State, Event, Command, Connection>>,
  controller: VueProfileController<State, Event, Command>,
): ProfileContext<State, Event, Command, Connection> {
  const connection = shallowRef<Connection | null>(null)
  const context: ProfileContext<State, Event, Command, Connection> = Object.freeze({
    controller,
    snapshot: controller.snapshot,
    acceptedViewState: controller.acceptedViewState,
    requestState: controller.requestState,
    query: computed(() => stateOf(controller.snapshot.value).query),
    rowSelection: computed(() => stateOf(controller.snapshot.value).rowSelection),
    columnState: computed(() => stateOf(controller.snapshot.value).columnState),
    accessState: computed(() => stateOf(controller.snapshot.value).accessState),
    connection,
    slots: createProfileSlots(controller),
    idPrefix: `sectile-tabular-${useHostID()}`,
  })
  const publicContext = Object.freeze({
    controller: context.controller,
    snapshot: context.snapshot,
    acceptedViewState: context.acceptedViewState,
    requestState: context.requestState,
    query: context.query,
    rowSelection: context.rowSelection,
    columnState: context.columnState,
    accessState: context.accessState,
  }) as ProfileContext<State, Event, Command, Connection>
  provide(publicKey, publicContext)
  provide(privateKey, context)
  return context
}

interface ColumnPartitionsSource {
  getProjection?(): { readonly columns: { readonly start: readonly string[]; readonly center: readonly string[]; readonly end: readonly string[] } }
}

/** The visible columns in display order, rebuilt only when the projection's column partitions are. */
function createVisibleColumns(controller: object): () => readonly string[] {
  let source: object | null = null
  let ids: readonly string[] = Object.freeze([])
  return () => {
    const partitions = (controller as ColumnPartitionsSource).getProjection?.().columns
    if (partitions === undefined) return ids
    if (partitions !== source) {
      source = partitions
      ids = Object.freeze([...partitions.start, ...partitions.center, ...partitions.end])
    }
    return ids
  }
}

function createProfileSlots<State, Event, Command>(controller: VueProfileController<State, Event, Command>): ProfileSlots {
  const visibleColumns = createVisibleColumns(controller)
  const slot = captureCollectionSlot(() => {
    const snapshot = controller.snapshot.value
    const state = stateOf(snapshot)
    const profile = snapshot as { readonly cursor?: unknown; readonly edit?: unknown }
    return {
      controller,
      snapshot,
      acceptedViewState: state.acceptedViewState,
      requestState: state.requestState,
      query: state.query,
      rowSelection: state.rowSelection,
      columnState: state.columnState,
      columns: visibleColumns(),
      accessState: state.accessState,
      expansion: state.expansion,
      detailExpansion: state.detailExpansion,
      // An optimistic value shows while its commit is pending; a failure drops it and the accepted rows are back.
      rows: state.acceptedViewState.kind === 'none' ? NO_ROWS : overlayCommittedRows(state.acceptedViewState.view.rows, state.commits),
      ...(profile.cursor === undefined ? {} : { cursor: profile.cursor }),
      ...(profile.edit === undefined ? {} : { editState: profile.edit }),
    }
  })
  return {
    get rows() { return slot.value.rows },
    root: () => slot.value,
    row: (local) => slot.with(local),
  }
}

export function useProfile<State, Event, Command, Connection>(
  key: InjectionKey<ProfileContext<State, Event, Command, Connection>>,
  name: string,
): ProfileContext<State, Event, Command, Connection> {
  const context = inject(key)
  if (context === undefined) throw new TypeError(`${name} must be used inside its matching Provider.`)
  return context
}
