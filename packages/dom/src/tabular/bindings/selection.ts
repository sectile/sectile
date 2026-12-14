import type {
  TabularRowSelection,
  TabularRowID,
  TabularSelectionRules,
} from '@sectile/tabular'
import {
  getAllMatchingSelectionState,
  getGroupSelectionState,
  getVisibleRowsSelectionState,
  rowSelectionContains,
  type DataTableEvent,
} from '@sectile/tabular/data-table'
import type { TabularSnapshot } from '@sectile/tabular'
import type {
  TabularDOMBulkSelectionState,
  BulkSelectionBindingOptions,
} from '../tabular.contracts.js'
import {
  type BindingScope,
  bindEvent,
} from './scope.js'

export function rowSelected(selection: TabularRowSelection, rowID: TabularRowID): boolean {
  return rowSelectionContains(selection, rowID)
}

/**
 * The rows whose selected state can differ between two selections of the same kind: the rows each one names, which
 * is every row that can have changed, or null when the kind changed and any row can have.
 */
export function selectionDelta(previous: TabularRowSelection, next: TabularRowSelection): readonly [before: readonly TabularRowID[], after: readonly TabularRowID[]] | null {
  if (previous.kind !== next.kind) return null
  return [
    previous.kind === 'explicit-rows' ? previous.rowIDs : previous.excludedRowIDs,
    next.kind === 'explicit-rows' ? next.rowIDs : next.excludedRowIDs,
  ]
}

/**
 * The event one row activation sends: Shift extends the range from Tabular's anchor, which only a mode
 * that holds many rows accepts, and any other activation toggles the row.
 */
export function rowSelectionActivationEvent(rules: TabularSelectionRules, rowID: TabularRowID, shiftKey: boolean): DataTableEvent {
  return shiftKey && rules.mode === 'multiple'
    ? { type: 'extend-row-selection', rowID }
    : { type: 'toggle-row-selection', rowID }
}

/** Whether a row's selection control can act: the mode allows a selection and the host allows this row. */
export function rowSelectionDisabled(rules: TabularSelectionRules, rowID: TabularRowID, disabled: boolean | undefined): boolean {
  return disabled === true || rules.mode === 'none' || !rules.isRowSelectable(rowID)
}

/** A row control of a mode that holds one row is a radio; every other mode holds many rows and uses checkboxes. */
export function rowSelectionControlRole(rules: TabularSelectionRules): 'radio' | 'checkbox' {
  return rules.mode === 'single' ? 'radio' : 'checkbox'
}

let nextRowSelectionGroup = 0

/**
 * A name for the radios of one table. The browser groups radios of a document by name, so a name shared by two
 * tables would uncheck one table's radio when the other's is chosen and carry arrow keys across them.
 */
export function createRowSelectionGroup(): string {
  return `sectile-row-selection-${nextRowSelectionGroup++}`
}

export function setRowSelectionControlAttributes(
  element: HTMLElement,
  state: { readonly checked: boolean; readonly disabled: boolean; readonly role: 'radio' | 'checkbox'; readonly group: string },
): void {
  const { checked, disabled, role, group } = state
  if (element.tagName === 'INPUT') {
    const input = element as HTMLInputElement
    if (input.type !== role) input.type = role
    // The radios of a table are one group of their own; a checkbox keeps the name its host gave it.
    if (role === 'radio' && input.name !== group) input.name = group
    input.checked = checked
    input.indeterminate = false
    input.disabled = disabled
    return
  }
  if (element.tagName === 'BUTTON') (element as HTMLButtonElement).disabled = disabled
  else element.tabIndex = disabled ? -1 : 0
  element.setAttribute('role', role)
  element.setAttribute('aria-checked', String(checked))
  element.setAttribute('aria-disabled', String(disabled))
  element.setAttribute('data-state', checked ? 'checked' : 'unchecked')
}

function setBulkSelectionControlAttributes(
  element: HTMLElement,
  state: TabularDOMBulkSelectionState | 'unavailable',
  disabled: boolean,
  blocked: boolean,
  busy: boolean,
): void {
  // A request in flight refuses another gesture (`aria-disabled`) but only the control's own state disables it
  // natively: a disabled element drops the focus of the reader who pressed it, and one that was not disabled
  // before the request would drop the focus of a reader who tabbed into it once the request ends.
  if (element.tagName === 'INPUT') {
    const input = element as HTMLInputElement
    input.type = 'checkbox'
    input.checked = state === 'checked'
    input.indeterminate = state === 'indeterminate'
    input.disabled = disabled
  } else if (element.tagName === 'BUTTON') {
    (element as HTMLButtonElement).disabled = disabled
  } else {
    element.tabIndex = disabled ? -1 : 0
  }
  element.setAttribute('role', 'checkbox')
  if (state === 'unavailable') element.removeAttribute('aria-checked')
  else element.setAttribute('aria-checked', state === 'indeterminate' ? 'mixed' : String(state === 'checked'))
  element.setAttribute('aria-disabled', String(disabled || blocked))
  element.setAttribute('data-state', state)
  if (busy) element.setAttribute('aria-busy', 'true')
  else element.removeAttribute('aria-busy')
}

