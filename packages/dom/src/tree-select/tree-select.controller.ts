import type { Result, StableID } from '@sectile/core'
import { attemptAll, createSemanticController, controlledShapeError, type SemanticController } from '@sectile/core/adapter-runtime'
import { sameStableIDOrder } from '@sectile/core/identity'
import { requireInteraction, tryCreateInteractionState, type InteractionState, type InteractionStateInput } from '@sectile/core/interaction'
import { rejectRevisionInput, type RevisionResult, type RevisionSnapshot } from '@sectile/core/revision'
import type { Tree } from '@sectile/core/tree'
import { applyTreeSelectEvent, reconcileTreeSelectState, synchronizeTreeSelectState, treeSelectIntent, tryCreateTreeSelectResults, tryCreateTreeSelectState,
  type TreeSelectState, type TreeSelectEvent, type TreeSelectCommand, type TreeSelectPolicies, type TreeSelectControlledParts,
  type TreeSelectSearchRequest, type TreeSelectSyncInput } from '@sectile/core/tree-select'
import { createDisabledItems } from '../choice/disabled-items.js'
import { ChoiceOpenState, type ChoiceControllerLink } from '../choice/choice-popup.js'
import type { LayerCloseReason, PopupOpenChangeHandler, PopupOpenChangeRequestHandler } from '../overlay/open-change.js'
import type { KeyboardInput } from '../tree-view.js'

