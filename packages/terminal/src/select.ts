import {
  controlledShapeError, ControllerView, createFacadeConnection, createSemanticController, type FacadeConnection,
} from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import type { Result, StableID } from '@sectile/core'
import { tryCreateSequence } from '@sectile/core/sequence'
import type { RevisionSnapshot } from '@sectile/core/revision'
import {
  applySelectEvent, reconcileSelectState, selectIntent, synchronizeSelectState, tryCreateSelectState,
  type SelectCommand, type SelectEvent, type SelectPolicies, type SelectState,
} from '@sectile/core/select'
import { tryCreateTypeahead, type TypeaheadOptions } from '@sectile/core/typeahead'
import { createDisabledItems } from './choice/disabled-items.js'
import { printableText } from './choice/terminal-choice.js'
import type { TerminalKeyboardInput } from './keyboard.js'

export type { TypeaheadOptions } from '@sectile/core/typeahead'

export interface SelectOptions<ID extends StableID = StableID> {
  readonly items: readonly ID[]
  readonly disabledItems?: readonly ID[]
  readonly policies?: SelectPolicies<ID>
  readonly disabled?: boolean
  readonly readOnly?: boolean
  readonly value?: ID | null
  readonly defaultValue?: ID | null
  readonly highlightedValue?: ID | null
  readonly defaultHighlightedValue?: ID | null
  readonly open?: boolean
  readonly defaultOpen?: boolean
  /** Finds an option by the text that a person types, also while the popup is closed. */
  readonly typeahead?: TypeaheadOptions<ID>
  readonly onValueChange?: (value: ID | null) => void
  readonly onHighlightedValueChange?: (value: ID | null) => void
  readonly onOpenChange?: (open: boolean) => void
  readonly onUpdate?: () => void
}

export type SelectValueChangeHandler<ID extends StableID = StableID> = NonNullable<SelectOptions<ID>['onValueChange']>
export type SelectHighlightedValueChangeHandler<ID extends StableID = StableID> = NonNullable<SelectOptions<ID>['onHighlightedValueChange']>
export type SelectOpenChangeHandler<ID extends StableID = StableID> = NonNullable<SelectOptions<ID>['onOpenChange']>
export type SelectUpdateHandler<ID extends StableID = StableID> = NonNullable<SelectOptions<ID>['onUpdate']>
export type SelectEffect<ID extends StableID = StableID> = { readonly type: 'move-highlight'; readonly id: ID } | { readonly type: 'close-popup' }

/** What the owner holds now. Each value is given exactly when the select was created with it. */
export interface SelectControlledValues<ID extends StableID = StableID> {
  readonly value?: ID | null
  readonly highlightedValue?: ID | null
  readonly open?: boolean
}

export interface SelectConnection<ID extends StableID = StableID> {
  getSnapshot(): RevisionSnapshot<SelectState<ID>>
  syncControlledValues(values: SelectControlledValues<ID>): Result<RevisionSnapshot<SelectState<ID>>>
  handleEvent(event: SelectEvent<ID>): boolean
  handleKeyboardInput(input: TerminalKeyboardInput): boolean
}

export function createSelect<ID extends StableID>(options: SelectOptions<ID>): FacadeConnection<SelectConnection<ID>> {
  return unwrap(tryCreateSelect(options))
}

export function tryCreateSelect<ID extends StableID>(options: SelectOptions<ID>): Result<FacadeConnection<SelectConnection<ID>>> {
  return createFacadeConnection(options, (options) => tryCreateSelectConnection(options))
}

