import type { Result, SectileError, StableID } from './shared.js'
import type { CoreErrorCode } from './error-code.js'
import { tryNormalizeStableIDs } from './identity.js'
import { drain } from './internal/kernel/foundation.js'
import { tryCreateSequence } from './structures/sequence.js'
import {
  tryCreateInteractionState,
  requireInteraction,
  type InteractionStateInput,
  type InteractionState,
  type InteractionIntent,
} from './interaction.js'
import {
  applyRevisionedEvent,
  tryCreateRevisionSnapshot,
  mapRevisionCommands,
  rejectRevisionInput,
  type EventReducer,
  type RevisionResult,
  type RevisionSnapshot,
} from './revision.js'

function prepareControllerEvent<State, Event, Command, Effect, Code extends string>(
  current: RevisionSnapshot<State>,
  expectedRevision: number,
  event: Event,
  reducer: EventReducer<State, Event, Command, Code>,
  reconcile: (previous: State, proposed: State) => Result<State, Code>,
  toEffect: (command: Command) => Effect,
): {
  readonly result: RevisionResult<State, Effect, CoreErrorCode | Code>
  readonly proposed: State
  readonly commands: readonly Command[]
} {
  const semantic = applyRevisionedEvent(current, expectedRevision, event, reducer)
  if (!semantic.ok) return { result: semantic, proposed: current.state, commands: [] }
  const committed = reconcile(current.state, semantic.snapshot.state)
  if (!committed.ok) {
    return {
      result: rejectRevisionInput(current, committed.error),
      proposed: semantic.snapshot.state,
      commands: [],
    }
  }
  const snapshot = Object.freeze({
    revision: semantic.snapshot.revision,
    state: committed.value,
  })
  return {
    result: mapRevisionCommands(
      Object.freeze({ ok: true as const, snapshot, commands: semantic.commands }),
      toEffect,
    ),
    proposed: semantic.snapshot.state,
    commands: semantic.commands,
  }
}

export function synchronizeControllerState<State, Code extends string>(
  current: RevisionSnapshot<State>,
  state: Result<State, Code>,
): Result<RevisionSnapshot<State>, CoreErrorCode | Code> {
  if (!state.ok) return state
  if (current.revision === Number.MAX_SAFE_INTEGER) {
    return {
      ok: false,
      error: {
        class: 'resource-rejection',
        code: 'revision-ceiling-reached',
        message: 'Controller revision cannot advance beyond the safe-integer ceiling.',
        details: { revision: current.revision },
      },
    }
  }
  return tryCreateRevisionSnapshot(state.value, current.revision + 1)
}

/**
 * Refuses an update that leaves out a value the owner holds, or gives one the control keeps itself.
 * `controlled` names every value that an owner can hold and says whether it does.
 */
export function controlledShapeError<Field extends string>(
  name: string,
  controlled: Readonly<Record<Field, boolean>>,
  values: Partial<Readonly<Record<NoInfer<Field>, unknown>>>,
): SectileError<'controlled-shape-mismatch'> | null {
  for (const field of Object.keys(controlled) as Field[]) {
    if (controlled[field] === (values[field] !== undefined)) continue
    return {
      class: 'construction',
      code: 'controlled-shape-mismatch',
      message: controlled[field]
        ? `The owner of the ${name} holds ${field}, so every update must give it.`
        : `The ${name} keeps ${field} itself, so an update cannot give it.`,
      details: { field },
    }
  }
  return null
}

export type ControlledFieldCodeName =
  | 'edit-mode'
  | 'expanded-value'
  | 'expanded-values'
  | 'highlighted-value'
  | 'input-state'
  | 'open'
  | 'value'

type ControlledFieldErrorCode =
  | `controlled-${ControlledFieldCodeName}-required`
  | `uncontrolled-${ControlledFieldCodeName}-update`

export function controlledFieldError(
  controlled: boolean,
  provided: boolean,
  codeName: ControlledFieldCodeName,
  label: string,
): SectileError<ControlledFieldErrorCode> | null {
  if (controlled === provided) return null
  const code: ControlledFieldErrorCode = controlled
    ? `controlled-${codeName}-required`
    : `uncontrolled-${codeName}-update`
  return {
    class: 'construction',
    code,
    message: controlled
      ? `Controlled ${label} sync requires its external value.`
      : `Uncontrolled ${label} cannot be synchronized externally.`,
  }
}

