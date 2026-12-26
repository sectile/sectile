import type { InteractionIntent, InteractionStateInput } from './interaction.js'
import { asTransitionRejection, fail, ok } from './internal/kernel/foundation.js'
import { createMachineUpdate, type MachineUpdate } from './internal/kernel/machine.js'
import {
  createConfiguredController,
  type ConfiguredController,
  type ConfiguredRuntime,
  type ControlHost,
} from './owned-controller.js'
import { unwrap } from './result.js'
import type { Result } from './shared.js'

export interface EditableState {
  readonly value: string
  /** The text of an open edit. Without one it is the value. */
  readonly draft: string
  readonly editing: boolean
}

export type EditableEvent =
  | 'start-edit'
  | 'commit'
  /**
   * The person went on to something else. The edit is committed as well, but the focus stays where it is now. A text
   * that the policies refuse keeps the edit open.
   */
  | 'leave'
  | 'cancel'
  | { readonly type: 'input'; readonly text: string }

export type EditableCommand =
  | { readonly type: 'focus-input' | 'focus-preview' }
  | { readonly type: 'commit'; readonly value: string }

export interface EditablePolicies {
  /** Makes the value from a text before it is checked. */
  readonly normalize?: (draft: string) => string
  readonly validate?: (draft: string) => boolean
  /** Defaults to true. */
  readonly allowEmpty?: boolean
}

export type EditableNormalizer = NonNullable<EditablePolicies['normalize']>
export type EditableValidatePredicate = NonNullable<EditablePolicies['validate']>
export type EditableUpdate = MachineUpdate<EditableState, EditableCommand>

export function createEditableState(value: string = '', draft: string = value, editing: boolean = false): EditableState {
  return unwrap(tryCreateEditableState(value, draft, editing))
}

export function tryCreateEditableState(value: string = '', draft: string = value, editing: boolean = false): Result<EditableState> {
  if (typeof value !== 'string' || typeof draft !== 'string') {
    return fail('construction', 'invalid-editable-text', 'Editable value and draft must be strings.')
  }
  if (typeof editing !== 'boolean') return fail('construction', 'invalid-option', 'An editable is in an edit or not.', { editing })
  if (!editing && draft !== value) {
    return fail('construction', 'idle-editable-has-draft', 'An idle editable must keep its draft synchronized with value.')
  }
  return ok(Object.freeze({ value, draft, editing }))
}

/** A person can always get out of an edit, and leaving changes nothing where none is open. */
export function editableIntent(event: EditableEvent): InteractionIntent {
  return event === 'cancel' || event === 'leave' ? 'configure' : 'mutate'
}

export function applyEditableEvent(state: EditableState, event: EditableEvent, policies: EditablePolicies = {}): Result<EditableUpdate> {
  const { value, draft, editing } = state
  const valid = tryCreateEditableState(value, draft, editing)
  if (!valid.ok) return asTransitionRejection(valid)
  switch (event) {
    case 'start-edit': return createMachineUpdate(change(state, { editing: true }), editing ? [] : [{ type: 'focus-input' }])
    case 'cancel': return createMachineUpdate(change(state, { draft: value, editing: false }), editing ? [{ type: 'focus-preview' }] : [])
    case 'commit': case 'leave': {
      if (!editing) return createMachineUpdate(state)
      const next = policies.normalize?.(draft) ?? draft
      if (next.length === 0 && policies.allowEmpty === false) {
        return fail('transition-rejection', 'editable-empty-value', 'Editable policy rejects an empty value.')
      }
      if (policies.validate?.(next) === false) {
        return fail('transition-rejection', 'editable-invalid-value', 'Editable policy rejected the draft.')
      }
      return createMachineUpdate(change(state, { value: next, draft: next, editing: false }), [
        { type: 'commit', value: next }, ...(event === 'leave' ? [] : [{ type: 'focus-preview' } as const]),
      ])
    }
  }
  if (typeof event !== 'object' || event === null || event.type !== 'input') {
    return fail('transition-rejection', 'invalid-editable-event', 'Editable event must open, type, commit, leave or cancel.', { event })
  }
  if (typeof event.text !== 'string') return fail('transition-rejection', 'invalid-editable-text', 'Editable draft must be text.')
  return editing
    ? createMachineUpdate(change(state, { draft: event.text }))
    : fail('transition-rejection', 'editable-not-editing', 'Draft input requires editing mode.')
}

