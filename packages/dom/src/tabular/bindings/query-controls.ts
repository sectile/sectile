import type { TabularColumnID, TabularQueryValue, TabularSnapshot } from '@sectile/tabular'
import type { DataTableEvent } from '@sectile/tabular/data-table'
import type { TabularDOMFilterControlOptions } from '../tabular.contracts.js'
import { columnLacksCapability, groupTriggerAttributes, sortTriggerAttributes } from '../projection.js'
import { type BindingScope, bindEvent } from './scope.js'

export type TabularDOMQueryEvent = Extract<
  DataTableEvent,
  { readonly type: 'toggle-column-sort' | 'toggle-column-group' | 'set-filter' | 'remove-filter' }
>

/** What a query binding needs from its connection: the current snapshot and event admission. */
export interface TabularDOMQueryHost {
  getSnapshot(): TabularSnapshot
  handleEvent(event: TabularDOMQueryEvent): boolean
}

const DEFAULT_TEXT_DEBOUNCE = 250

/** A string value is its own text; a global search value shows its `text`. */
function defaultFormat(value: TabularQueryValue): string {
  if (typeof value === 'string') return value
  const text = (value as { readonly text?: unknown } | null)?.text
  return typeof text === 'string' ? text : ''
}

function setOptional(element: HTMLElement, name: string, value: string | undefined): void {
  if (value === undefined) element.removeAttribute(name)
  else element.setAttribute(name, value)
}

/**
 * Sort gestures: a plain click, Enter or Space replaces the sort with this column; a Shift, Ctrl or
 * Meta modifier appends it. Keyboard gestures are read from keydown, which then cancels the default
 * so no synthetic click follows; browsers do not copy modifiers into a keyboard-activated click.
 * Tabular owns the cycle and the limit; this binding only translates input and projects state.
 */
export function prepareSortTriggerBinding(
  scope: BindingScope,
  element: HTMLElement,
  columnID: TabularColumnID,
  host: TabularDOMQueryHost,
): { readonly update: () => void; readonly dispose: () => void } {
  element.setAttribute('data-part', 'sort-trigger')
  element.setAttribute('data-column-id', columnID)
  element.removeAttribute('aria-pressed')
  const update = (): void => {
    for (const [name, value] of Object.entries(sortTriggerAttributes(host.getSnapshot(), columnID))) setOptional(element, name, value)
  }
  const toggle = (append: boolean): void => {
    // Before any view the model's columns decide, and Tabular enforces them when it reduces the event.
    if (columnLacksCapability(host.getSnapshot(), columnID, 'sort')) return
    host.handleEvent({ type: 'toggle-column-sort', columnID, mode: append ? 'append' : 'replace' })
  }
  let spaceHandled = false
  const disposers = [
    bindEvent(scope, element, 'keydown', (event) => {
      if ((event.key !== 'Enter' && event.key !== ' ') || event.altKey || event.isComposing) return
      event.preventDefault()
      if (event.key === ' ') spaceHandled = true
      if (!event.repeat) toggle(event.shiftKey || event.ctrlKey || event.metaKey)
    }),
    // Space activates a button on keyup in some engines, even after a prevented keydown.
    bindEvent(scope, element, 'keyup', (event) => {
      if (event.key !== ' ' || !spaceHandled) return
      spaceHandled = false
      event.preventDefault()
    }),
    bindEvent(scope, element, 'blur', () => { spaceHandled = false }),
    bindEvent(scope, element, 'click', (event) => toggle(event.shiftKey || event.ctrlKey || event.metaKey)),
  ]
  update()
  return { update, dispose: () => { for (const dispose of disposers) dispose() } }
}

/**
 * The group-by gesture: a click, Enter or Space toggles whether the column groups the rows. The
 * binding only translates input and reflects `aria-pressed`; Tabular builds the descriptor from the
 * column's `groupPolicy` and enforces the `group` capability when it reduces the event.
 */