function tryCreateSelectConnection<ID extends StableID>(options: SelectOptions<ID>): Result<SelectConnection<ID>> {
  const domain = tryCreateSequence(options.items)
  if (!domain.ok) return domain
  const disabled = createDisabledItems(domain.value, options.disabledItems)
  if (!disabled.ok) return disabled
  const typeahead = options.typeahead === undefined ? undefined : tryCreateTypeahead(options.typeahead)
  if (typeahead?.ok === false) return typeahead
  const supplied = options.policies?.eligible
  const policies: SelectPolicies<ID> = { ...options.policies, eligible: (id) => !disabled.value.has(id) && (supplied?.(id) ?? true) }
  const controlled = { value: options.value !== undefined, highlightedValue: options.highlightedValue !== undefined, open: options.open !== undefined }
  const held = { value: controlled.value, current: controlled.highlightedValue, open: controlled.open }
  const runtime = createSemanticController<SelectState<ID>, SelectEvent<ID>, SelectCommand<ID>, SelectEffect<ID>>({
    interaction: options,
    interactionIntent: selectIntent,
    initial: tryCreateSelectState(domain.value, {
      value: options.value === undefined ? options.defaultValue ?? null : options.value,
      ...(options.highlightedValue !== undefined ? { current: options.highlightedValue }
        : options.defaultHighlightedValue !== undefined ? { current: options.defaultHighlightedValue } : {}),
      open: options.open ?? options.defaultOpen ?? false,
    }, policies),
    reducer: (state, event) => applySelectEvent(domain.value, state, event, policies),
    reconcile: (previous, proposed) => ({ ok: true, value: reconcileSelectState(domain.value, previous, proposed, held) }),
    notify: [
      (previous, proposed) => { const value = selectedValue(proposed); if (selectedValue(previous) !== value) options.onValueChange?.(value) },
      (previous, proposed) => { if (previous.choice.cursor.current !== proposed.choice.cursor.current) options.onHighlightedValueChange?.(proposed.choice.cursor.current) },
      (previous, proposed) => { if (previous.open !== proposed.open) options.onOpenChange?.(proposed.open) },
    ],
    toEffect: (command) => command.type === 'focus' ? { type: 'move-highlight', id: command.id } : { type: 'close-popup' },
  })
  if (!runtime.ok) return runtime
  const controller = runtime.value
  const view = new ControllerView(controller, undefined, options.onUpdate)
  return { ok: true, value: Object.freeze({
    getSnapshot: () => controller.getSnapshot(),
    syncControlledValues: (values: SelectControlledValues<ID>) => {
      const error = controlledShapeError('select', controlled, values)
      if (error !== null) return { ok: false, error } as const
      return view.run(() => controller.replace(synchronizeSelectState(domain.value, controller.getSnapshot().state, {
        ...(values.value === undefined ? {} : { value: values.value }),
        ...(values.highlightedValue === undefined ? {} : { current: values.highlightedValue }),
        ...(values.open === undefined ? {} : { open: values.open }),
      }, policies)))
    },
    handleEvent: (event: SelectEvent<ID>) => view.run(() => controller.handle(event).ok),
    handleKeyboardInput: (input: TerminalKeyboardInput) => view.run(() => {
      controller.settle()
      const { open, choice } = controller.getSnapshot().state
      const named = toSelectEvent(input, open), text = typeahead === undefined ? null : printableText(input)
      const found = text === null ? null : typeahead?.value.type({ text, acts: named !== null }, {
        items: domain.value, current: choice.cursor.current, eligible: policies.eligible,
      }) ?? null
      if (found !== null) return found.ok && controller.handle({ type: 'focus', id: found.value }).ok
      if (named === null) return false
      typeahead?.value.end()
      return controller.handle(named).ok
    }),
  }) }
}

function selectedValue<ID extends StableID>(state: SelectState<ID>): ID | null { return state.choice.selection.selected[0] ?? null }

/** An Escape with no open popup is left to what is around the select. */
function toSelectEvent(input: TerminalKeyboardInput, open: boolean): Extract<SelectEvent, string> | null {
  if (input.key === 'down') return 'next'
  if (input.key === 'up') return 'previous'
  if (input.key === 'home') return 'first'
  if (input.key === 'end') return 'last'
  if (input.key === 'enter' || input.key === 'space') return 'activate'
  return input.key === 'escape' && open ? 'close' : null
}