/** Takes the value of the owner. The text of an open edit stays. An editable that cannot be edited now ends the edit. */
export function synchronizeEditableState(
  state: EditableState,
  { value = state.value, editable = true }: { readonly value?: string | undefined; readonly editable?: boolean } = {},
): Result<EditableState> {
  if (typeof value !== 'string') return tryCreateEditableState(value)
  const editing = state.editing && editable
  return ok(change(state, { value, draft: editing ? state.draft : value, editing }))
}

function change(
  state: EditableState,
  { value = state.value, draft = state.draft, editing = state.editing }: Partial<EditableState>,
): EditableState {
  return value === state.value && draft === state.draft && editing === state.editing ? state : Object.freeze({ value, draft, editing })
}

/** What an owner can change while the control is in use. What it leaves out takes its default. */
export interface EditableConfiguration extends InteractionStateInput {
  readonly policies?: EditablePolicies
}

/** What the owner holds now. The value is given exactly when the control was created with it. */
export interface EditableControlledValues { readonly value?: string }

export interface EditableControllerOptions extends EditableConfiguration, EditableControlledValues {
  readonly defaultValue?: string
  readonly onValueChange?: (value: string) => void
  /** Hears that an edit was opened or ended, also when it ended because the control was disabled or made read-only. */
  readonly onEditingChange?: (editing: boolean) => void
}

/** An editable without a screen. */
export interface EditableController<Input, Effect> extends ConfiguredController<
  EditableConfiguration, EditableState, EditableEvent, Input, Effect, EditableControlledValues
> {
  /** Whether the policies take the text as it is now. */
  canCommit(): boolean
}

interface EditableSetup { readonly policies: EditablePolicies; readonly editable: boolean }
/** Whether an edit is open is for the control to say, so the owner only hears of it. */
interface EditableValues extends EditableControlledValues { readonly editing?: boolean }

export function createEditableController<Input, Effect>(
  options: EditableControllerOptions,
  host: ControlHost<Input, EditableEvent, EditableCommand, Effect, EditableState>,
): Result<EditableController<Input, Effect>> {
  const { value, defaultValue } = options
  const controlled = value !== undefined
  const created: Result<ConfiguredRuntime<
    EditableConfiguration, EditableSetup, EditableState, EditableEvent, Input, Effect, EditableValues
  >> = createConfiguredController<
    EditableConfiguration, EditableSetup, EditableState, EditableEvent, EditableCommand, Input, Effect, EditableValues
  >({
    name: 'editable',
    prepare: ({ policies = {}, disabled, readOnly }) => ok({ policies, editable: disabled !== true && readOnly !== true }),
    create: () => tryCreateEditableState(value ?? defaultValue),
    values: {
      value: {
        controlled,
        read: (state) => state.value,
        notify: (next) => { options.onValueChange?.(next) },
      },
      editing: {
        controlled: false,
        read: (state) => state.editing,
        notify: (editing) => { options.onEditingChange?.(editing) },
      },
    },
    intent: editableIntent,
    // The key that cancels an edit belongs to whatever is around the control while there is none.
    refine: (event, { editing }) => (event === 'cancel' && !editing ? null : event),
    apply: ({ policies }, state, event) => applyEditableEvent(state, event, policies),
    reconcile: (_setup, previous, proposed) => controlled ? synchronizeEditableState(proposed, { value: previous.value }) : ok(proposed),
    synchronize: ({ editable }, state, { value: next }) => {
      const taken = synchronizeEditableState(state, { value: next, editable })
      return taken.ok
        ? createMachineUpdate(taken.value, state.editing && !taken.value.editing ? [{ type: 'focus-preview' }] : [])
        : taken
    },
  }, options, host)
  if (!created.ok) return created
  const { controller, setup } = created.value
  const { getSnapshot } = controller
  return ok(Object.freeze({
    ...controller,
    configure: (configuration: EditableConfiguration, values?: EditableControlledValues) => {
      const { editing } = getSnapshot().state
      const configured = controller.configure(configuration, values)
      if (editing && configured.ok && !configured.value.state.editing) options.onEditingChange?.(false)
      return configured
    },
    canCommit: () => applyEditableEvent(getSnapshot().state, 'commit', setup().policies).ok,
  }))
}