export function prepareGroupTriggerBinding(
  scope: BindingScope,
  element: HTMLElement,
  columnID: TabularColumnID,
  host: TabularDOMQueryHost,
): { readonly update: () => void; readonly dispose: () => void } {
  element.setAttribute('data-part', 'group-trigger')
  element.setAttribute('data-column-id', columnID)
  const update = (): void => {
    for (const [name, value] of Object.entries(groupTriggerAttributes(host.getSnapshot(), columnID))) setOptional(element, name, value)
  }
  const toggle = (): void => {
    if (columnLacksCapability(host.getSnapshot(), columnID, 'group')) return
    host.handleEvent({ type: 'toggle-column-group', columnID })
  }
  let spaceHandled = false
  const disposers = [
    bindEvent(scope, element, 'keydown', (event) => {
      if ((event.key !== 'Enter' && event.key !== ' ') || event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return
      event.preventDefault()
      if (event.key === ' ') spaceHandled = true
      if (!event.repeat) toggle()
    }),
    bindEvent(scope, element, 'keyup', (event) => {
      if (event.key !== ' ' || !spaceHandled) return
      spaceHandled = false
      event.preventDefault()
    }),
    bindEvent(scope, element, 'blur', () => { spaceHandled = false }),
    bindEvent(scope, element, 'click', toggle),
  ]
  update()
  return { update, dispose: () => { for (const dispose of disposers) dispose() } }
}

/**
 * Binds one text, number or choice control to one filter descriptor. Input events are debounced,
 * and Enter, change and blur flush a pending edit. The snapshot value is written back only while
 * the control neither has focus nor a pending edit, so reflection never rewrites text the person
 * is composing; composition state is deliberately not consulted, because input methods differ in
 * which composition events they dispatch.
 */
export function prepareFilterControlBinding(
  scope: BindingScope,
  element: HTMLInputElement | HTMLSelectElement,
  options: TabularDOMFilterControlOptions,
  host: TabularDOMQueryHost,
): { readonly update: () => void; readonly dispose: () => void } {
  const { id, predicate, columnID } = options
  const parse = options.parse ?? ((text: string): TabularQueryValue | null => text.length === 0 ? null : text)
  const format = options.format ?? defaultFormat
  const delay = options.debounce ?? (element.tagName === 'SELECT' ? 0 : DEFAULT_TEXT_DEBOUNCE)
  let timer: ReturnType<typeof setTimeout> | null = null
  let dirty = false
  let projectedDisabled = false
  element.setAttribute('data-part', 'filter-control')
  if (columnID !== undefined) element.setAttribute('data-column-id', columnID)
  const cancel = (): void => {
    if (timer !== null) clearTimeout(timer)
    timer = null
  }
  const heldText = (): string => {
    const current = host.getSnapshot().state.query.filters.find((filter) => filter.id === id)
    return current === undefined ? '' : format(current.value)
  }
  /** The text that was last sent, or taken from the filter. */
  let settled = heldText()
  const flush = (): void => {
    cancel()
    dirty = false
    settled = element.value
    const value = parse(element.value)
    if (value === null) {
      if (host.getSnapshot().state.query.filters.some((filter) => filter.id === id)) host.handleEvent({ type: 'remove-filter', id })
      return
    }
    host.handleEvent({
      type: 'set-filter',
      filter: { id, scope: options.scope, ...(columnID === undefined ? {} : { columnID }), predicate, value, enabled: true },
    })
  }
  const update = (): void => {
    const snapshot = host.getSnapshot()
    // Global search is exempt from capabilities; a column filter needs its column's `filter` capability.
    const capable = columnID === undefined || !columnLacksCapability(snapshot, columnID, 'filter')
    if (!capable && !element.disabled) { element.disabled = true; projectedDisabled = true }
    else if (capable && projectedDisabled) { element.disabled = false; projectedDisabled = false }
    if (dirty || element.matches(':focus')) return
    settled = heldText()
    if (element.value !== settled) element.value = settled
  }
  const disposers = [
    bindEvent(scope, element, 'input', () => {
      dirty = true
      cancel()
      if (delay === 0) flush()
      else timer = setTimeout(flush, delay)
    }),
    // A change that `input` told of was sent, and sending it again would undo what the filter became since.
    bindEvent(scope, element, 'change', () => { if (dirty || element.value !== settled) flush() }),
    // A programmatic query change that arrived while the control had focus is reflected on blur.
    bindEvent(scope, element, 'blur', () => { if (dirty) flush(); else update() }),
    bindEvent(scope, element, 'keydown', (event) => { if (dirty && event.key === 'Enter' && !event.isComposing) flush() }),
  ]
  update()
  return { update, dispose: () => { cancel(); for (const dispose of disposers) dispose() } }
}