type BulkSelectionEvent = Extract<DataTableEvent, { type: 'set-visible-rows-selected' | 'clear-row-selection' | 'select-all-matching' | 'request-group-leaf-selection' }>

/** What a bulk control reads and does: the snapshot, the selection rules and the event dispatch of its connection. */
export interface BulkSelectionHost {
  readonly snapshot: () => TabularSnapshot
  readonly rules: () => TabularSelectionRules
  readonly dispatch: (event: BulkSelectionEvent) => boolean
}

export function prepareBulkSelectionBinding(
  scope: BindingScope, element: HTMLElement, options: BulkSelectionBindingOptions, host: BulkSelectionHost,
): { readonly update: () => void; readonly dispose: () => void } {
  element.setAttribute('data-part', 'bulk-selection-control')
  const { snapshot, dispatch } = host
  const target = options.target
  const read = 'groupSelection' in options ? options.groupSelection : undefined
  // Only a mode that holds many rows has a bulk gesture; the others leave the control inert.
  const disabled = (): boolean => options.disabled === true || host.rules().mode !== 'multiple'
  const update = (): void => {
    if (target.kind === 'all-matching') {
      setBulkSelectionControlAttributes(element, getAllMatchingSelectionState(snapshot()), disabled(), false, false)
    } else if (target.kind === 'visible-rows') {
      setBulkSelectionControlAttributes(element, getVisibleRowsSelectionState(snapshot(), host.rules().isRowSelectable), disabled(), false, false)
    } else if (read === undefined) {
      setBulkSelectionControlAttributes(element, 'unchecked', disabled(), false, false)
    } else {
      const group = getGroupSelectionState(snapshot(), target.groupID, read())
      setBulkSelectionControlAttributes(element, group.state, disabled() || group.disabled, group.blocked, group.pending)
    }
  }
  const activate = (): void => {
    if (disabled()) { update(); return }
    if (target.kind === 'all-matching') {
      if (!dispatch(getAllMatchingSelectionState(snapshot()) === 'checked' ? { type: 'clear-row-selection' } : { type: 'select-all-matching' })) update()
      return
    }
    if (target.kind === 'visible-rows') {
      if (!dispatch({ type: 'set-visible-rows-selected', selected: getVisibleRowsSelectionState(snapshot(), host.rules().isRowSelectable) !== 'checked' })) update()
      return
    }
    const aggregate = read?.()
    const group = aggregate == null ? null : getGroupSelectionState(snapshot(), target.groupID, aggregate)
    if (read !== undefined && (group === null || group.disabled || group.blocked)) { update(); return }
    if (!dispatch({ type: 'request-group-leaf-selection', groupID: target.groupID, ...(aggregate == null ? {} : { aggregate }) })) update()
  }
  const disposers = bindCheckboxActivation(scope, element, activate)
  return { update, dispose: () => { for (const dispose of disposers) dispose(); element.removeAttribute('aria-busy') } }
}

export function bindRowSelectionActivation(
  scope: BindingScope,
  element: HTMLElement,
  activate: (shiftKey: boolean) => void,
): readonly (() => void)[] {
  return Object.freeze([
    bindEvent(scope, element, 'click', (event) => activate(event.shiftKey)),
    bindEvent(scope, element, 'keydown', (event) => {
      if (event.key !== ' ' || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return
      const native = element.tagName === 'INPUT' || element.tagName === 'BUTTON'
      if (native && !event.shiftKey) return
      activate(event.shiftKey)
      event.preventDefault()
    }),
  ])
}

function bindCheckboxActivation(
  scope: BindingScope,
  element: HTMLElement,
  activate: () => void,
): readonly (() => void)[] {
  return Object.freeze([
    bindEvent(scope, element, 'click', activate),
    bindEvent(scope, element, 'keydown', (event) => {
      if (event.key !== ' ' || event.shiftKey || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return
      if (element.tagName === 'INPUT' || element.tagName === 'BUTTON') return
      activate()
      event.preventDefault()
    }),
  ])
}