/** What a state that the owner replaced still has to say. */
export interface ReplacedStatePublication {
  /** Runs with the new state in place, before anything is published. */
  readonly commit?: () => void
  /** What the control does for the change and what the owner has to hear, in this order. */
  readonly notices?: readonly (() => void)[]
}

export interface SemanticController<State, Event, Effect, Code extends string = CoreErrorCode> {
  getSnapshot(): RevisionSnapshot<State>
  syncInteraction(input: InteractionStateInput): Result<InteractionState>
  /** Takes a state from the owner, who knows its own change. Only what `publication` names is published. */
  replace(
    state: Result<State, Code>,
    publication?: ReplacedStatePublication,
  ): Result<RevisionSnapshot<State>, CoreErrorCode | Code>
  handle(event: Event, expectedRevision?: number): RevisionResult<State, Effect, CoreErrorCode | Code>
  reject<Code extends string>(code: Code, message: string, details?: Readonly<Record<string, unknown>>): RevisionResult<State, Effect, Code>
}

type SemanticControllerNotifier<State> = (previous: State, proposed: State) => void
type SemanticControllerCompletion<State, Effect> = (
  effects: readonly Effect[],
  previous: State,
  proposed: State,
) => void

export interface SemanticControllerOptions<State, Event, Command, Effect, Code extends string = CoreErrorCode> {
  readonly initial: Result<State, Code>
  readonly reducer: EventReducer<State, Event, Command, Code>
  readonly reconcile?: (previous: State, proposed: State) => Result<State, Code>
  /** What the control itself does for a command. It runs before the effect of the command is published. */
  readonly execute?: (command: Command) => void
  readonly publishEffect?: (effect: Effect) => void
  readonly notify?: SemanticControllerNotifier<State> | readonly SemanticControllerNotifier<State>[]
  readonly complete?: SemanticControllerCompletion<State, Effect>
  readonly toEffect: (command: Command) => Effect
  readonly interaction?: InteractionStateInput | undefined
  /** What the event would do in the accepted state. A disabled or read-only control refuses it by this. */
  readonly interactionIntent?: (event: Event, state: State) => InteractionIntent
}

export function createSemanticController<State, Event, Command, Effect, Code extends string = CoreErrorCode>(
  options: SemanticControllerOptions<State, Event, Command, Effect, Code>,
): Result<SemanticController<State, Event, Effect, Code>, CoreErrorCode | Code> {
  if (!options.initial.ok) return options.initial
  const initialInteraction = tryCreateInteractionState(options.interaction)
  if (!initialInteraction.ok) return initialInteraction
  let interaction = initialInteraction.value
  const snapshot = tryCreateRevisionSnapshot(options.initial.value)
  if (!snapshot.ok) return snapshot
  const notifiers: readonly SemanticControllerNotifier<State>[] = options.notify === undefined
    ? Object.freeze([])
    : typeof options.notify === 'function'
      ? Object.freeze([options.notify])
      : Object.freeze([...options.notify])
  let current = snapshot.value
  return {
    ok: true,
    value: Object.freeze({
      getSnapshot: (): RevisionSnapshot<State> => current,
      syncInteraction: (input: InteractionStateInput): Result<InteractionState> => {
        const next = tryCreateInteractionState(input)
        if (next.ok) interaction = next.value
        return next
      },
      replace: (
        state: Result<State, Code>,
        publication?: ReplacedStatePublication,
      ): Result<RevisionSnapshot<State>, CoreErrorCode | Code> => {
        const next = synchronizeControllerState(current, state)
        if (!next.ok) return next
        current = next.value
        publication?.commit?.()
        if (publication?.notices !== undefined) drain((attempt) => { publication.notices?.forEach(attempt) })
        return next
      },
      handle: (
        event: Event,
        expectedRevision = current.revision,
      ): RevisionResult<State, Effect, CoreErrorCode | Code> => {
        const permitted = requireInteraction(
          interaction,
          options.interactionIntent?.(event, current.state) ?? 'mutate',
        )
        if (!permitted.ok) return rejectRevisionInput(current, permitted.error)
        const previous = current
        const prepared = prepareControllerEvent(
          current,
          expectedRevision,
          event,
          options.reducer,
          options.reconcile ?? ((_previous, proposed) => ({ ok: true, value: proposed })),
          options.toEffect,
        )
        const { result, proposed, commands } = prepared
        if (!result.ok) return result
        current = result.snapshot
        const { execute, publishEffect, complete } = options
        drain((attempt) => {
          result.commands.forEach((effect, index) => {
            if (execute !== undefined) attempt(() => { execute(commands[index] as Command) })
            if (publishEffect !== undefined) attempt(() => { publishEffect(effect) })
          })
          for (const notify of notifiers) attempt(() => { notify(previous.state, proposed) })
          if (complete !== undefined) attempt(() => { complete(result.commands, previous.state, proposed) })
        })
        return result
      },
      reject: <Code extends string>(
        code: Code,
        message: string,
        details?: Readonly<Record<string, unknown>>,
      ): RevisionResult<State, Effect, Code> => rejectRevisionInput(current, {
        class: 'transition-rejection',
        code,
        message,
        ...(details === undefined ? {} : { details }),
      }),
    }),
  }
}

