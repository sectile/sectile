/** What the controls with one controller for their life share: the values of their owner, their items and their connection. */
import { capitalize, computed, onMounted, shallowRef, watch, type ComputedRef, type ShallowRef } from 'vue'
import type { Result } from '@sectile/core'
import type { RevisionSnapshot } from '@sectile/core/revision'
import { expect, keepIDs } from './collection.js'
import { useControlledStateInvariant } from './controlled-state.js'
import { useConnectedElement, type ConnectedElement } from './element-connection.js'
import { useNextTickTask } from './scheduled-task.js'

interface HostedControl<State, Configuration, Values> {
  getSnapshot(): RevisionSnapshot<State>
  syncControlledValues(values: Values): Result<RevisionSnapshot<State>, string>
  configure(configuration: Configuration, values?: Values): Result<RevisionSnapshot<State>, string>
}

interface FollowedControl<State, Configuration, Values> extends HostedControl<State, Configuration, Values> {
  follow(listener: () => void): () => void
}

interface ValueUpdate<State, Configuration> {
  readonly next: Configuration
  /** What the control was configured with until now, or null while it is created. */
  readonly previous: Configuration | null
  readonly state: State | null
}

/** One value of a control, which either its owner holds or the control itself. */
export interface OwnedValue<State, Configuration, Value> {
  readonly controlled: boolean
  readonly source: ComputedRef<unknown>
  /** What the control gets of the value now, or undefined for a value that it keeps itself. */
  take(update: ValueUpdate<State, Configuration>): Value | undefined
  /** Tells the owner of a value that a person chose or that the control replaced. `change` is all that the control said of it. */
  hear(value: Value, change?: unknown): void
  /** Tells the owner what changed items took from its value. */
  settle?(): void
}

interface OwnedValueOptions<State, Configuration, Value> {
  /** The component and the prop that holds the value, for the warning about an owner that comes or goes. */
  readonly name: readonly [component: string, prop: string]
  readonly read: () => Value | undefined
  readonly initial: Value
  readonly kept: (state: State) => Value
  /** Whether the item of an identity is there. */
  readonly has: (configuration: Configuration, id: string) => boolean
  readonly tell: (value: Value) => void
}

/**
 * Identities of items, of which some may not be there. One whose item has not come yet shows as nothing and stays with
 * the owner; only an item that leaves takes its identity along. A person replaces an awaited one by choosing another
 * single value, and never by choosing one of several.
 */
export function ownedIDs<State, Configuration>(
  { name: [component, prop], read, initial, kept, has, tell, single = () => false }:
    OwnedValueOptions<State, Configuration, readonly string[]> & { readonly single?: () => boolean },
): OwnedValue<State, Configuration, readonly string[]> {
  const controlled = useControlledStateInvariant(component, prop, read)
  const source = computed<readonly string[] | undefined>((previous) => {
    const next = read()
    return next === undefined ? undefined : keepIDs(previous, next)
  })
  let given: readonly string[] = [], awaited: readonly string[] = [], reduced = false
  return {
    controlled, source,
    take: ({ next, previous, state }) => {
      const held = source.value ?? (state === null ? initial : [...kept(state), ...awaited])
      const arrives = awaited.some((id) => has(next, id))
      const lacking = held.filter((id) => !has(next, id))
      const waiting = previous === null ? lacking : lacking.filter((id) => !has(previous, id))
      given = lacking.length === 0 ? held : held.filter((id) => has(next, id))
      const surplus = single() && given.length > 1
      if (surplus) given = given.slice(0, 1)
      reduced = previous !== null && (surplus || waiting.length < lacking.length)
      awaited = waiting
      return controlled || state === null || arrives || surplus ? given : undefined
    },
    hear: (ids) => {
      if (single() && !controlled) awaited = []
      tell(single() || awaited.length === 0 ? ids : [...ids, ...awaited])
    },
    settle: () => {
      if (!reduced) return
      reduced = false
      if (controlled) tell(single() ? given : [...given, ...awaited])
    },
  }
}

/** The identity of one item, which may not be there yet. */
export function ownedID<State, Configuration>(
  { read, initial, kept, tell, ...options }: OwnedValueOptions<State, Configuration, string | null>,
): OwnedValue<State, Configuration, string | null> {
  const toIDs = (id: string | null): readonly string[] => id === null ? [] : [id]
  const ids = ownedIDs<State, Configuration>({
    ...options, initial: toIDs(initial), single: () => true,
    read: () => { const id = read(); return id === undefined ? undefined : toIDs(id) },
    kept: (state) => toIDs(kept(state)),
    tell: ([id = null]) => { tell(id) },
  })
  return {
    ...ids,
    take: (update) => { const taken = ids.take(update); return taken === undefined ? undefined : taken[0] ?? null },
    hear: (id) => { ids.hear(toIDs(id)) },
  }
}

