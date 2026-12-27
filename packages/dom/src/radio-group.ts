import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import type { Result, StableID } from '@sectile/core'
import type { RevisionSnapshot } from '@sectile/core/revision'
import {
  createRadioGroupController as createCoreRadioGroupController,
  type RadioGroupController as CoreRadioGroupController,
  type RadioGroupControllerOptions as CoreRadioGroupControllerOptions,
  type RadioGroupControlledValues,
  type RadioGroupEvent,
  type RadioGroupState,
} from '@sectile/core/radio-group'
import { stableIDToken } from './identity.js'
import { DOMRovingChoice, strayed } from './choice/roving-choice.js'
import { horizontalArrow, unsupportedKey, type KeyboardInput, type ReadingDirection } from './interaction/keyboard.js'

export type { RadioGroupControlledValues } from '@sectile/core/radio-group'

export type RadioGroupEffect<ID extends StableID = StableID> =
  { readonly type: 'focus-radio'; readonly id: ID }

export interface RadioGroupControllerOptions<ID extends StableID = StableID> extends CoreRadioGroupControllerOptions<ID> {
  readonly direction?: ReadingDirection
}

/** The radio group without elements, for a host that renders the items itself. */
export type RadioGroupController<ID extends StableID = StableID> =
  CoreRadioGroupController<ID, KeyboardInput, RadioGroupEffect<ID>>

export interface RadioGroupOptions<ID extends StableID = StableID> extends RadioGroupControllerOptions<ID> {
  readonly root: HTMLElement
  /** How the items lie, for assistive technology. The keys are the same: every arrow moves in a radio group. */
  readonly orientation?: 'horizontal' | 'vertical'
  readonly label?: string
  readonly onUpdate?: () => void
}

export type RadioGroupValueChangeHandler<ID extends StableID = StableID> = NonNullable<RadioGroupOptions<ID>['onValueChange']>
export type RadioGroupHighlightedValueChangeHandler<ID extends StableID = StableID> = NonNullable<RadioGroupOptions<ID>['onHighlightedValueChange']>
export type RadioGroupUpdateHandler<ID extends StableID = StableID> = NonNullable<RadioGroupOptions<ID>['onUpdate']>

export interface RadioGroupConnection<ID extends StableID = StableID> {
  getSnapshot(): RevisionSnapshot<RadioGroupState<ID>>
  syncControlledValues(values: RadioGroupControlledValues<ID>): Result<RevisionSnapshot<RadioGroupState<ID>>>
  setItemAttributes(element: HTMLElement, id: ID): void
  handleEvent(event: RadioGroupEvent<ID>): boolean
  disconnect(): void
}

export interface RadioGroupRootAttributesOptions {
  readonly orientation?: 'horizontal' | 'vertical'
  readonly direction?: ReadingDirection
  readonly label?: string
  readonly disabled?: boolean
  readonly readOnly?: boolean
}

export interface RadioGroupItemAttributesOptions<ID extends StableID = StableID> {
  readonly id: ID
  readonly checked: boolean
  readonly highlighted: boolean
  /** Whether Tab stops at the item. Defaults to `highlighted`; without a highlight another item has to take it. */
  readonly tabStop?: boolean
  readonly disabled?: boolean
}

export interface RadioGroupInputAttributesOptions {
  readonly name?: string
  readonly value: string
  readonly form?: string
  readonly checked: boolean
  readonly required?: boolean
  readonly disabled?: boolean
}

export function getRadioGroupRootAttributes(
  options: RadioGroupRootAttributesOptions = {},
): Readonly<Record<string, string | undefined>> {
  return Object.freeze({
    role: 'radiogroup',
    'aria-orientation': options.orientation ?? 'vertical',
    dir: options.direction,
    ...(options.label === undefined ? {} : { 'aria-label': options.label }),
    'aria-disabled': options.disabled === true ? 'true' : undefined,
    'aria-readonly': options.readOnly === true ? 'true' : undefined,
    'data-scope': 'radio-group',
    'data-part': 'root',
    'data-disabled': options.disabled === true ? '' : undefined,
    'data-readonly': options.readOnly === true ? '' : undefined,
  })
}