export interface ControlledComponentController<
  State,
  Event,
  Command,
  Value,
  Code extends string = CoreErrorCode,
> {
  getSnapshot(): RevisionSnapshot<State>
  syncInteraction(input: InteractionStateInput): Result<InteractionState>
  syncControlledValue(value: Value): Result<RevisionSnapshot<State>, CoreErrorCode | Code>
  handle(event: Event, expectedRevision?: number): RevisionResult<State, Command, CoreErrorCode | Code>
}

export interface ControlledComponentControllerOptions<
  State,
  Event,
  Command,
  Value,
  Code extends string = CoreErrorCode,
> {
  readonly controlled: boolean
  readonly initial: Result<State, Code>
  readonly reducer: EventReducer<State, Event, Command, Code>
  readonly create: (value: Value, reference: State) => Result<State, Code>
  readonly read: (state: State) => Value
  /** Publishes committed commands before onChange, draining both phases before rethrowing. */
  readonly publishEffect?: (command: Command) => void
  readonly onChange?: (value: Value, previous: Value) => void
  readonly interaction?: InteractionStateInput
  /** What the event would do in the accepted state. A disabled or read-only control refuses it by this. */
  readonly interactionIntent?: (event: Event, state: State) => InteractionIntent
}

export function createControlledComponentController<
  State,
  Event,
  Command extends object,
  Value,
  Code extends string = CoreErrorCode,
>(
  options: ControlledComponentControllerOptions<State, Event, Command, Value, Code>,
): Result<ControlledComponentController<State, Event, Command, Value, Code>, CoreErrorCode | Code> {
  const runtime = createSemanticController<State, Event, Command, Command, Code>({
    initial: options.initial,
    reducer: options.reducer,
    reconcile: (previous, proposed) => options.create(
      options.controlled ? options.read(previous) : options.read(proposed),
      proposed,
    ),
    notify: (previous, proposed) => {
      const before = options.read(previous)
      const after = options.read(proposed)
      if (!Object.is(before, after)) options.onChange?.(after, before)
    },
    toEffect: (command) => command,
    ...(options.publishEffect === undefined ? {} : { publishEffect: options.publishEffect }),
    ...(options.interaction === undefined ? {} : { interaction: options.interaction }),
    ...(options.interactionIntent === undefined
      ? {}
      : { interactionIntent: options.interactionIntent }),
  })
  if (!runtime.ok) return runtime
  const getSnapshot = (): RevisionSnapshot<State> => runtime.value.getSnapshot()
  const syncControlledValue = (
    value: Value,
  ): Result<RevisionSnapshot<State>, CoreErrorCode | Code> => {
    if (!options.controlled) {
      return {
        ok: false,
        error: {
          class: 'construction',
          code: 'uncontrolled-controller-sync',
          message: 'An uncontrolled component cannot be synchronized externally.',
        },
      }
    }
    return runtime.value.replace(options.create(value, getSnapshot().state))
  }
  return {
    ok: true,
    value: Object.freeze({
      getSnapshot,
      syncInteraction: (input: InteractionStateInput): Result<InteractionState> => runtime.value.syncInteraction(input),
      syncControlledValue,
      handle: (event: Event, expectedRevision?: number) => runtime.value.handle(event, expectedRevision),
    }),
  }
}

