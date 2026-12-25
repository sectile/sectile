import type { Result } from '@sectile/core'
import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import {
  createEditableController,
  type EditableCommand,
  type EditableConfiguration,
  type EditableController,
  type EditableControlledValues,
  type EditableControllerOptions,
  type EditableEvent,
  type EditableState,
} from '@sectile/core/editable'
import { unwrap } from '@sectile/core/result'
import { unsupportedKey } from './choice/terminal-choice.js'
import { TerminalConfiguredControl, type TerminalConfiguredConnection } from './composite/terminal-control.js'
import { applyTerminalTextInput, type TerminalKeyboardInput } from './keyboard.js'

export type { EditableConfiguration, EditableControlledValues } from '@sectile/core/editable'

export interface EditableOptions extends EditableControllerOptions {
  readonly onUpdate?: () => void
}

export type EditableValueChangeHandler = NonNullable<EditableOptions['onValueChange']>
export type EditableEditingChangeHandler = NonNullable<EditableOptions['onEditingChange']>
export type EditableUpdateHandler = NonNullable<EditableOptions['onUpdate']>

/** A terminal has no focus of its own, so an application sends `leave` when a person goes on to something else. */
export interface EditableConnection extends TerminalConfiguredConnection<
  EditableEvent, EditableState, EditableConfiguration, EditableControlledValues
> {
  /** Whether the policies take the text as it is now. */
  canCommit(): boolean
}

export function createEditable(options: EditableOptions = {}): FacadeConnection<EditableConnection> {
  return unwrap(tryCreateEditable(options))
}

export function tryCreateEditable(options: EditableOptions = {}): Result<FacadeConnection<EditableConnection>> {
  return createFacadeConnection(options, (connected: EditableOptions): Result<EditableConnection> => {
    const controller = createEditableController<TerminalKeyboardInput, EditableCommand>(connected, {
      toEvent: toEditableEvent,
      toEffect: (command) => command,
      unsupported: unsupportedKey,
    })
    return controller.ok
      ? { ok: true, value: new TerminalEditable({ ...connected, controller: controller.value }, toEditableEvent) }
      : controller
  })
}

function toEditableEvent(input: TerminalKeyboardInput, { draft, editing }: EditableState): EditableEvent | null {
  const { key, altKey, ctrlKey } = input
  if (altKey === true || ctrlKey === true) return null
  if (key === 'enter') return editing ? 'commit' : 'start-edit'
  // Without an edit the key is for what is around the control.
  if (!editing) return null
  if (key === 'escape') return 'cancel'
  const text = applyTerminalTextInput(draft, input)
  return text === null ? null : { type: 'input', text }
}

class TerminalEditable
  extends TerminalConfiguredControl<
    EditableEvent, EditableState, EditableCommand, EditableConfiguration, EditableControlledValues,
    EditableController<TerminalKeyboardInput, EditableCommand>
  >
  implements EditableConnection {
  public canCommit(): boolean { return this.controller.canCommit() }
}
