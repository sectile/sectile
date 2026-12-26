import type { Result, StableID } from '@sectile/core'
import {
  applySequenceReorderEvent,
  applyTreeReorderEvent,
  getSequenceReorderOrder,
  getTreeReorderHierarchy,
  stepSequenceReorder,
  stepTreeReorder,
  synchronizeTreeReorderState,
  tryCreateSequenceReorderState,
  tryCreateTreeReorderState,
  type ReorderStep,
  type SequenceReorderEvent,
  type SequenceReorderCommand,
  type SequenceReorderState,
  type TreeReorderEvent,
  type TreeReorderCommand,
  type TreeReorderState,
  type TreeReorderStep,
} from '@sectile/core/reorder'
import type { RevisionSnapshot } from '@sectile/core/revision'
import type { TreeNodeInput } from '@sectile/core/tree'
import { unwrap } from '@sectile/core/result'
import type { TerminalKeyboardInput } from './keyboard.js'
import { ControllerView, createSemanticController, type SemanticController } from '@sectile/core/adapter-runtime'

export interface TerminalSequenceReorderOptions<ID extends StableID = StableID> {
  readonly ids: readonly ID[]
  readonly currentID?: ID | null
  readonly disabled?: boolean
  readonly onOrderChange?: (ids: readonly ID[]) => void
  readonly onCurrentChange?: (id: ID | null) => void
  readonly onUpdate?: () => void
}

export interface TerminalSequenceReorderConnection<ID extends StableID = StableID> {
  readonly currentID: ID | null
  getSnapshot(): RevisionSnapshot<SequenceReorderState<ID>>
  focus(id: ID): boolean
  handleEvent(event: SequenceReorderEvent<ID>): boolean
  handleKeyboardInput(input: TerminalKeyboardInput): boolean
  syncOrder(ids: readonly ID[]): Result<RevisionSnapshot<SequenceReorderState<ID>>>
}

/** `Node` is the record of the caller; a moved record keeps every field and changes only its `parentID`. */
export interface TerminalTreeReorderOptions<ID extends StableID = StableID, Node extends TreeNodeInput<ID> = TreeNodeInput<ID>> {
  readonly nodes: readonly (Node & TreeNodeInput<ID>)[]
  readonly currentID?: ID | null
  readonly disabled?: boolean
  readonly onOrderChange?: (nodes: readonly Node[]) => void
  readonly onCurrentChange?: (id: ID | null) => void
  readonly onUpdate?: () => void
}

export interface TerminalTreeReorderConnection<ID extends StableID = StableID, Node extends TreeNodeInput<ID> = TreeNodeInput<ID>> {
  readonly currentID: ID | null
  getSnapshot(): RevisionSnapshot<TreeReorderState<ID, Node>>
  focus(id: ID): boolean
  handleEvent(event: TreeReorderEvent<ID>): boolean
  handleKeyboardInput(input: TerminalKeyboardInput): boolean
  syncOrder(nodes: readonly Node[]): Result<RevisionSnapshot<TreeReorderState<ID, Node>>>
}

export function createReorder<ID extends StableID>(
  options: TerminalSequenceReorderOptions<ID>,
): TerminalSequenceReorderConnection<ID>
export function createReorder<ID extends StableID, Node extends TreeNodeInput<ID> = TreeNodeInput<ID>>(
  options: TerminalTreeReorderOptions<ID, Node>,
): TerminalTreeReorderConnection<ID, Node>
export function createReorder<ID extends StableID, Node extends TreeNodeInput<ID>>(
  options: TerminalSequenceReorderOptions<ID> | TerminalTreeReorderOptions<ID, Node>,
): TerminalSequenceReorderConnection<ID> | TerminalTreeReorderConnection<ID, Node> {
  return unwrap(connect(options))
}

export function tryCreateReorder<ID extends StableID>(
  options: TerminalSequenceReorderOptions<ID>,
): Result<TerminalSequenceReorderConnection<ID>>
export function tryCreateReorder<ID extends StableID, Node extends TreeNodeInput<ID> = TreeNodeInput<ID>>(
  options: TerminalTreeReorderOptions<ID, Node>,
): Result<TerminalTreeReorderConnection<ID, Node>>
export function tryCreateReorder<ID extends StableID, Node extends TreeNodeInput<ID>>(
  options: TerminalSequenceReorderOptions<ID> | TerminalTreeReorderOptions<ID, Node>,
): Result<TerminalSequenceReorderConnection<ID> | TerminalTreeReorderConnection<ID, Node>> {
  return connect(options)
}

function connect<ID extends StableID, Node extends TreeNodeInput<ID>>(
  options: TerminalSequenceReorderOptions<ID> | TerminalTreeReorderOptions<ID, Node>,
): Result<TerminalSequenceReorderConnection<ID> | TerminalTreeReorderConnection<ID, Node>> {
  if ('nodes' in options) {
    const runtime = createSemanticController<TreeReorderState<ID, Node>, TreeReorderEvent<ID>, TreeReorderCommand<ID, Node>, TreeReorderCommand<ID, Node>>({
      initial: tryCreateTreeReorderState<ID, Node>(options.nodes),
      reducer: applyTreeReorderEvent,
      notify: (previous, proposed) => { if (previous !== proposed) options.onOrderChange?.(proposed.nodes) },
      toEffect: (command) => command,
      interaction: options,
    })
    return runtime.ok ? { ok: true, value: new TerminalTreeReorder(options, runtime.value) } : runtime
  }
  const runtime = createSemanticController<SequenceReorderState<ID>, SequenceReorderEvent<ID>, SequenceReorderCommand<ID>, SequenceReorderCommand<ID>>({
    initial: tryCreateSequenceReorderState(options.ids),
    reducer: applySequenceReorderEvent,
    notify: (previous, proposed) => { if (previous !== proposed) options.onOrderChange?.(proposed.ids) },
    toEffect: (command) => command,
    interaction: options,
  })
  return runtime.ok ? { ok: true, value: new TerminalSequenceReorder(options, runtime.value) } : runtime
}