export interface IdentityDomain<ID extends StableID> {
  contains(id: ID): boolean
}

export type CollectionSelectionMode = 'single' | 'multiple'

export interface ReconciledCollectionIdentities<ID extends StableID> {
  readonly selected: readonly ID[]
  /** The chosen identities whose item the collection never had. They count again once the item arrives. */
  readonly awaited: readonly ID[]
  readonly current: ID | null
  /** Whether the collection took something from the selection. An awaited identity is not taken, and a new order is no loss. */
  readonly selectionChanged: boolean
  readonly currentChanged: boolean
}

export interface ReconcileCollectionIdentitiesOptions<ID extends StableID = StableID> {
  readonly preserveNullCurrent?: boolean
  /**
   * The items that the collection had until now, or none for a new collection. A chosen identity that was not among
   * them is awaited: its value may arrive before its item. Without this, every identity outside the items is taken.
   */
  readonly previousItems?: readonly ID[]
}

/**
 * Fits identities that came from outside to the items of a collection. In `single` mode it keeps the first chosen
 * identity in item order, as an owner may still hold several when the mode changes. A selection that Core made is
 * reconciled with its own domain instead, which refuses several identities where one is allowed.
 */
export function tryReconcileCollectionIdentities<ID extends StableID>(
  items: readonly ID[],
  selected: readonly ID[],
  current: ID | null,
  disabledItems: readonly ID[],
  mode: CollectionSelectionMode,
  options: ReconcileCollectionIdentitiesOptions<ID> = {},
): Result<ReconciledCollectionIdentities<ID>> {
  if (mode !== 'single' && mode !== 'multiple') {
    return {
      ok: false,
      error: {
        class: 'construction',
        code: 'invalid-selection-mode',
        message: 'Collection selection mode must be single or multiple.',
      },
    }
  }
  const domain = tryCreateSequence(items)
  if (!domain.ok) return domain
  // A repeated identity counts once, as it does when a selection is created.
  const normalizedSelection = tryNormalizeStableIDs([...new Set(selected)])
  if (!normalizedSelection.ok) return normalizedSelection
  const disabled = tryCreateDisabledIdentitySet(domain.value, disabledItems)
  if (!disabled.ok) return disabled
  const requested = new Set(normalizedSelection.value)
  const selectedInDomain = domain.value.ids.filter((id) => requested.has(id))
  const nextSelected = Object.freeze(
    mode === 'single' ? selectedInDomain.slice(0, 1) : selectedInDomain,
  )
  const awaited = awaitedIdentities(domain.value, normalizedSelection.value, options.previousItems)
  const nextCurrent = current === null && options.preserveNullCurrent === true
    ? null
    : current !== null && domain.value.contains(current) && !disabled.value.has(current)
      ? current
      : nextSelected.find((id) => !disabled.value.has(id))
        ?? domain.value.ids.find((id) => !disabled.value.has(id))
        ?? null
  return {
    ok: true,
    value: Object.freeze({
      selected: nextSelected,
      awaited: mode === 'multiple' ? awaited : Object.freeze(nextSelected.length === 0 ? awaited.slice(0, 1) : []),
      current: nextCurrent,
      // What stays is a part of what was chosen, so nothing was taken when the counts agree.
      selectionChanged: normalizedSelection.value.length - awaited.length !== nextSelected.length,
      currentChanged: current !== nextCurrent,
    }),
  }
}

function awaitedIdentities<ID extends StableID>(
  domain: IdentityDomain<ID>,
  selected: readonly ID[],
  previousItems: readonly ID[] | undefined,
): readonly ID[] {
  if (previousItems === undefined) return Object.freeze([])
  const missing = selected.filter((id) => !domain.contains(id))
  if (missing.length === 0) return Object.freeze(missing)
  const known = new Set(previousItems)
  return Object.freeze(missing.filter((id) => !known.has(id)))
}