export type { TreeSelectPolicies, TreeSelectSearchRequest } from '@sectile/core/tree-select'
export interface TreeSelectKeyboardInput extends KeyboardInput { readonly isComposing?: boolean }
export type TreeSelectPresentationEffect<ID extends StableID = StableID> = { readonly type: 'focus-element'; readonly id: ID } | { readonly type: 'close-popup' }
export type TreeSelectEffect<ID extends StableID = StableID> = TreeSelectPresentationEffect<ID> | { readonly type: 'search'; readonly request: TreeSelectSearchRequest }
/** The rows of a tree select and the rules for them. */
export interface TreeSelectConfiguration<ID extends StableID = StableID> extends InteractionStateInput {
  readonly tree: Tree<ID>
  /** Defaults to `single`. */
  readonly selectionMode?: 'single' | 'multiple'
  readonly disabledItems?: readonly NoInfer<ID>[]
  readonly policies?: TreeSelectPolicies<NoInfer<ID>>
}
export interface TreeSelectControllerOptions<ID extends StableID = StableID> extends TreeSelectConfiguration<ID> {
  readonly value?: readonly NoInfer<ID>[]; readonly defaultValue?: readonly NoInfer<ID>[]
  readonly expandedValues?: readonly NoInfer<ID>[]; readonly defaultExpandedValues?: readonly NoInfer<ID>[]
  readonly highlightedValue?: NoInfer<ID> | null; readonly defaultHighlightedValue?: NoInfer<ID> | null
  readonly open?: boolean; readonly defaultOpen?: boolean
  /** The text in the input, which is the query of a search. */
  readonly inputValue?: string; readonly defaultInputValue?: string
  /** What matches the text at the start. Without it a text that is there at the start is searched. */
  readonly matches?: readonly NoInfer<ID>[]
  readonly onValueChange?: (value: readonly NoInfer<ID>[]) => void
  readonly onExpandedValuesChange?: (value: readonly NoInfer<ID>[]) => void
  readonly onHighlightedValueChange?: (value: NoInfer<ID> | null) => void
  /** Asked before an input opens or closes the popup; `cancel` keeps it. A typed query and a chosen value stand. */
  readonly onOpenChangeRequest?: PopupOpenChangeRequestHandler
  readonly onOpenChange?: PopupOpenChangeHandler; readonly onInputValueChange?: (value: string) => void
  readonly onSearch?: (request: TreeSelectSearchRequest) => void
  readonly onEffect?: (effect: TreeSelectPresentationEffect<NoInfer<ID>>) => void
  readonly onUpdate?: () => void
}
export interface TreeSelectControlledValues<ID extends StableID = StableID> {
  readonly value?: readonly ID[]; readonly expandedValues?: readonly ID[]; readonly highlightedValue?: ID | null
  readonly open?: boolean; readonly inputValue?: string; readonly results?: TreeSelectSyncInput<ID>['results']
  /** What matches the text of this update, from an owner that finds it without being asked. Nothing is searched then. */
  readonly matches?: TreeSelectSyncInput<ID>['matches']
}
export interface TreeSelectController<ID extends StableID = StableID> {
  readonly tree: Tree<ID>
  getSnapshot(): RevisionSnapshot<TreeSelectState<ID>>
  /** Runs the listener for every new state, before the application hears of the change. Returns the way to stop it. */
  follow(listener: () => void): () => void
  getActive(): boolean
  getInteraction(): InteractionState
  isDisabled(id: ID): boolean | null
  syncInteraction(input: InteractionStateInput): Result<InteractionState>
  syncControlledValues(values: TreeSelectControlledValues<NoInfer<ID>>): Result<RevisionSnapshot<TreeSelectState<ID>>>
  /**
   * Puts other rows and rules in the place of the old ones, together with the values that belong to them. What a
   * configuration leaves out takes its default. The query, its results and the place of the person stay as far as the
   * new rows allow it, so nothing is searched again. A value that the control keeps itself may be given as well, for one
   * that starts over.
   */
  configure(configuration: TreeSelectConfiguration<ID>, values?: TreeSelectControlledValues<NoInfer<ID>>): Result<RevisionSnapshot<TreeSelectState<ID>>>
  handleEvent(event: TreeSelectEvent<NoInfer<ID>>, expectedRevision?: number): RevisionResult<TreeSelectState<ID>, TreeSelectEffect<ID>>
  handleKeyboardInput(input: TreeSelectKeyboardInput, expectedRevision?: number): RevisionResult<TreeSelectState<ID>, TreeSelectEffect<ID>>
  resolveSearch(request: TreeSelectSearchRequest, matches: readonly NoInfer<ID>[], expectedRevision?: number): RevisionResult<TreeSelectState<ID>, TreeSelectEffect<ID>>
  /** Deliver an initial pending request after the host has attached; reconnects do not repeat it. */
  activateSearch(): boolean
  dispose(): void
}
interface Hooks<ID extends StableID> {
  value: TreeSelectControllerOptions<ID>['onValueChange']; expansion: TreeSelectControllerOptions<ID>['onExpandedValuesChange']
  cursor: TreeSelectControllerOptions<ID>['onHighlightedValueChange']; open: TreeSelectControllerOptions<ID>['onOpenChange']
  query: TreeSelectControllerOptions<ID>['onInputValueChange']; search: TreeSelectControllerOptions<ID>['onSearch']
  effect: TreeSelectControllerOptions<ID>['onEffect']; update: TreeSelectControllerOptions<ID>['onUpdate']
  request: TreeSelectControllerOptions<ID>['onOpenChangeRequest']
}
/** What a configuration becomes. Its `eligible` covers the disabled rows as well. */
interface Rules<ID extends StableID> {
  readonly tree: Tree<ID>; readonly selectionMode: 'single' | 'multiple'
  readonly policies: TreeSelectPolicies<ID> & { readonly eligible: (id: ID) => boolean }
}
interface Scope<ID extends StableID> {
  retired: boolean; admitting: boolean; interaction: InteractionState; hooks: Hooks<ID> | undefined; rules: Rules<ID>
  complete: ((effects: readonly TreeSelectEffect<ID>[]) => void) | undefined
}
/** What the values of the owner lead to. */
interface Admission<ID extends StableID> {
  readonly state: TreeSelectState<ID>; readonly effects: readonly TreeSelectEffect<ID>[]
  readonly rules: Rules<ID>; readonly interaction: InteractionState
  /** The row in the place of the one that the owner gave; undefined when the control took that one. */
  readonly highlighted: ID | null | undefined
}
interface EffectFrame<ID extends StableID> { readonly revision: number; readonly effects: TreeSelectEffect<ID>[] }
type Runtime<ID extends StableID> = SemanticController<TreeSelectState<ID>, TreeSelectEvent<ID>, TreeSelectEffect<ID>>

