import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import type { Result, StableID } from '@sectile/core'
import type { RevisionSnapshot } from '@sectile/core/revision'
import {
  createToggleGroupController as createCoreToggleGroupController,
  type ToggleGroupController as CoreToggleGroupController,
  type ToggleGroupControllerOptions as CoreToggleGroupControllerOptions,
  type ToggleGroupControlledValues,
  type ToggleGroupEvent,
  type ToggleGroupState,
} from '@sectile/core/toggle-group'
import { stableIDToken } from './identity.js'
import { DOMRovingChoice } from './choice/roving-choice.js'
import { horizontalArrow, unsupportedKey, type KeyboardInput, type ReadingDirection } from './interaction/keyboard.js'

export type { ToggleGroupControlledValues } from '@sectile/core/toggle-group'

export type ToggleGroupEffect<ID extends StableID = StableID> =
  { readonly type: 'focus-toggle'; readonly id: ID }

export interface ToggleGroupControllerOptions<ID extends StableID = StableID> extends CoreToggleGroupControllerOptions<ID> {
  readonly orientation?: 'horizontal' | 'vertical'
  readonly direction?: ReadingDirection
}

/** The toggle group without elements, for a host that renders the items itself. */
export type ToggleGroupController<ID extends StableID = StableID> =
  CoreToggleGroupController<ID, KeyboardInput, ToggleGroupEffect<ID>>

export interface ToggleGroupOptions<ID extends StableID = StableID> extends ToggleGroupControllerOptions<ID> {
  readonly root: HTMLElement
  readonly label?: string
  readonly onUpdate?: () => void
}

export interface ToggleGroupConnection<ID extends StableID = StableID> {
  getSnapshot(): RevisionSnapshot<ToggleGroupState<ID>>
  syncControlledValues(values: ToggleGroupControlledValues<ID>): Result<RevisionSnapshot<ToggleGroupState<ID>>>
  setItemAttributes(element: HTMLElement, attributes: { readonly id: ID }): void
  handleEvent(event: ToggleGroupEvent<ID>): boolean
  disconnect(): void
}

export interface ToggleGroupRootAttributesOptions {
  readonly orientation?: 'horizontal' | 'vertical'
  readonly direction?: ReadingDirection
  readonly label?: string
  readonly disabled?: boolean
  readonly readOnly?: boolean
}

export interface ToggleGroupItemAttributesOptions<ID extends StableID = StableID> {
  readonly id: ID
  readonly pressed: boolean
  readonly highlighted: boolean
  /** Whether Tab stops at the item. Defaults to `highlighted`; without a highlight another item has to take it. */
  readonly tabStop?: boolean
  readonly disabled?: boolean
}

export function getToggleGroupRootAttributes(options: ToggleGroupRootAttributesOptions = {}): Readonly<Record<string, string | undefined>> {
  return Object.freeze({
    role: 'group',
    'aria-orientation': undefined,
    'data-orientation': options.orientation ?? 'horizontal',
    dir: options.direction,
    ...(options.label === undefined ? {} : { 'aria-label': options.label }),
    'aria-disabled': options.disabled === true ? 'true' : undefined,
    'aria-readonly': undefined,
    'data-scope': 'toggle-group',
    'data-part': 'root',
    'data-disabled': options.disabled === true ? '' : undefined,
    'data-readonly': options.readOnly === true ? '' : undefined,
  })
}

export function getToggleGroupItemAttributes<ID extends StableID>(options: ToggleGroupItemAttributesOptions<ID>): Readonly<Record<string, string | number | boolean | undefined>> {
  return Object.freeze({
    role: 'button', type: 'button',
    tabindex: options.disabled !== true && (options.tabStop ?? options.highlighted) ? 0 : -1,
    'aria-pressed': String(options.pressed),
    'aria-disabled': options.disabled === true ? 'true' : undefined,
    disabled: options.disabled === true ? true : undefined,
    'data-toggle-group-id': stableIDToken(options.id),
    'data-scope': 'toggle-group', 'data-part': 'item',
    'data-state': options.pressed ? 'on' : 'off',
    'data-highlighted': options.highlighted ? '' : undefined,
    'data-disabled': options.disabled === true ? '' : undefined,
  })
}

export function createToggleGroupController<ID extends StableID>(
  options: ToggleGroupControllerOptions<ID>,
): Result<ToggleGroupController<ID>> {
  return createController(options)
}

export function createToggleGroup<ID extends StableID>(options: ToggleGroupOptions<ID>): FacadeConnection<ToggleGroupConnection<ID>> {
  return unwrap(tryCreateToggleGroup(options))
}

export function tryCreateToggleGroup<ID extends StableID>(options: ToggleGroupOptions<ID>): Result<FacadeConnection<ToggleGroupConnection<ID>>> {
  return createFacadeConnection(options, tryCreateToggleGroupConnection)
}

export function toToggleGroupEvent<ID extends StableID = StableID>(
  input: KeyboardInput,
  orientation: 'horizontal' | 'vertical' = 'horizontal',
  direction: ReadingDirection = 'ltr',
): ToggleGroupEvent<ID> | null {
  if (input.altKey || input.ctrlKey || input.metaKey) return null
  if (input.key === 'Home') return 'first'
  if (input.key === 'End') return 'last'
  if (input.key === ' ' || input.key === 'Enter') return 'press'
  if (orientation === 'horizontal') return horizontalArrow(input.key, direction)
  if (input.key === 'ArrowDown') return 'next'
  if (input.key === 'ArrowUp') return 'previous'
  return null
}

function createController<ID extends StableID>(
  options: ToggleGroupControllerOptions<ID>,
  complete?: (moved: boolean) => void,
): Result<ToggleGroupController<ID>> {
  return createCoreToggleGroupController<ID, KeyboardInput, ToggleGroupEffect<ID>>(options, {
    toEvent: (input) => toToggleGroupEvent<ID>(input, options.orientation, options.direction),
    toEffect: (command) => Object.freeze({ type: 'focus-toggle', id: command.id }),
    unsupported: unsupportedKey,
    complete: (effects) => { complete?.(effects.length > 0) },
  })
}

function tryCreateToggleGroupConnection<ID extends StableID>(options: ToggleGroupOptions<ID>): Result<ToggleGroupConnection<ID>> {
  let choice: DOMRovingChoice<ID, ToggleGroupEvent<ID>, ToggleGroupControlledValues<ID>>
  const created = createController(options, (moved) => { choice.complete(moved) })
  if (!created.ok) return created
  const controller = created.value
  choice = new DOMRovingChoice({
    root: options.root,
    controller,
    rootAttributes: getToggleGroupRootAttributes(options),
    press: (id) => ({ type: 'press', id }),
    enter: (id) => ({ type: 'focus', id }),
    onUpdate: options.onUpdate,
  })
  return { ok: true, value: {
    getSnapshot: () => choice.getSnapshot(),
    syncControlledValues: (values) => choice.syncControlledValues(values),
    setItemAttributes: (element, { id }) => {
      const { selection, cursor } = choice.getSnapshot().state
      const { type, ...attributes } = getToggleGroupItemAttributes({
        id, pressed: selection.has(id), highlighted: cursor.current === id, disabled: !controller.available(id),
      })
      choice.setItemAttributes(element, id, element.tagName === 'BUTTON' ? { ...attributes, type } : attributes)
    },
    handleEvent: (event) => choice.handleEvent(event),
    disconnect: () => { choice.disconnect() },
  } }
}