export function tryCreateDisabledIdentitySet<ID extends StableID>(
  domain: IdentityDomain<ID>,
  ids: readonly ID[] = [],
): Result<ReadonlySet<ID>> {
  const disabled = new Set(ids)
  for (const id of disabled) {
    if (!domain.contains(id)) {
      return {
        ok: false,
        error: {
          class: 'construction',
          code: 'disabled-item-outside-domain',
          message: 'Every disabled item must exist in the component domain.',
          details: { id },
        },
      }
    }
  }
  return { ok: true, value: disabled }
}

interface SnapshotConnection {
  getSnapshot(): { readonly state: unknown }
}

interface FacadeOptions {
  readonly onUpdate?: () => void
}

type SnapshotOf<Connection extends SnapshotConnection> = ReturnType<Connection['getSnapshot']>
export type FacadeSnapshotListener<Connection extends SnapshotConnection> = (snapshot: SnapshotOf<Connection>) => void
class FacadeSubscription<Connection extends SnapshotConnection> {
  #owner: Map<FacadeSnapshotListener<Connection>, FacadeSubscription<Connection>> | undefined
  #listener: FacadeSnapshotListener<Connection> | undefined
  constructor(owner: Map<FacadeSnapshotListener<Connection>, FacadeSubscription<Connection>>, listener: FacadeSnapshotListener<Connection>) {
    this.#owner = owner; this.#listener = listener
  }
  readonly unsubscribe = (): void => {
    const owner = this.#owner, listener = this.#listener
    this.release()
    if (listener) owner?.delete(listener)
  }
  release(): void { this.#owner = undefined; this.#listener = undefined }
}
type StateOf<Connection extends SnapshotConnection> = SnapshotOf<Connection>['state']
type SendInput<Connection> = Connection extends { handleEvent(input: infer Input): boolean }
  ? Input
  : Connection extends { handleKeyboardInput(input: infer Input): boolean }
    ? Input
    : Connection extends { handleKeyboardEvent(input: infer Input): boolean }
      ? Input
      : Connection extends { handleBeforeInput(input: infer Input): boolean }
        ? Input
        : never
type UpdateInput<Connection> = Connection extends { syncControlledValues(input: infer Input): unknown }
  ? Input
  : Connection extends { syncControlledValue(input: infer Input): unknown }
    ? Input
    : Connection extends { syncWindow(input: infer Input): unknown }
      ? Input
      : never
type UpdateResult<Connection> = Connection extends { syncControlledValues(input: infer _Input): infer Output }
  ? Output
  : Connection extends { syncControlledValue(input: infer _Input): infer Output }
    ? Output
    : Connection extends { syncWindow(input: infer _Input): infer Output }
      ? Output
      : never

export type FacadeConnection<Connection extends SnapshotConnection> = Connection & {
  readonly state: StateOf<Connection>
  send(input: SendInput<Connection>): boolean
  update(input: UpdateInput<Connection>): UpdateResult<Connection>
  subscribe(listener: FacadeSnapshotListener<Connection>): () => void
  /**
   * Ends the connection for good without a last notice, also when the host fails to. It then only answers what it held
   * last. `disconnect` ends it too, after the notices that the end itself causes.
   */
  destroy(): void
}

export function createFacadeConnection<
  Options extends FacadeOptions,
  Connection extends SnapshotConnection,
  Code extends string = CoreErrorCode,
>(
  options: Options,
  construct: (options: Options) => Result<Connection, Code>,
): Result<FacadeConnection<Connection>, Code> {
  const subscribers = new Map<FacadeSnapshotListener<Connection>, FacadeSubscription<Connection>>()
  let applicationUpdate = options.onUpdate
  let connection: Connection | undefined
  let active = true
  let activePublication: object | undefined
  const onUpdate = (): void => {
    if (!active) return
    const publication = {}
    activePublication = publication
    let firstError: unknown
    let hasError = false
    if (connection !== undefined) {
      let snapshot: SnapshotOf<Connection> | undefined
      try { snapshot = connection.getSnapshot() as SnapshotOf<Connection> }
      catch (error) { hasError = true; firstError = error }
      if (snapshot !== undefined && activePublication === publication) {
        for (const subscriber of [...subscribers.keys()]) {
          if (!subscribers.has(subscriber)) continue
          try { subscriber(snapshot) }
          catch (error) {
            if (!hasError) { hasError = true; firstError = error }
          }
          if (activePublication !== publication) break
        }
      }
    }
    if (activePublication === publication) {
      try { applicationUpdate?.() }
      catch (error) {
        if (!hasError) { hasError = true; firstError = error }
      }
      if (activePublication === publication) activePublication = undefined
    }
    if (hasError) throw firstError
  }
  const constructed = construct({ ...options, onUpdate } as Options)
  if (!constructed.ok) return constructed
  connection = constructed.value
  const target = connection as Connection & Record<PropertyKey, unknown>
  const forwardedMethods = new Map<PropertyKey, (...args: readonly unknown[]) => unknown>()
  const inactiveUnsubscribe = (): void => undefined
  const send = (input: unknown): boolean => active && Boolean(callFirst(target, ['handleEvent', 'handleKeyboardInput', 'handleKeyboardEvent', 'handleBeforeInput'], input))
  const update = (input: unknown): unknown => active
    ? callFirst(target, ['syncControlledValues', 'syncControlledValue', 'syncWindow'], input)
    : destroyedConnectionResult()
  const subscribe = (listener: FacadeSnapshotListener<Connection>): (() => void) => {
    if (!active) return inactiveUnsubscribe
    let subscription = subscribers.get(listener)
    if (subscription === undefined) { subscription = new FacadeSubscription(subscribers, listener); subscribers.set(listener, subscription) }
    return subscription.unsubscribe
  }
  const disconnectTarget = (): void => {
    const method = target['disconnect']
    if (typeof method === 'function') Reflect.apply(method, target, [])
  }
  const release = (): void => {
    active = false
    activePublication = undefined
    applicationUpdate = undefined
    for (const subscription of subscribers.values()) subscription.release()
    subscribers.clear()
  }
  let destroyed = false
  const disconnect = (): void => {
    if (!active) return
    // The host still publishes what its end changes. When it refuses to end now, it stays as it is.
    disconnectTarget()
    release()
  }
  const destroy = (): void => {
    if (destroyed) return
    destroyed = true
    const connected = active
    active = false
    try { if (connected) disconnectTarget() }
    finally { release() }
  }
  const own: Readonly<Record<PropertyKey, unknown>> = { send, update, subscribe, destroy, disconnect }
  // The proxied object is empty: a proxy must hand out the frozen members of its target as they are, so a host that
  // returns a frozen connection would keep its unguarded methods.
  const facade = new Proxy(Object.create(Reflect.getPrototypeOf(target)) as typeof target, {
    has: (_shell, property) => property === 'state' || Object.hasOwn(own, property) || Reflect.has(target, property),
    set: (_shell, property, value) => Reflect.set(target, property, value, target),
    get: (_shell, property) => {
      if (property === 'state') return connection?.getSnapshot().state
      if (Object.hasOwn(own, property)) return own[property]
      const value = Reflect.get(target, property, target)
      if (typeof value !== 'function') return value
      const existing = forwardedMethods.get(property)
      if (existing !== undefined) return existing
      const forwarded = (...args: readonly unknown[]): unknown => {
        if (active || isPostDestroyRead(property)) return Reflect.apply(value, target, args)
        if (typeof property === 'string' && property.startsWith('handle')) return false
        if (typeof property === 'string' && property.startsWith('sync')) {
          return destroyedConnectionResult()
        }
        // A disconnected host answers for the rest itself, in the type that its method promises.
        return destroyed ? undefined : Reflect.apply(value, target, args)
      }
      forwardedMethods.set(property, forwarded)
      return forwarded
    },
  })
  return { ok: true, value: facade as unknown as FacadeConnection<Connection> }
}

function destroyedConnectionResult(): Result<never> {
  return {
    ok: false,
    error: {
      class: 'resource-rejection',
      code: 'connection-destroyed',
      message: 'A destroyed facade connection cannot be updated.',
    },
  }
}

function isPostDestroyRead(property: PropertyKey): boolean {
  return property === 'getSnapshot'
    || (typeof property === 'string' && property.startsWith('get'))
}

function callFirst(
  target: Record<PropertyKey, unknown>,
  names: readonly string[],
  input: unknown,
): unknown {
  for (const name of names) {
    const method = target[name]
    if (typeof method === 'function') return Reflect.apply(method, target, [input])
  }
  throw new TypeError(`The connection does not implement ${names.join(' or ')}.`)
}
