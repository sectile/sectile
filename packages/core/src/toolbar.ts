import { choiceEligibility } from './choice-controller.js'
import {
  applyLinearActionEvent,
  tryCreateLinearActionState,
  type LinearActionCommand,
  type LinearActionEvent,
  type LinearActionPolicies,
  type LinearActionState,
} from './internal/composites/linear-action.composite.js'
import { createOwnedController, type ControlHost, type OwnedController } from './owned-controller.js'
import type { RevisionSnapshot } from './revision.js'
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
  ControlHost<Input, LinearActionEvent<ID>, LinearActionCommand<ID>, LinearActionCommand<ID>>,
  'toEvent' | 'unsupported' | 'complete'
>

/** A toolbar without a screen. */
export interface ToolbarController<ID extends StableID, Input>
  extends OwnedController<LinearActionState<ID>, LinearActionEvent<ID>, Input, LinearActionCommand<ID>> {
  readonly domain: Sequence<ID>
  /** Whether a person may use the item now: it is one of the items, not disabled, and the toolbar is not either. */
  available(id: ID): boolean
  syncControlledValues(values: ToolbarControlledValues<ID>): Result<RevisionSnapshot<LinearActionState<ID>>>
}

export function createToolbarController<ID extends StableID, Input>(
  options: ToolbarControllerOptions<ID>,
  host: ToolbarHost<ID, Input>,
): Result<ToolbarController<ID, Input>> {
  const domain = tryCreateSequence(options.items)
  if (!domain.ok) return domain
  const eligible = choiceEligibility(domain.value, options)
  if (!eligible.ok) return eligible
  const policies: LinearActionPolicies<ID> = Object.freeze({ ...options.policies, eligible: eligible.value })
  const { highlightedValue, defaultHighlightedValue = null } = options
  const controlled = highlightedValue !== undefined
  const created = createOwnedController<
    LinearActionState<ID>, LinearActionEvent<ID>, LinearActionCommand<ID>, Input, LinearActionCommand<ID>, ToolbarControlledValues<ID>
  >({
    name: 'toolbar',
    initial: tryCreateLinearActionState(domain.value, { current: controlled ? highlightedValue : defaultHighlightedValue }),
    values: {
      highlightedValue: {
        controlled,
        read: (state) => state.cursor.current,
        notify: (value) => { options.onHighlightedValueChange?.(value) },
      },
    },
    apply: (state, event) => applyLinearActionEvent(domain.value, state, event, policies),
    reconcile: (previous, proposed) => ({ ok: true, value: controlled ? previous : proposed }),
    intent: () => 'navigate',
  }, options, {
    toEvent: host.toEvent,
    unsupported: host.unsupported,
    toEffect: (command) => command,
    complete: (commands) => {
      try { host.complete?.(commands) }
      finally { for (const { type, id } of commands) if (type === 'invoke') options.onInvoke?.(id) }
    },
  })
  if (!created.ok) return created
  const { getInteraction, getSnapshot, handleEvent, handleKeyboardInput, take } = created.value
  return { ok: true, value: Object.freeze({
    domain: domain.value,
    available: (id: ID) => !getInteraction().disabled && domain.value.contains(id) && eligible.value(id),
    getSnapshot,
    syncControlledValues: (values: ToolbarControlledValues<ID>) => take(values, (state) => {
      const { highlightedValue: current = null } = values
      if (current === state.cursor.current) return { ok: true, value: { state, commands: [] } }
      const next = tryCreateLinearActionState(domain.value, { current })
      return next.ok ? { ok: true, value: { state: next.value, commands: [] } } : next
    }),
    handleKeyboardInput,
    handleEvent,
  }) }
}
