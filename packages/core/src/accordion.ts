import { unwrap } from './result.js'
import type { InteractionIntent } from './interaction.js'
import type { BoundaryPolicy, Result, StableID } from './shared.js'
import {
  choiceEligibility,
  createChoiceController,
  type ChoiceControlledValues,
  type ChoiceController,
  type ChoiceHost,
  type ChoiceValueOptions,
} from './choice-controller.js'
import { tryCreateSequence, type Sequence } from './structures/sequence.js'
import { fail } from './internal/kernel/foundation.js'
import { createMachineUpdate } from './internal/kernel/machine.js'
import { choiceState } from './internal/state/choice.state.js'
import {
  applyListboxEvent,
  type ListboxCommand,
  type ListboxState,
  type ListboxStateInput,
  type ListboxUpdate,
  tryCreateListboxState,
} from './internal/composites/listbox.composite.js'

/** Whether opening a section closes the open one. */
export type AccordionExpansion = 'single' | 'multiple'

export type AccordionEvent<ID extends StableID = StableID> =
  | 'next'
  | 'previous'
  | 'first'
  | 'last'
  | 'toggle'
  | { readonly type: 'focus'; readonly id: ID }
  | { readonly type: 'toggle'; readonly id: ID }
  /** Opens or closes a section without going to it, as code and a search in the page do. */
  | { readonly type: 'set-open'; readonly id: ID; readonly open: boolean }
export type AccordionCommand<ID extends StableID = StableID> =
  Extract<ListboxCommand<ID>, { readonly type: 'focus' }>
/** The headers of the sections and the open ones among them, which are the selection. */
export type { CursorState } from './internal/state/cursor.state.js'
export type { SelectionState } from './internal/state/selection.state.js'
export type AccordionState<ID extends StableID = StableID> = ListboxState<ID>
export type AccordionStateInput<ID extends StableID = StableID> = ListboxStateInput<ID>
export type AccordionUpdate<ID extends StableID = StableID> =
  Omit<ListboxUpdate<ID>, 'commands'>
  & { readonly commands: readonly AccordionCommand<ID>[] }
export interface AccordionPolicies<ID extends StableID = StableID> {
  readonly expansion?: AccordionExpansion
  /** Whether a person may close the last open section. An owner may always close all. Defaults to `true`. */
  readonly collapsible?: boolean
  readonly eligible?: (id: ID) => boolean
  readonly boundary?: BoundaryPolicy
  readonly maxScan?: number
}

export function createAccordionState<ID extends StableID>(
  domain: Sequence<ID>,
  input: AccordionStateInput<NoInfer<ID>> = {},
  expansion: AccordionExpansion = 'single',
): AccordionState<ID> {
  return unwrap(tryCreateAccordionState(domain, input, expansion))
}

export function tryCreateAccordionState<ID extends StableID>(
  domain: Sequence<ID>,
  input: AccordionStateInput<NoInfer<ID>> = {},
  expansion: AccordionExpansion = 'single',
): Result<AccordionState<ID>> {
  return validExpansion(expansion)
    ? tryCreateListboxState(domain, input, expansion)
    : fail('construction', 'invalid-accordion-policy', 'Accordion expansion must be single or multiple.', { expansion })
}

export function applyAccordionEvent<ID extends StableID>(
  domain: Sequence<ID>,
  state: AccordionState<NoInfer<ID>>,
  event: AccordionEvent<NoInfer<ID>>,
  policies: AccordionPolicies<NoInfer<ID>> = {},
): Result<AccordionUpdate<ID>> {
  const { expansion = 'single', collapsible = true, ...linear } = policies
  if (!validExpansion(expansion) || typeof collapsible !== 'boolean') {
    return fail('transition-rejection', 'invalid-accordion-policy',
      'Accordion expansion must be single or multiple, and collapsible must be boolean.', { expansion, collapsible })
  }
  if (!isAccordionEvent<ID>(event)) {
    return fail('transition-rejection', 'invalid-accordion-event',
      'Accordion event is not part of the accepted vocabulary.', { event })
  }
  const apply = (press: Exclude<AccordionEvent<ID>, { readonly type: 'set-open' }>): Result<AccordionUpdate<ID>> =>
    applyListboxEvent(domain, state, press, {
      ...linear,
      deselectable: collapsible,
      selectionMode: expansion,
      selectionFollowsFocus: false,
    }) as Result<AccordionUpdate<ID>>
  if (typeof event !== 'object' || event.type !== 'set-open') return apply(event)
  const toggled = apply({ type: 'toggle', id: event.id })
  if (!toggled.ok) return toggled
  const { selection } = toggled.value.state
  return createMachineUpdate(state.selection.has(event.id) === event.open || selection === state.selection
    ? state
    : choiceState(domain, state.cursor, selection))
}

/** Says whether an event only moves between the headers or may open and close sections. */
export function accordionIntent<ID extends StableID>(event: AccordionEvent<ID>): InteractionIntent {
  return event === 'toggle' || (typeof event === 'object' && event.type !== 'focus') ? 'mutate' : 'navigate'
}

export interface AccordionControllerOptions<ID extends StableID = StableID> extends ChoiceValueOptions<ID> {
  readonly items: readonly ID[]
  readonly expansion?: AccordionExpansion
  /** Whether a person may close the last open section. An owner may always close all. Defaults to `true`. */
  readonly collapsible?: boolean
  readonly disabledItems?: readonly ID[]
  readonly disabled?: boolean
  readonly readOnly?: boolean
  readonly policies?: Omit<AccordionPolicies<ID>, 'expansion' | 'collapsible'>
}

/** The open sections and the current header, as far as their owner holds them. */
export type AccordionControlledValues<ID extends StableID = StableID> = ChoiceControlledValues<ID>

/** An accordion without a screen. */
export type AccordionController<ID extends StableID, Input, Effect> =
  ChoiceController<ID, AccordionEvent<ID>, Input, Effect>

export function createAccordionController<ID extends StableID, Input, Effect>(
  options: AccordionControllerOptions<ID>,
  host: ChoiceHost<Input, AccordionEvent<ID>, AccordionCommand<ID>, Effect>,
): Result<AccordionController<ID, Input, Effect>> {
  const domain = tryCreateSequence(options.items)
  if (!domain.ok) return domain
  const eligible = choiceEligibility(domain.value, options)
  if (!eligible.ok) return eligible
  const { expansion = 'single', collapsible } = options
  const policies: AccordionPolicies<ID> = Object.freeze({
    ...options.policies,
    eligible: eligible.value,
    expansion,
    ...(collapsible === undefined ? {} : { collapsible }),
  })
  return createChoiceController({
    name: 'accordion',
    domain: domain.value,
    policies: { ...policies, selectionMode: expansion },
    create: (input) => tryCreateAccordionState(domain.value, input, expansion),
    apply: (state, event: AccordionEvent<ID>) => applyAccordionEvent(domain.value, state, event, policies),
    intent: accordionIntent,
  }, options, host)
}

function validExpansion(value: unknown): value is AccordionExpansion {
  return value === 'single' || value === 'multiple'
}

function isAccordionEvent<ID extends StableID>(value: unknown): value is AccordionEvent<ID> {
  if (typeof value !== 'object' || value === null || !('type' in value)) {
    return value === 'next' || value === 'previous' || value === 'first' || value === 'last' || value === 'toggle'
  }
  return value.type === 'focus' || value.type === 'toggle'
    || (value.type === 'set-open' && 'open' in value && typeof value.open === 'boolean')
}