/** The item a person is on, which moves by one key. */
abstract class TerminalReorder<ID extends StableID, State, Event> {
  readonly #options: Pick<TerminalSequenceReorderOptions<ID>, 'onCurrentChange'>
  readonly #runtime: SemanticController<State, Event, unknown>
  readonly #view: ControllerView
  #currentID: ID | null

  protected constructor(
    options: Pick<TerminalSequenceReorderOptions<ID>, 'currentID' | 'onCurrentChange' | 'onUpdate'>,
    runtime: SemanticController<State, Event, unknown>,
    firstID: ID | undefined,
  ) {
    this.#options = options
    this.#runtime = runtime
    this.#view = new ControllerView(runtime, undefined, options.onUpdate)
    this.#currentID = options.currentID ?? firstID ?? null
  }

  protected abstract contains(id: ID): boolean
  /** The move of an item to the next place that a key names, or null where there is none. */
  protected abstract step(id: ID, key: string): Event | null

  public get currentID(): ID | null { return this.#currentID }
  public getSnapshot(): RevisionSnapshot<State> { return this.#runtime.getSnapshot() }
  public focus(id: ID): boolean {
    if (!this.contains(id)) return false
    this.#currentID = id
    this.#options.onCurrentChange?.(id)
    this.#view.tell(true)
    return true
  }
  public handleEvent(event: Event): boolean { return this.#view.run(() => this.#runtime.handle(event).ok) }
  public handleKeyboardInput(input: TerminalKeyboardInput): boolean {
    const move = this.#currentID === null ? null : this.step(this.#currentID, input.key)
    return move !== null && this.handleEvent(move)
  }
  protected replace(state: Result<State>, firstID: ID | undefined): Result<RevisionSnapshot<State>> {
    return this.#view.run(() => {
      const result = this.#runtime.replace(state)
      if (result.ok && this.#currentID !== null && !this.contains(this.#currentID)) {
        this.#currentID = firstID ?? null
        this.#options.onCurrentChange?.(this.#currentID)
      }
      return result
    })
  }
}

class TerminalSequenceReorder<ID extends StableID>
  extends TerminalReorder<ID, SequenceReorderState<ID>, SequenceReorderEvent<ID>>
  implements TerminalSequenceReorderConnection<ID> {
  public constructor(options: TerminalSequenceReorderOptions<ID>, runtime: SemanticController<SequenceReorderState<ID>, SequenceReorderEvent<ID>, unknown>) {
    super(options, runtime, options.ids[0])
  }
  public syncOrder(ids: readonly ID[]): Result<RevisionSnapshot<SequenceReorderState<ID>>> {
    return this.replace(tryCreateSequenceReorderState(ids), ids[0])
  }
  protected contains(id: ID): boolean { return getSequenceReorderOrder(this.getSnapshot().state).contains(id) }
  protected step(id: ID, key: string): SequenceReorderEvent<ID> | null {
    const step = siblingStep(key)
    return step === null ? null : stepSequenceReorder(this.getSnapshot().state, { type: 'move-items', ids: [id], beforeID: id }, step)
  }
}

class TerminalTreeReorder<ID extends StableID, Node extends TreeNodeInput<ID>>
  extends TerminalReorder<ID, TreeReorderState<ID, Node>, TreeReorderEvent<ID>>
  implements TerminalTreeReorderConnection<ID, Node> {
  public constructor(options: TerminalTreeReorderOptions<ID, Node>, runtime: SemanticController<TreeReorderState<ID, Node>, TreeReorderEvent<ID>, unknown>) {
    super(options, runtime, options.nodes[0]?.id)
  }
  public syncOrder(nodes: readonly Node[]): Result<RevisionSnapshot<TreeReorderState<ID, Node>>> {
    return this.replace(synchronizeTreeReorderState<ID, Node>(this.getSnapshot().state, nodes), nodes[0]?.id)
  }
  protected contains(id: ID): boolean { return getTreeReorderHierarchy(this.getSnapshot().state).has(id) }
  protected step(id: ID, key: string): TreeReorderEvent<ID> | null {
    const { state } = this.getSnapshot()
    const step: TreeReorderStep | null = key === 'indent' ? 'inward' : key === 'outdent' ? 'outward' : siblingStep(key)
    if (step === null || !this.contains(id)) return null
    const move = { type: 'move-nodes' as const, ids: [id], parentID: getTreeReorderHierarchy(state).parentOf(id), beforeID: id }
    return stepTreeReorder(state, { move, step })?.move ?? null
  }
}

function siblingStep(key: string): ReorderStep | null {
  return key === 'move-start' ? 'first' : key === 'move-end' ? 'last' : key === 'move-up' ? 'previous' : key === 'move-down' ? 'next' : null
}
