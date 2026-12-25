import { controlledShapeError, createSemanticController } from './adapter-runtime.js'
import { choiceEligibility, type ChoiceHost } from './choice-controller.js'
import {
  applyLinearActionEvent,
  tryCreateLinearActionState,
  type LinearActionCommand,
  type LinearActionEvent,
  type LinearActionPolicies,
  type LinearActionState,
} from './internal/composites/linear-action.composite.js'
import { requireInteraction, tryCreateInteractionState } from './interaction.js'
import { rejectRevisionInput, type RevisionResult, type RevisionSnapshot } from './revision.js'
import type { Result, StableID } from './shared.js'
import { tryCreateSequence, type Sequence } from './structures/sequence.js'

export {
  applyLinearActionEvent as applyToolbarEvent,
  createLinearActionState as createToolbarState,
  type LinearActionCommand as ToolbarCommand,
  type LinearActionEvent as ToolbarEvent,
  type LinearActionPolicies as ToolbarPolicies,
  type LinearActionState as ToolbarState,
  type LinearActionStateInput as ToolbarStateInput,
  type LinearActionUpdate as ToolbarUpdate,
} from './internal/composites/linear-action.composite.js'

export { tryCreateLinearActionState as tryCreateToolbarState } from './internal/composites/linear-action.composite.js'

export interface ToolbarControllerOptions<ID extends StableID = StableID> {
  readonly items: readonly ID[]
  readonly disabled?: boolean
  readonly policies?: LinearActionPolicies<ID>
  readonly disabledItems?: readonly ID[]
  readonly highlightedValue?: ID | null
  readonly defaultHighlightedValue?: ID | null
  readonly onHighlightedValueChange?: (value: ID | null) => void
  /** Runs after the highlight of the same event was reported and shown. */
  readonly onInvoke?: (id: ID) => void
}

/** What the owner of a toolbar holds now. Its highlight is given exactly when the toolbar was created with it. */
export interface ToolbarControlledValues<ID extends StableID = StableID> {
  readonly highlightedValue?: ID | null
}

/** What a host adds to a toolbar: how it reads its keys, and what it does once an event was accepted. */
export type ToolbarHost<ID extends StableID, Input> = Pick<
  ChoiceHost<Input, LinearActionEvent<ID>, LinearActionCommand<ID>, LinearActionCommand<ID>>,
  'toEvent' | 'unsupported' | 'complete'
>

/** A toolbar without a screen. */
export interface ToolbarController<ID extends StableID, Input> {
  readonly domain: Sequence<ID>
  /** Whether a person may use the item now: it is one of the items, not disabled, and the toolbar is not either. */
  available(id: ID): boolean
  getSnapshot(): RevisionSnapshot<LinearActionState<ID>>
  syncControlledValues(values: ToolbarControlledValues<ID>): Result<RevisionSnapshot<LinearActionState<ID>>>
  handleKeyboardInput(input: Input): RevisionResult<LinearActionState<ID>, LinearActionCommand<ID>>
  handleEvent(event: LinearActionEvent<ID>): RevisionResult<LinearActionState<ID>, LinearActionCommand<ID>>
}

export function createToolbarController<ID extends StableID, Input>(
  options: ToolbarControllerOptions<ID>,
  host: ToolbarHost<ID, Input>,
): Result<ToolbarController<ID, Input>> {
  const domain = tryCreateSequence(options.items)
  if (!domain.ok) return domain
  const eligible = choiceEligibility(domain.value, options)
  if (!eligible.ok) return eligible
  const interaction = tryCreateInteractionState(options)
  if (!interaction.ok) return interaction
  const policies: LinearActionPolicies<ID> = Object.freeze({ ...options.policies, eligible: eligible.value })
  const { highlightedValue, defaultHighlightedValue = null } = options
  const controlled = { highlightedValue: highlightedValue !== undefined }
  const runtime = createSemanticController<
    LinearActionState<ID>, LinearActionEvent<ID>, LinearActionCommand<ID>, LinearActionCommand<ID>
  >({
    interaction: interaction.value,
    initial: tryCreateLinearActionState(domain.value, {
      current: highlightedValue === undefined ? defaultHighlightedValue : highlightedValue,
    }),
    reducer: (state, event) => applyLinearActionEvent(domain.value, state, event, policies),
    reconcile: (previous, proposed) => ({ ok: true, value: controlled.highlightedValue ? previous : proposed }),
    notify: (previous, proposed) => {
      const { current } = proposed.cursor
      if (previous.cursor.current !== current) options.onHighlightedValueChange?.(current)
    },
    toEffect: (command) => command,
    complete: (commands) => {
      try { host.complete?.(commands) }
      finally { for (const { type, id } of commands) if (type === 'invoke') options.onInvoke?.(id) }
    },
  })
  if (!runtime.ok) return runtime
  const { getSnapshot, handle, replace } = runtime.value
  return { ok: true, value: Object.freeze({
    domain: domain.value,
    available: (id: ID) => !interaction.value.disabled && domain.value.contains(id) && eligible.value(id),
    getSnapshot,
    syncControlledValues: (values: ToolbarControlledValues<ID>): Result<RevisionSnapshot<LinearActionState<ID>>> => {
      const error = controlledShapeError('toolbar', controlled, values)
      if (error !== null) return { ok: false, error }
      const { current } = getSnapshot().state.cursor
      return values.highlightedValue === current
        ? { ok: true, value: getSnapshot() }
        : replace(tryCreateLinearActionState(domain.value, { current: values.highlightedValue ?? null }))
    },
    handleKeyboardInput: (input: Input) => {
      const permitted = requireInteraction(interaction.value, 'navigate')
      if (!permitted.ok) return rejectRevisionInput(getSnapshot(), permitted.error)
      const event = host.toEvent(input)
      return event === null ? rejectRevisionInput(getSnapshot(), host.unsupported(input, 'toolbar')) : handle(event)
    },
    handleEvent: (event: LinearActionEvent<ID>) => handle(event),
  }) }
}
