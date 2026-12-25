import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import type { Result, StableID } from '@sectile/core'
import type { RevisionSnapshot } from '@sectile/core/revision'
import {
  createAccordionController as createCoreAccordionController,
  type AccordionController as CoreAccordionController,
  type AccordionControllerOptions,
  type AccordionControlledValues,
  type AccordionEvent,
  type AccordionState,
} from '@sectile/core/accordion'
import { stableIDToken } from './identity.js'
import { applyChoiceAttributes, DOMRovingChoice } from './choice/roving-choice.js'
import { afterFoundReveal, applyHiddenValue } from './interaction/visibility.js'
import { unsupportedKey, type KeyboardInput } from './interaction/keyboard.js'

export type { AccordionControlledValues, AccordionControllerOptions } from '@sectile/core/accordion'

export type AccordionEffect<ID extends StableID = StableID> =
  { readonly type: 'focus-header'; readonly id: ID }

/** The accordion without elements, for a host that renders the sections itself. */
export type AccordionController<ID extends StableID = StableID> =
  CoreAccordionController<ID, KeyboardInput, AccordionEffect<ID>>

export interface AccordionOptions<ID extends StableID = StableID> extends AccordionControllerOptions<ID> {
  readonly root: HTMLElement
  readonly label?: string
  /**
   * Close panels with `hidden="until-found"` so find-in-page can reveal them.
   * A match requests opening its section; a refusal re-hides the panel after the
   * browser's uncancelable reveal and scroll.
   */
  readonly hiddenUntilFound?: boolean
  readonly onUpdate?: () => void
}

export type AccordionValueChangeHandler<ID extends StableID = StableID> = NonNullable<AccordionOptions<ID>['onValueChange']>
export type AccordionHighlightedValueChangeHandler<ID extends StableID = StableID> = NonNullable<AccordionOptions<ID>['onHighlightedValueChange']>
export type AccordionUpdateHandler = NonNullable<AccordionOptions['onUpdate']>

export interface AccordionRootAttributesOptions {
  readonly disabled?: boolean
  readonly readOnly?: boolean
  readonly label?: string
}

export interface AccordionTriggerAttributesOptions<ID extends StableID = StableID> {
  readonly id: ID
  readonly open: boolean
  readonly triggerID?: string
  readonly panelID?: string
  readonly disabled?: boolean
  readonly readOnly?: boolean
  readonly native?: boolean
}

export interface AccordionPanelAttributesOptions {
  readonly open: boolean
  readonly panelID?: string
  readonly triggerID?: string
  readonly hiddenUntilFound?: boolean
}

export interface AccordionConnection<ID extends StableID = StableID> {
  getSnapshot(): RevisionSnapshot<AccordionState<ID>>
  syncControlledValues(values: AccordionControlledValues<ID>): Result<RevisionSnapshot<AccordionState<ID>>>
  setTriggerAttributes(element: HTMLElement, attributes: { readonly id: ID; readonly triggerID?: string; readonly panelID?: string }): void
  setPanelAttributes(element: HTMLElement, id: ID, attributes?: { readonly panelID?: string; readonly triggerID?: string }): void
  handleEvent(event: AccordionEvent<ID>): boolean
  disconnect(): void
}

export function getAccordionRootAttributes(
  options: AccordionRootAttributesOptions = {},
): Readonly<Record<string, string | undefined>> {
  return Object.freeze({
    'data-scope': 'accordion',
    'data-part': 'root',
    'data-disabled': options.disabled === true ? '' : undefined,
    'data-readonly': options.readOnly === true ? '' : undefined,
    ...(options.label === undefined ? {} : { 'aria-label': options.label }),
  })
}

export function getAccordionTriggerAttributes<ID extends StableID>(
  options: AccordionTriggerAttributesOptions<ID>,
): Readonly<Record<string, string | number | boolean | undefined>> {
  const disabled = options.disabled === true
  return Object.freeze({
    id: options.triggerID,
    type: options.native === true ? 'button' : undefined,
    disabled: options.native === true && disabled ? true : undefined,
    tabindex: disabled ? -1 : 0,
    'aria-expanded': String(options.open),
    'aria-controls': options.panelID,
    'aria-disabled': disabled ? 'true' : undefined,
    'data-scope': 'accordion',
    'data-part': 'trigger',
    'data-accordion-id': stableIDToken(options.id),
    'data-state': options.open ? 'open' : 'closed',
    'data-disabled': disabled ? '' : undefined,
    'data-readonly': options.readOnly === true ? '' : undefined,
  })
}

export function getAccordionPanelAttributes(
  options: AccordionPanelAttributesOptions,
): Readonly<Record<string, string | boolean | undefined>> {
  return Object.freeze({
    id: options.panelID,
    role: 'region',
    hidden: options.open ? false : options.hiddenUntilFound === true ? 'until-found' : true,
    'aria-labelledby': options.triggerID,
    'data-scope': 'accordion',
    'data-part': 'content',
    'data-state': options.open ? 'open' : 'closed',
  })
}