export function toTreeSelectEvent<ID extends StableID = StableID>(input: TreeSelectKeyboardInput): TreeSelectEvent<ID> | null {
  if (input.isComposing === true || input.altKey === true || input.ctrlKey === true || input.metaKey === true) return null
  switch (input.key) {
    case 'ArrowDown': return 'next'; case 'ArrowUp': return 'previous'; case 'ArrowRight': return 'right'; case 'ArrowLeft': return 'left'
    case 'Home': return 'first'; case 'End': return 'last'; case 'Enter': case ' ': return 'select'; case 'Escape': return 'close'
    default: return null
  }
}
function prepareRules<ID extends StableID>(configuration: TreeSelectConfiguration<ID>): Result<Rules<ID>> {
  const { tree, selectionMode = 'single', disabledItems, policies = {} } = configuration
  const { eligible, selectable, closeOnSelect } = policies
  if (eligible !== undefined && typeof eligible !== 'function' || selectable !== undefined && typeof selectable !== 'function'
    || closeOnSelect !== undefined && typeof closeOnSelect !== 'boolean') return { ok: false, error: { class: 'construction', code: 'invalid-option', message: 'TreeSelect requires predicate policies and boolean closeOnSelect.' } }
  const disabled = createDisabledItems(tree.preorder(), disabledItems)
  return disabled.ok ? { ok: true, value: { tree, selectionMode, policies: {
    eligible: id => !disabled.value.has(id) && eligible?.(id) !== false,
    ...(selectable === undefined ? {} : { selectable }), ...(closeOnSelect === undefined ? {} : { closeOnSelect }),
  } } } : disabled
}
/** A row to start at that the popup hides gives way to the nearest one that it shows. A row that is no row of the tree is a mistake. */
function placeCursor<ID extends StableID>(start: Result<TreeSelectState<ID>>, current: ID | null, { tree, policies }: Rules<ID>): Result<TreeSelectState<ID>> {
  if (!start.ok || current === null) return start
  if (!tree.has(current)) return tryCreateTreeSelectState<ID>(tree, { current })
  const placed = synchronizeTreeSelectState<ID>(tree, start.value, { current }, policies)
  return placed.ok ? { ok: true, value: placed.value.state } : placed
}
export function createTreeSelectController<ID extends StableID>(options: TreeSelectControllerOptions<ID>): Result<TreeSelectController<ID>> {
  const rules = prepareRules(options); if (!rules.ok) return rules
  const { tree, selectionMode } = rules.value
  const results = options.matches === undefined ? undefined : tryCreateTreeSelectResults(tree, options.matches)
  if (results && !results.ok) return results
  const start = tryCreateTreeSelectState(tree, { selectionMode, selected: options.value ?? options.defaultValue ?? [],
    expanded: options.expandedValues ?? options.defaultExpandedValues ?? [],
    open: options.open ?? options.defaultOpen ?? false, query: options.inputValue ?? options.defaultInputValue ?? '', ...(results?.ok ? { results: results.value } : {}) })
  const initial = placeCursor(start, options.highlightedValue !== undefined ? options.highlightedValue : options.defaultHighlightedValue ?? null, rules.value)
  const flags = { selection: options.value !== undefined, expansion: options.expandedValues !== undefined, cursor: options.highlightedValue !== undefined,
    open: options.open !== undefined, query: options.inputValue !== undefined }
  const scope: Scope<ID> = { retired: false, admitting: false, interaction: Object.freeze({ disabled: options.disabled ?? false, readOnly: options.readOnly ?? false }),
    hooks: { value: options.onValueChange, expansion: options.onExpandedValuesChange, cursor: options.onHighlightedValueChange,
      open: options.onOpenChange, query: options.onInputValueChange, search: options.onSearch, effect: options.onEffect, update: options.onUpdate, request: options.onOpenChangeRequest },
    rules: rules.value, complete: undefined }
  const link = createLink(scope)
  const runtime = createRuntime(initial, { flags, scope, link })
  if (!runtime.ok) return runtime
  const controller = new DOMTreeSelectController({ runtime: runtime.value, flags, scope, link })
  treeSelectLinks.set(controller, link)
  return { ok: true, value: controller }
}