export interface OwnedCursor<State, Configuration> extends OwnedValue<State, Configuration, string | null> {
  /** Whether the owner names an item that has not come yet. */
  readonly isAwaited: () => boolean
}

/** Where the person is. An item that is gone or hidden has another one take its place, and the owner hears which. */
export function ownedCursor<State, Configuration>(
  { name: [component, prop], read, initial, kept, has, tell }: OwnedValueOptions<State, Configuration, string | null>,
): OwnedCursor<State, Configuration> {
  const controlled = useControlledStateInvariant(component, prop, read), source = computed(read)
  let awaited: string | null = null, gone: string | null = null
  return {
    controlled, source,
    isAwaited: () => awaited !== null,
    take: ({ next, previous, state }) => {
      if (!controlled && state !== null) {
        if (kept(state) !== null) awaited = null
        if (awaited === null || !has(next, awaited)) return undefined
      }
      const id = source.value ?? (controlled ? null : state === null ? initial : awaited)
      const present = id === null || has(next, id)
      if (present) gone = null
      else if (previous !== null && has(previous, id)) gone = id
      awaited = present || id === gone ? null : id
      return awaited === null ? id : null
    },
    hear: (id) => {
      if (!controlled) awaited = null
      tell(id)
    },
  }
}

interface CellValueProps {
  readonly modelValue?: string | null | undefined; readonly defaultValue: string | null
  readonly highlightedValue?: string | null | undefined; readonly defaultHighlightedValue: string | null
  readonly editMode?: CellEditMode | undefined; readonly defaultEditMode: CellEditMode
}
type CellValueEmit =
  & ((event: 'update:modelValue', value: string | null) => void)
  & ((event: 'update:highlightedValue', value: string | null) => void)
  & ((event: 'update:editMode', value: CellEditMode) => void)
type CellEditMode = 'navigation' | 'editing'
interface CellState {
  readonly selection: { readonly selected: readonly string[] }
  readonly cursor: { readonly current: string | null }
}

/** The values that the owner of a grid may hold: the chosen cell, where the person is and whether that cell is edited. */
export function ownedCellValues<State extends CellState, Configuration>(
  component: string, props: CellValueProps,
  { emit, has }: { readonly emit: CellValueEmit; readonly has: (configuration: Configuration, id: string) => boolean },
) {
  const cursor = ownedCursor<State, Configuration>({
    name: [component, 'highlightedValue'], read: () => props.highlightedValue, initial: props.defaultHighlightedValue,
    kept: (state) => state.cursor.current, has, tell: (value) => { emit('update:highlightedValue', value) },
  })
  let place: string | null | undefined
  const editMode: OwnedValue<State, Configuration, CellEditMode> = {
    controlled: useControlledStateInvariant(component, 'editMode', () => props.editMode),
    source: computed(() => props.editMode),
    take: ({ state }) => {
      const mode = props.editMode ?? (state === null ? props.defaultEditMode : undefined)
      // An editor opens once its cell has come. Its owner hears of one without a cell only after the control is created.
      const vacant = cursor.isAwaited() || (state === null && place === null)
      return mode !== undefined && vacant ? 'navigation' : mode
    },
    hear: (mode) => { emit('update:editMode', mode) },
  }
  return {
    value: ownedID<State, Configuration>({
      name: [component, 'modelValue'], read: () => props.modelValue, initial: props.defaultValue,
      kept: (state) => state.selection.selected[0] ?? null, has, tell: (value) => { emit('update:modelValue', value) },
    }),
    // The mode is read after the cell that it is meant for.
    highlightedValue: { ...cursor, take: (update: ValueUpdate<State, Configuration>) => place = cursor.take(update) },
    editMode,
  }
}

/** A value that names no item, such as a text or a switch. A list is read with the one before, as {@link keepIDs} takes it. */
export function ownedValue<State, Configuration, Value>(
  { name: [component, prop], read, initial, tell }: Pick<OwnedValueOptions<State, Configuration, Value>, 'name' | 'initial'>
    & { readonly read: (previous?: Value) => Value | undefined; readonly tell: (value: Value, change?: unknown) => void },
): OwnedValue<State, Configuration, Value> {
  const source = computed<Value | undefined>((previous) => read(previous))
  return {
    controlled: useControlledStateInvariant(component, prop, () => source.value), source, hear: tell,
    // Null is a value of its own, as the text of a field that holds none.
    take: ({ state }) => source.value !== undefined ? source.value : state === null ? initial : undefined,
  }
}

