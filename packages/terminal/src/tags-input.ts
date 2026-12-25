import type { Result } from '@sectile/core'
import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import {
  createTagsInputController,
  type TagsInputCommand,
  type TagsInputConfiguration,
  type TagsInputControlledValues,
  type TagsInputControllerOptions,
  type TagsInputEvent,
  type TagsInputState,
} from '@sectile/core/tags-input'
import { unsupportedKey } from './choice/terminal-choice.js'
import { TerminalConfiguredControl, type TerminalConfiguredConnection } from './composite/terminal-control.js'
import { applyTerminalTextInput, type TerminalKeyboardInput } from './keyboard.js'

export type { TagsInputChange, TagsInputConfiguration, TagsInputControlledValues } from '@sectile/core/tags-input'

export interface TagsInputOptions extends TagsInputControllerOptions {
  readonly onUpdate?: () => void
}

export type TagsInputValueChangeHandler = NonNullable<TagsInputOptions['onValueChange']>
export type TagsInputInputValueChangeHandler = NonNullable<TagsInputOptions['onInputValueChange']>
export type TagsInputAnnounceHandler = NonNullable<TagsInputOptions['onAnnounce']>
export type TagsInputUpdateHandler = NonNullable<TagsInputOptions['onUpdate']>

export type TagsInputConnection = TerminalConfiguredConnection<
  TagsInputEvent, TagsInputState, TagsInputConfiguration, TagsInputControlledValues
>

export function createTagsInput(options: TagsInputOptions = {}): FacadeConnection<TagsInputConnection> {
  return unwrap(tryCreateTagsInput(options))
}

export function tryCreateTagsInput(options: TagsInputOptions = {}): Result<FacadeConnection<TagsInputConnection>> {
  return createFacadeConnection(options, (connected: TagsInputOptions): Result<TagsInputConnection> => {
    const controller = createTagsInputController<TerminalKeyboardInput, TagsInputCommand>(connected, {
      toEvent: toTagsInputEvent,
      toEffect: (command) => command,
      unsupported: unsupportedKey,
    })
    return controller.ok
      ? { ok: true, value: new TerminalConfiguredControl({ ...connected, controller: controller.value }, toTagsInputEvent) }
      : controller
  })
}

/** A terminal shows no caret in the text, which is always written at its end. */
function toTagsInputEvent(input: TerminalKeyboardInput, { tags, draft, current }: TagsInputState): TagsInputEvent | null {
  const { key } = input
  if (input.altKey === true || input.ctrlKey === true) return null
  if (key === 'enter') return { type: 'add' }
  if (key === 'left') return tags.length === 0 ? null : 'previous'
  if (key === 'right') return current === null ? null : 'next'
  if (key === 'delete') return current === null ? null : 'remove-current'
  if (key === 'backspace') {
    if (current !== null) return 'remove-current'
    if (draft === '') return tags.length === 0 ? null : 'remove-last'
  }
  const value = applyTerminalTextInput(draft, input)
  return value === null ? null : { type: 'type', value }
}