/** Separate closure environment, like the runtime's: a held connection borrows the retireable hooks only. */
function createLink<ID extends StableID>(scope: Scope<ID>): ChoiceControllerLink {
  return { popup: new ChoiceOpenState(undefined, details => { scope.hooks?.request?.(details) }), surface: undefined }
}

const treeSelectLinks = new WeakMap<object, ChoiceControllerLink>()
/** Link of a controller this module created, so a connection reports the input it translates into one. */
export function getTreeSelectLink<ID extends StableID>(controller: TreeSelectController<ID>): ChoiceControllerLink | undefined {
  return treeSelectLinks.get(controller)
}

function treeSelectCloseReason<ID extends StableID>(event: TreeSelectEvent<ID>): LayerCloseReason | undefined {
  return event === 'select' || (typeof event === 'object' && event.type === 'select') ? 'select' : undefined
}
interface ControllerContext<ID extends StableID> { readonly flags: TreeSelectControlledParts; readonly scope: Scope<ID>; readonly link: ChoiceControllerLink }
/** Separate closure environment: runtime callbacks borrow the retireable scope, never construction options. */
function createRuntime<ID extends StableID>(initial: Result<TreeSelectState<ID>>, { flags, scope, link }: ControllerContext<ID>): Result<Runtime<ID>> {
  const { popup } = link
  return createSemanticController<TreeSelectState<ID>, TreeSelectEvent<ID>, TreeSelectCommand<ID>, TreeSelectEffect<ID>>({
    initial, interaction: scope.interaction, interactionIntent: treeSelectIntent,
    reducer: (state, event) => {
      const result = applyTreeSelectEvent(scope.rules.tree, state, event, scope.rules.policies)
      return scope.retired ? { ok: false, error: { class: 'transition-rejection', code: 'interaction-disabled', message: 'TreeSelect controller was disposed during input admission.' } } : result
    },
    reconcile: (previous, proposed) => admitLayer(link, reconcileTreeSelectState(scope.rules.tree, previous, proposed, popup.held ? { ...flags, open: true } : flags)),
    toEffect: toTreeSelectEffect,
    notify: [
      () => { scope.admitting = false },
      (before, after) => { if (!sameStableIDOrder(before.selection.selected, after.selection.selected)) scope.hooks?.value?.(after.selection.selected) },
      (before, after) => { if (!sameStableIDOrder(before.expansion.ids, after.expansion.ids)) scope.hooks?.expansion?.(after.expansion.ids) },
      (before, after) => { if (before.view.cursor.current !== after.view.cursor.current) scope.hooks?.cursor?.(after.view.cursor.current) },
      (before, after) => { if (before.open !== after.open && !popup.held) scope.hooks?.open?.(after.open, popup.cause.details(after.open)) },
      (before, after) => { if (before.request.query !== after.request.query) scope.hooks?.query?.(after.request.query) },
    ], complete: effects => scope.complete?.(effects),
  })
}

function toTreeSelectEffect<ID extends StableID>(command: TreeSelectCommand<ID>): TreeSelectEffect<ID> {
  return command.type === 'focus' ? { type: 'focus-element', id: command.id } : command
}

/** Layer capacity is checked before the state that needs the layer is accepted. */
function admitLayer<ID extends StableID>(link: ChoiceControllerLink, state: Result<TreeSelectState<ID>>): Result<TreeSelectState<ID>> {
  if (!state.ok) return state
  const admitted = link.surface?.admit(state.value.open)
  return admitted === undefined || admitted.ok ? state : admitted
}