export function createAccordionController<ID extends StableID>(
  options: AccordionControllerOptions<ID>,
): Result<AccordionController<ID>> {
  return createController(options)
}

export function createAccordion<ID extends StableID>(options: AccordionOptions<ID>): FacadeConnection<AccordionConnection<ID>> {
  return unwrap(tryCreateAccordion(options))
}

export function tryCreateAccordion<ID extends StableID>(options: AccordionOptions<ID>): Result<FacadeConnection<AccordionConnection<ID>>> {
  return createFacadeConnection(options, tryCreateAccordionConnection)
}

export function toAccordionEvent<ID extends StableID = StableID>(input: KeyboardInput): AccordionEvent<ID> | null {
  if (input.altKey || input.ctrlKey || input.metaKey) return null
  if (input.key === 'ArrowDown') return 'next'
  if (input.key === 'ArrowUp') return 'previous'
  if (input.key === 'Home') return 'first'
  if (input.key === 'End') return 'last'
  if (input.key === 'Enter' || input.key === ' ') return 'toggle'
  return null
}

function createController<ID extends StableID>(
  options: AccordionControllerOptions<ID>,
  complete?: (moved: boolean) => void,
): Result<AccordionController<ID>> {
  return createCoreAccordionController<ID, KeyboardInput, AccordionEffect<ID>>(options, {
    toEvent: (input) => toAccordionEvent<ID>(input),
    toEffect: (command) => Object.freeze({ type: 'focus-header', id: command.id }),
    unsupported: unsupportedKey,
    complete: (effects) => { complete?.(effects.length > 0) },
  })
}

function tryCreateAccordionConnection<ID extends StableID>(options: AccordionOptions<ID>): Result<AccordionConnection<ID>> {
  const { root, hiddenUntilFound = false } = options
  let choice: DOMRovingChoice<ID, AccordionEvent<ID>, AccordionControlledValues<ID>>
  const created = createController(options, (moved) => { choice.complete(moved) })
  if (!created.ok) return created
  const controller = created.value
  const isOpen = (id: ID): boolean => controller.getSnapshot().state.selection.has(id)
  choice = new DOMRovingChoice({
    root, controller, tabStops: 'each',
    rootAttributes: getAccordionRootAttributes(options),
    press: (id) => ({ type: 'toggle', id }),
    enter: (id) => ({ type: 'focus', id }),
    onUpdate: options.onUpdate,
  })
  /** Panels registered for find-in-page. A nested accordion has its own. */
  const panels = new WeakMap<EventTarget, ID>()
  /** Refused reveals awaiting the browser's removal of `hidden`, one per panel. */
  const reveals = new Map<HTMLElement, () => void>()
  let active = true
  const beforeMatch = (event: Event): void => {
    const panel = event.target as HTMLElement, id = panels.get(panel)
    if (id === undefined) return
    reveals.get(panel)?.(); reveals.delete(panel)
    // The browser scrolls to the match and reveals it whatever the owner decides, so the focus stays where it is.
    controller.handleEvent({ type: 'set-open', id, open: true })
    if (isOpen(id)) return
    reveals.set(panel, afterFoundReveal(panel, () => {
      reveals.delete(panel)
      if (active && !isOpen(id)) applyHiddenValue(panel, 'until-found')
    }))
  }
  if (hiddenUntilFound) root.addEventListener('beforematch', beforeMatch)
  return { ok: true, value: {
    getSnapshot: () => choice.getSnapshot(),
    syncControlledValues: (values) => choice.syncControlledValues(values),
    // An element keeps its own ID unless the application names another one.
    setTriggerAttributes: (element, attributes) => {
      const { id: triggerID, ...projected } = getAccordionTriggerAttributes({
        ...attributes,
        open: isOpen(attributes.id),
        disabled: !controller.available(attributes.id),
        readOnly: options.readOnly === true,
        native: element.tagName === 'BUTTON',
      })
      choice.setItemAttributes(element, attributes.id, triggerID === undefined ? projected : { ...projected, id: triggerID })
    },
    setPanelAttributes: (element, id, attributes) => {
      if (hiddenUntilFound) panels.set(element, id)
      const { id: panelID, hidden, ...projected } = getAccordionPanelAttributes({ ...attributes, open: isOpen(id), hiddenUntilFound })
      applyChoiceAttributes(element, panelID === undefined ? projected : { ...projected, id: panelID })
      applyHiddenValue(element, hidden === 'until-found' ? hidden : hidden === true)
    },
    // Code that opens a section stays where it is; a move or a press brings the focus along.
    handleEvent: (event) => typeof event === 'object' && event.type === 'set-open'
      ? controller.handleEvent(event).ok
      : choice.handleEvent(event),
    disconnect: () => {
      active = false
      root.removeEventListener('beforematch', beforeMatch)
      for (const cancel of reveals.values()) cancel()
      reveals.clear()
      choice.disconnect()
    },
  } }
}