export function getRadioGroupItemAttributes<ID extends StableID>(
  options: RadioGroupItemAttributesOptions<ID>,
): Readonly<Record<string, string | number | boolean | undefined>> {
  return Object.freeze({
    role: 'radio',
    type: 'button',
    tabindex: options.disabled !== true && (options.tabStop ?? options.highlighted) ? 0 : -1,
    'aria-checked': String(options.checked),
    'aria-disabled': options.disabled === true ? 'true' : undefined,
    disabled: options.disabled === true ? true : undefined,
    'data-radio-group-id': stableIDToken(options.id),
    'data-scope': 'radio-group',
    'data-part': 'item',
    'data-state': options.checked ? 'checked' : 'unchecked',
    'data-highlighted': options.highlighted ? '' : undefined,
    'data-disabled': options.disabled === true ? '' : undefined,
  })
}

export function getRadioGroupInputAttributes(
  options: RadioGroupInputAttributesOptions,
): Readonly<Record<string, string | number | boolean | undefined>> {
  return Object.freeze({
    type: 'radio',
    name: options.name,
    value: options.value,
    form: options.form,
    checked: options.checked,
    required: options.required ?? false,
    disabled: options.disabled ?? false,
    tabindex: -1,
    'aria-hidden': 'true',
  })
}

export function createRadioGroupController<ID extends StableID>(
  options: RadioGroupControllerOptions<ID>,
): Result<RadioGroupController<ID>> {
  return createController(options)
}

export function createRadioGroup<ID extends StableID>(
  options: RadioGroupOptions<ID>,
): FacadeConnection<RadioGroupConnection<ID>> {
  return unwrap(tryCreateRadioGroup(options))
}

export function tryCreateRadioGroup<ID extends StableID>(
  options: RadioGroupOptions<ID>,
): Result<FacadeConnection<RadioGroupConnection<ID>>> {
  return createFacadeConnection(options, tryCreateRadioGroupConnection)
}

export function toRadioGroupEvent<ID extends StableID = StableID>(
  input: KeyboardInput,
  direction: ReadingDirection = 'ltr',
): RadioGroupEvent<ID> | null {
  if (input.altKey || input.ctrlKey || input.metaKey) return null
  if (input.key === 'Home') return 'first'
  if (input.key === 'End') return 'last'
  if (input.key === ' ' || input.key === 'Enter') return 'check'
  if (input.key === 'ArrowDown') return 'next'
  if (input.key === 'ArrowUp') return 'previous'
  return horizontalArrow(input.key, direction)
}

function createController<ID extends StableID>(
  options: RadioGroupControllerOptions<ID>,
  complete?: (moved: boolean) => void,
): Result<RadioGroupController<ID>> {
  return createCoreRadioGroupController<ID, KeyboardInput, RadioGroupEffect<ID>>(options, {
    toEvent: (input) => toRadioGroupEvent<ID>(input, options.direction),
    toEffect: (command) => Object.freeze({ type: 'focus-radio', id: command.id }),
    unsupported: unsupportedKey,
    complete: (effects) => { complete?.(effects.length > 0) },
  })
}

function tryCreateRadioGroupConnection<ID extends StableID>(
  options: RadioGroupOptions<ID>,
): Result<RadioGroupConnection<ID>> {
  let choice: DOMRovingChoice<ID, RadioGroupEvent<ID>, RadioGroupControlledValues<ID>>
  const created = createController(options, (moved) => { choice.complete(moved) })
  if (!created.ok) return created
  const controller = created.value
  choice = new DOMRovingChoice({
    root: options.root,
    controller,
    rootAttributes: getRadioGroupRootAttributes(options),
    press: (id) => ({ type: 'check', id }),
    enter: (id) => ({ type: 'focus', id }),
    leave: (state) => strayed(state) ? 'leave' : null,
    onUpdate: options.onUpdate,
  })
  return { ok: true, value: {
    getSnapshot: () => choice.getSnapshot(),
    syncControlledValues: (values) => choice.syncControlledValues(values),
    setItemAttributes: (element, id) => {
      const { selection, cursor } = choice.getSnapshot().state
      choice.setItemAttributes(element, id, getRadioGroupItemAttributes({
        id, checked: selection.has(id), highlighted: cursor.current === id, disabled: !controller.available(id),
      }))
    },
    handleEvent: (event) => choice.handleEvent(event),
    disconnect: () => { choice.disconnect() },
  } }
}