/** A value that the application only gives, and that the control never changes by itself. */
export function givenValue<State, Configuration, Value>(
  source: ComputedRef<Value | undefined>,
  take: (value: Value, update: ValueUpdate<State, Configuration>) => Value | undefined,
): OwnedValue<State, Configuration, Value> {
  return {
    controlled: true, source, hear: () => {},
    take: (update) => source.value === undefined ? undefined : take(source.value, update),
  }
}

export interface OwnedControlOptions<State, Configuration, Values, Controller, Connection> {
  /** Keeps its identity while nothing in it changes, since every new one goes through all items. */
  readonly configuration: ComputedRef<Configuration>
  /** The values in the order in which they are read: where the person is comes before what is done there. */
  readonly values: { readonly [Name in keyof Values]: OwnedValue<State, Configuration, Exclude<Values[Name], undefined>> }
  /** Makes the controller from the configuration, the first values and the listeners of their changes. */
  readonly create: (options: Configuration) => Result<Controller, string>
  /** The present connection of the controller, which also writes what an update changed. */
  readonly connection: () => Connection | undefined
}

export interface OwnedControl<State, Configuration, Controller> {
  readonly controller: Controller
  readonly state: ComputedRef<State>
  /** What the control works with now. It stays when a later configuration is refused. */
  readonly configuration: Readonly<ShallowRef<Configuration>>
  /** Gives the control everything that its owner holds now. What did not change changes nothing. */
  readonly update: () => void
  /**
   * After a text that a person committed the update of the owner is its answer, also when it changes nothing: what the
   * owner holds then takes the place of the text. Only for a control that shows such a text until then.
   */
  readonly awaitAnswer: () => void
  /** Puts back what the control had when it was created. A value that its owner holds stays with the owner. */
  readonly reset: () => void
}

/**
 * Keeps one controller for the life of the component. One watcher reads the values together with the items, so the
 * order in which a template names them does not matter, and new items never end an edit or a search that they leave in
 * place.
 */
export function useOwnedControl<
  State, Configuration extends object, Values extends object,
  Controller extends FollowedControl<State, Configuration, Partial<Values>>,
  Connection extends HostedControl<State, Configuration, Partial<Values>>,
>(
  options: OwnedControlOptions<State, Configuration, Required<Values>, Controller, Connection>,
): OwnedControl<State, Configuration, Controller> {
  type Given = readonly [name: string, value: unknown][]
  const values = Object.entries(options.values) as [string, OwnedValue<State, Configuration, unknown>][]
  const owned = values.some(([, { controlled }]) => controlled)
  const configuration = shallowRef(options.configuration.value) as ShallowRef<Configuration>
  const take = (next: Configuration, previous: Configuration | null, state: State | null): Given =>
    values.map(([name, value]): [string, unknown] => [name, value.take({ next, previous, state })])
      .filter(([, value]) => value !== undefined)
  const isOwned = ([name]: readonly [string, unknown]): boolean => options.values[name as keyof Values].controlled

  const first = take(configuration.value, null, null)
  const listeners = values.map(([name, value]) => [`on${capitalize(name)}Change`, (change: unknown) => {
    value.hear(isChange(change) ? change.value : change, change)
  }])
  const controller = expect(options.create({
    ...configuration.value,
    ...Object.fromEntries([...first.map((entry) => isOwned(entry) ? entry : [`default${capitalize(entry[0])}`, entry[1]]), ...listeners]),
  }))
  const snapshot = shallowRef(controller.getSnapshot())
  // A new state and the items that it belongs to show before the application hears of them.
  let arriving = configuration.value
  controller.follow(() => {
    configuration.value = arriving
    snapshot.value = controller.getSnapshot()
  })

  /** What the control took from its owner last. */
  let held = first.filter(isOwned)
  const give = (
    next: Configuration, given: Given, step: (target: Controller | Connection, values: Partial<Values>) => Result<RevisionSnapshot<State>, string>,
  ): void => {
    arriving = next
    try {
      expect(step(options.connection() ?? controller, Object.fromEntries(given) as Partial<Values>))
      held = given.filter(isOwned)
    } finally { arriving = configuration.value }
    for (const [, value] of values) value.settle?.()
  }
  const update = (): void => {
    const next = options.configuration.value, previous = configuration.value
    const given = take(next, previous, controller.getSnapshot().state)
    if (next !== previous) give(next, given, (target, taken) => target.configure(next, taken))
    else if (owned) give(next, given, (target, taken) => target.syncControlledValues(taken))
  }
  watch([options.configuration, ...values.map(([, { source }]) => source)], update)
  // An owner that starts with a hidden item hears where the person is, once there is a page.
  onMounted(() => { if (owned) update() })

  const answer = useNextTickTask(() => {
    const target = options.connection() ?? controller, { value: current } = configuration
    const given = take(current, current, controller.getSnapshot().state)
    // The mistake in a value that the control refuses was already told to the application, so the last one stays.
    if (!target.syncControlledValues(Object.fromEntries(given) as Partial<Values>).ok) {
      target.syncControlledValues(Object.fromEntries(held) as Partial<Values>)
    }
  })
  return {
    controller, configuration, update,
    state: computed(() => snapshot.value.state),
    awaitAnswer: () => { if (owned) answer.schedule() },
    reset: () => {
      const next = options.configuration.value
      give(next, take(next, null, null), (target, taken) => target.configure(next, taken))
    },
  }
}