class DOMTreeSelectController<ID extends StableID> implements TreeSelectController<ID> {
  readonly #runtime: Runtime<ID>; readonly #flags: TreeSelectControlledParts; readonly #scope: Scope<ID>
  readonly #link: ChoiceControllerLink
  #frame: EffectFrame<ID> | undefined
  #deliveredSearch: TreeSelectSearchRequest | undefined
  public constructor({ runtime, flags, scope, link }: ControllerContext<ID> & { readonly runtime: Runtime<ID> }) {
    this.#runtime = runtime; this.#flags = flags; this.#scope = scope; this.#link = link
    scope.complete = effects => { if (this.#frame) this.#finish(effects, this.#frame) }
  }
  public get tree(): Tree<ID> { return this.#scope.rules.tree }
  public getSnapshot(): RevisionSnapshot<TreeSelectState<ID>> { return this.#runtime.getSnapshot() }
  public follow(listener: () => void): () => void { return this.#runtime.follow(listener) }
  public getActive(): boolean { return !this.#scope.retired }
  public getInteraction(): InteractionState { return this.#scope.interaction }
  public isDisabled(id: ID): boolean | null {
    if (!this.tree.has(id)) return null
    return this.#scope.retired || this.#scope.interaction.disabled || !this.#scope.rules.policies.eligible(id)
  }
  public syncInteraction(input: InteractionStateInput): Result<InteractionState> {
    if (this.#scope.retired) return this.#retired()
    if (this.#scope.admitting) return this.#busy()
    const before = this.#scope.interaction, result = this.#runtime.syncInteraction(input)
    if (result.ok) { this.#scope.interaction = result.value; if (before.disabled !== result.value.disabled || before.readOnly !== result.value.readOnly) this.#scope.hooks?.update?.() }
    return result
  }
  public handleKeyboardInput(input: TreeSelectKeyboardInput, expectedRevision?: number): RevisionResult<TreeSelectState<ID>, TreeSelectEffect<ID>> {
    if (this.#scope.retired) return rejectRevisionInput(this.getSnapshot(), this.#retired().error)
    if (this.#scope.admitting) return rejectRevisionInput(this.getSnapshot(), this.#busy().error)
    const event = toTreeSelectEvent<ID>(input)
    return event === null ? this.#runtime.reject('unsupported-key', 'DOM keyboard input does not map to a TreeSelect event.')
      : this.#link.popup.cause.run('keyboard', input.key === 'Escape' ? 'escape' : undefined, () => this.handleEvent(event, expectedRevision))
  }
  public handleEvent(event: TreeSelectEvent<ID>, expectedRevision = this.getSnapshot().revision): RevisionResult<TreeSelectState<ID>, TreeSelectEffect<ID>> {
    if (this.#scope.retired) return rejectRevisionInput(this.getSnapshot(), this.#retired().error)
    if (this.#scope.admitting) return rejectRevisionInput(this.getSnapshot(), this.#busy().error)
    const { popup } = this.#link
    return popup.cause.run(undefined, treeSelectCloseReason(event), () => {
      const open = expectedRevision === this.getSnapshot().revision ? this.#nextOpen(event) : undefined
      if (open === undefined) return this.#handle(event, expectedRevision)
      let result: RevisionResult<TreeSelectState<ID>, TreeSelectEffect<ID>> | undefined
      popup.change({
        revision: () => this.getSnapshot().revision,
        getActive: () => this.getActive() && this.#link.surface?.getActive() !== false,
      }, open, {
        cause: undefined,
        apply: () => { result = this.#handle(event, expectedRevision); return result.ok },
        // A typed query and a chosen value stand on their own.
        keepsRefused: treeSelectCloseReason(event) !== undefined || (typeof event === 'object' && event.type === 'query'),
      })
      return result ?? this.#runtime.reject('interaction-disabled', 'The change of the open state was refused.')
    })
  }
  #handle(event: TreeSelectEvent<ID>, expectedRevision: number): RevisionResult<TreeSelectState<ID>, TreeSelectEffect<ID>> {
    const previous = this.#frame, frame: EffectFrame<ID> = { revision: this.getSnapshot().revision + 1, effects: [] }; this.#frame = frame
    this.#scope.admitting = true
    try {
      const result = this.#runtime.handle(event, expectedRevision)
      return result.ok ? Object.freeze({ ...result, commands: Object.freeze(frame.effects) }) : result
    } finally { this.#scope.admitting = false; this.#frame = previous }
  }
  /** The open state an accepted event would change to; undefined when it changes nothing or is rejected. */
  #nextOpen(event: TreeSelectEvent<ID>): boolean | undefined {
    const scope = this.#scope, { state } = this.getSnapshot()
    const type = typeof event === 'object' && event !== null ? event.type : event
    const selecting = type === 'select'
    // While open, only these can close it; while closed, results and clearing never open it.
    if ((state.open ? type !== 'close' && type !== 'toggle' && !selecting : type === 'results' || type === 'clear' || type === 'close' || selecting)
      || !requireInteraction(scope.interaction, treeSelectIntent(event)).ok) return undefined
    scope.admitting = true
    try {
      const preview = applyTreeSelectEvent(scope.rules.tree, state, event, scope.rules.policies)
      return preview.ok && preview.value.state.open !== state.open ? preview.value.state.open : undefined
    } finally { scope.admitting = false }
  }
  public resolveSearch(request: TreeSelectSearchRequest, matches: readonly ID[], expectedRevision?: number): RevisionResult<TreeSelectState<ID>, TreeSelectEffect<ID>> {
    return this.handleEvent({ type: 'results', request, results: matches }, expectedRevision)
  }
  public activateSearch(): boolean {
    if (this.#scope.retired || this.#scope.admitting || this.#scope.interaction.disabled) return false
    const state = this.getSnapshot().state
    if (!state.pending || this.#deliveredSearch === state.request) return false
    this.#deliveredSearch = state.request
    this.#scope.hooks?.search?.(state.request)
    return true
  }
  public syncControlledValues(values: TreeSelectControlledValues<ID>): Result<RevisionSnapshot<TreeSelectState<ID>>> {
    return this.#take(values)
  }
  public configure(configuration: TreeSelectConfiguration<ID>, values: TreeSelectControlledValues<ID> = {}): Result<RevisionSnapshot<TreeSelectState<ID>>> {
    return this.#take(values, configuration)
  }
  /** Takes the values of the owner, and rows and rules that come with them. What changes nothing makes no revision. */
  #take(values: TreeSelectControlledValues<ID>, configuration?: TreeSelectConfiguration<ID>): Result<RevisionSnapshot<TreeSelectState<ID>>> {
    const scope = this.#scope
    if (scope.retired) return this.#retired()
    if (scope.admitting) return this.#busy()
    scope.admitting = true
    let admitted: Result<Admission<ID>>
    try { admitted = this.#admit(values, configuration) } finally { scope.admitting = false }
    if (!admitted.ok) return admitted
    const { state, effects, rules, interaction, highlighted } = admitted.value, accepted = this.getSnapshot()
    if (state === accepted.state && configuration === undefined && highlighted === undefined) return { ok: true, value: accepted }
    const frame: EffectFrame<ID> = { revision: accepted.revision + 1, effects: [] }
    return this.#runtime.replace({ ok: true, value: state }, {
      commit: () => { scope.rules = rules; scope.interaction = interaction; this.#runtime.syncInteraction(interaction) },
      notices: [
        ...(highlighted === undefined ? [] : [() => { scope.hooks?.cursor?.(highlighted) }]),
        () => { this.#finish(effects, frame) },
      ],
    })
  }
  #admit(values: TreeSelectControlledValues<ID>, configuration: TreeSelectConfiguration<ID> | undefined): Result<Admission<ID>> {
    const { value, expandedValues, highlightedValue, open, inputValue, results, matches } = values, flags = this.#flags, scope = this.#scope
    const controlled = {
      value: flags.selection === true, expandedValues: flags.expansion === true, highlightedValue: flags.cursor === true,
      open: flags.open === true, inputValue: flags.query === true,
    }
    const given = { value, expandedValues, highlightedValue, open, inputValue }
    const error = controlledShapeError('tree select', controlled, configuration === undefined ? given
      : Object.fromEntries(Object.entries(given).filter(([name]) => controlled[name as keyof typeof controlled])))
    if (error) return { ok: false, error }
    const rules: Result<Rules<ID>> = configuration === undefined ? { ok: true, value: scope.rules } : prepareRules(configuration)
    if (!rules.ok) return rules
    const interaction: Result<InteractionState> = configuration === undefined ? { ok: true, value: scope.interaction } : tryCreateInteractionState(configuration)
    if (!interaction.ok) return interaction
    const update = synchronizeTreeSelectState(rules.value.tree, this.getSnapshot().state, {
      ...(value === undefined ? {} : { selected: value }), ...(expandedValues === undefined ? {} : { expanded: expandedValues }),
      ...(highlightedValue === undefined ? {} : { current: highlightedValue }), ...(open === undefined ? {} : { open }),
      ...(inputValue === undefined ? {} : { query: inputValue }), ...(results === undefined ? {} : { results }), ...(matches === undefined ? {} : { matches }),
      selectionMode: rules.value.selectionMode,
    }, rules.value.policies)
    if (!update.ok) return update
    const state = admitLayer(this.#link, { ok: true, value: update.value.state })
    if (!state.ok) return state
    // The application may have disposed of the control while its values were read.
    if (scope.retired) return this.#retired()
    const { current } = state.value.view.cursor
    return { ok: true, value: { state: state.value, effects: update.value.commands.map(toTreeSelectEffect), rules: rules.value, interaction: interaction.value,
      highlighted: !controlled.highlightedValue || highlightedValue === current ? undefined : current } }
  }
  public dispose(): void {
    if (this.#scope.retired) return
    this.#scope.retired = true
    const retired = this.#runtime.syncInteraction({ disabled: true, readOnly: true })
    if (retired.ok) this.#scope.interaction = retired.value
    try { this.#scope.hooks?.update?.() }
    finally {
      this.#scope.hooks = undefined; this.#scope.complete = undefined; this.#deliveredSearch = undefined
      this.#scope.rules = { ...this.#scope.rules, policies: { eligible: () => false } }
    }
  }
  #retired(): { readonly ok: false; readonly error: { readonly class: 'transition-rejection'; readonly code: 'interaction-disabled'; readonly message: string } } {
    return { ok: false, error: { class: 'transition-rejection', code: 'interaction-disabled', message: 'TreeSelect controller has been disposed.' } }
  }
  #busy(): { readonly ok: false; readonly error: { readonly class: 'transition-rejection'; readonly code: 'controller-busy'; readonly message: string } } {
    return { ok: false, error: { class: 'transition-rejection', code: 'controller-busy', message: 'TreeSelect is admitting another input.' } }
  }
  #finish(effects: readonly TreeSelectEffect<ID>[], frame: EffectFrame<ID>): void {
    attemptAll((attempt) => {
      for (const effect of effects) {
        const snapshot = this.getSnapshot(); if (this.#scope.retired || snapshot.revision !== frame.revision) break
        const state = snapshot.state
        if (effect.type === 'search' ? state.request !== effect.request || !state.pending
          : effect.type === 'close-popup' ? state.open : this.#scope.interaction.disabled || !state.open || state.pending || state.view.cursor.current !== effect.id) continue
        if (effect.type === 'search') {
          if (this.#deliveredSearch === effect.request) continue
          this.#deliveredSearch = effect.request
        }
        frame.effects.push(effect)
        attempt(() => { if (effect.type === 'search') this.#scope.hooks?.search?.(effect.request); else this.#scope.hooks?.effect?.(effect) })
      }
      attempt(() => { this.#scope.hooks?.update?.() })
    })
  }
}
