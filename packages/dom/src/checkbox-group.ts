import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import type { Result, StableID } from '@sectile/core'
import {
  createCheckboxGroupController,
  type CheckboxGroupCommand,
  type CheckboxGroupControllerOptions,
  type CheckboxGroupControlledValues,
  type CheckboxGroupEvent,
  type CheckboxGroupState,
} from '@sectile/core/checkbox-group'
import type { RevisionSnapshot } from '@sectile/core/revision'
import { DOMRovingChoice } from './choice/roving-choice.js'
import { stableIDToken } from './identity.js'
import { horizontalArrow, unsupportedKey, type KeyboardInput, type ReadingDirection } from './interaction/keyboard.js'

export type { CheckboxGroupControlledValues } from '@sectile/core/checkbox-group'

export interface CheckboxGroupOptions<ID extends StableID = StableID> extends CheckboxGroupControllerOptions<ID> {
  readonly root: HTMLElement
  readonly orientation?: 'horizontal' | 'vertical'
  readonly direction?: ReadingDirection
  readonly label?: string
  readonly onUpdate?: () => void
}

export interface CheckboxGroupConnection<ID extends StableID = StableID> {
  getSnapshot(): RevisionSnapshot<CheckboxGroupState<ID>>
  syncControlledValues(values: CheckboxGroupControlledValues<ID>): Result<RevisionSnapshot<CheckboxGroupState<ID>>>
  setItemAttributes(element: HTMLElement, attributes: { readonly id: ID }): void
  handleEvent(event: CheckboxGroupEvent<ID>): boolean
  disconnect(): void
}

export function createCheckboxGroup<ID extends StableID>(options: CheckboxGroupOptions<ID>): FacadeConnection<CheckboxGroupConnection<ID>> {
  return unwrap(tryCreateCheckboxGroup(options))
}

export function tryCreateCheckboxGroup<ID extends StableID>(options: CheckboxGroupOptions<ID>): Result<FacadeConnection<CheckboxGroupConnection<ID>>> {
  return createFacadeConnection(options, tryCreateCheckboxGroupConnection)
}

/** A checkbox answers Space. Enter is left to the form around it, and Escape to an enclosing popup. */
export function toCheckboxGroupEvent<ID extends StableID = StableID>(
  input: KeyboardInput,
  orientation: 'horizontal' | 'vertical' = 'vertical',
  direction: ReadingDirection = 'ltr',
): CheckboxGroupEvent<ID> | null {
  if (input.altKey || input.ctrlKey || input.metaKey) return null
  if (input.key === 'Home') return 'first'
  if (input.key === 'End') return 'last'
  if (input.key === ' ') return 'toggle'
  if (orientation === 'horizontal') return horizontalArrow(input.key, direction)
  if (input.key === 'ArrowDown') return 'next'
  if (input.key === 'ArrowUp') return 'previous'
  return null
}

function tryCreateCheckboxGroupConnection<ID extends StableID>(options: CheckboxGroupOptions<ID>): Result<CheckboxGroupConnection<ID>> {
  let choice: DOMRovingChoice<ID, CheckboxGroupEvent<ID>, CheckboxGroupControlledValues<ID>>
  const created = createCheckboxGroupController<ID, KeyboardInput, CheckboxGroupCommand<ID>>(options, {
    toEvent: (input) => toCheckboxGroupEvent<ID>(input, options.orientation, options.direction),
    toEffect: (command) => command,
    unsupported: unsupportedKey,
    complete: (effects) => { choice.complete(effects.length > 0) },
  })
  if (!created.ok) return created
  const controller = created.value
  choice = new DOMRovingChoice({
    root: options.root,
    controller,
    rootAttributes: {
      role: 'group',
      dir: options.direction,
      ...(options.label === undefined ? {} : { 'aria-label': options.label }),
      'aria-disabled': options.disabled === true ? 'true' : undefined,
      'data-orientation': options.orientation ?? 'vertical',
      'data-scope': 'checkbox-group',
      'data-part': 'root',
      'data-disabled': options.disabled === true ? '' : undefined,
      'data-readonly': options.readOnly === true ? '' : undefined,
    },
    press: (id) => ({ type: 'toggle', id }),
    enter: (id) => ({ type: 'focus', id }),
    onUpdate: options.onUpdate,
  })
  return { ok: true, value: {
    getSnapshot: () => choice.getSnapshot(),
    syncControlledValues: (values) => choice.syncControlledValues(values),
    setItemAttributes: (element, { id }) => {
      const { selection, cursor } = choice.getSnapshot().state
      const checked = selection.has(id), unavailable = !controller.available(id)
      choice.setItemAttributes(element, id, {
        role: 'checkbox',
        ...(element.tagName === 'BUTTON' ? { type: 'button' } : {}),
        'aria-checked': String(checked),
        'aria-disabled': unavailable ? 'true' : undefined,
        'aria-readonly': options.readOnly === true ? 'true' : undefined,
        disabled: unavailable ? true : undefined,
        'data-checkbox-group-id': stableIDToken(id),
        'data-scope': 'checkbox-group',
        'data-part': 'item',
        'data-state': checked ? 'checked' : 'unchecked',
        'data-highlighted': cursor.current === id ? '' : undefined,
        'data-disabled': unavailable ? '' : undefined,
      })
    },
    handleEvent: (event) => choice.handleEvent(event),
    disconnect: () => { choice.disconnect() },
  } }
}