export interface CompositeControlOptions<State, Configuration, Values, Controller, Connection>
  extends Omit<OwnedControlOptions<State, Configuration, Values, Controller, Connection>, 'connection'> {
  /** Makes no connection while an element that the control cannot do without is missing. */
  readonly connect: (controller: Controller, root: HTMLElement) => Connection | undefined
}

export interface CompositeControl<State, Configuration, Controller, Connection>
  extends Pick<OwnedControl<State, Configuration, Controller>, 'controller' | 'state' | 'configuration' | 'awaitAnswer' | 'reset'> {
  readonly connected: ConnectedElement<Connection>
}

/** A control as in {@link useOwnedControl} that one element shows, with one connection to it. */
export function useCompositeControl<
  State, Configuration extends object, Values extends object,
  Controller extends FollowedControl<State, Configuration, Partial<Values>>,
  Connection extends HostedControl<State, Configuration, Partial<Values>> & { focusCurrent(): void; disconnect(): void },
>(
  { connect, ...options }: CompositeControlOptions<State, Configuration, Required<Values>, Controller, Connection>,
): CompositeControl<State, Configuration, Controller, Connection> {
  // The connection is there before an owner hears of what the start changed.
  const connected: ConnectedElement<Connection> = useConnectedElement((root) => connect(control.controller, root))
  const control = useOwnedControl<State, Configuration, Values, Controller, Connection>({
    ...options, connection: () => connected.current(),
  })
  const { controller, state, configuration, awaitAnswer, reset } = control
  return { controller, state, configuration, awaitAnswer, reset, connected }
}

/** Some listeners get the value together with the one before it or with the text that it was read from. */
function isChange(change: unknown): change is { readonly value: unknown } {
  return typeof change === 'object' && change !== null && ('previousValue' in change || 'expression' in change)
}

/** The rules that the application names, and the previous ones while they are the same, like {@link keepIDs}. */
export function keepRules<Rules extends object>(previous: Rules | undefined, next: Rules | undefined): Rules | undefined {
  const named = Object.entries(next ?? {}).filter(([, rule]) => rule !== undefined)
  if (named.length === 0) return undefined
  const kept = previous as Readonly<Record<string, unknown>> | undefined
  return kept !== undefined && Object.keys(kept).length === named.length && named.every(([name, rule]) => kept[name] === rule)
    ? previous
    : Object.freeze(Object.fromEntries(named)) as Rules
}

interface Node { readonly id: string; readonly parentID: string | null }

/** The previous nodes while the next ones say the same, like {@link keepIDs}. */
export function keepNodes(previous: readonly Node[] | undefined, next: readonly Node[]): readonly Node[] {
  const same = previous?.length === next.length
    && previous.every(({ id, parentID }, index) => id === next[index]?.id && parentID === next[index]?.parentID)
  return same ? previous : Object.freeze(next.map(({ id, parentID }) => Object.freeze({ id, parentID })))
}

type Cells = readonly (string | null)[]

/** The previous rows of cells while the next ones say the same, like {@link keepIDs}. */
export function keepCells(previous: readonly Cells[] | undefined, next: readonly Cells[]): readonly Cells[] {
  const same = previous?.length === next.length && previous.every((row, index) => {
    const other = next[index] as Cells
    return row.length === other.length && row.every((id, column) => id === other[column])
  })
  return same ? previous : Object.freeze(next.map((row) => Object.freeze([...row])))
}
