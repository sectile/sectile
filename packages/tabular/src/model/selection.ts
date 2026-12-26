import {
  createSelectionExpression,
  subtractSelectionExpressions,
  toggleSelectionID,
  tryCreateSelectionExpression,
  unionSelectionExpressions,
  type SelectionExpression,
} from '@sectile/core/selection-expression'
import { fail, ok, validateID } from '../foundation.js'
import type {
  TabularBulkSelectionState,
  TabularGroupID,
  TabularLimits,
  TabularResult,
  TabularRow,
  TabularRowID,
  TabularRowSelection,
  TabularSelectionMode,
  TabularSelectionRules,
  TabularSelectionTarget,
  TabularSnapshot,
  TabularView,
} from '../tabular.contracts.js'

const rowSelectionExpressions = new WeakMap<object, SelectionExpression<TabularRowID>>()
type CanonicalRowSelection = TabularRowSelection

const SELECT_ANY = (): boolean => true
const SELECTION_MODES: ReadonlySet<unknown> = new Set(['none', 'single', 'multiple'])
/** What a table that states no selection rules allows: any number of rows, none excluded. */
export const DEFAULT_SELECTION_RULES: TabularSelectionRules = Object.freeze({ mode: 'multiple', isRowSelectable: SELECT_ANY })

export function createSelectionRules(
  mode: TabularSelectionMode | undefined,
  isRowSelectable: ((rowID: TabularRowID) => boolean) | undefined,
): TabularResult<TabularSelectionRules> {
  if (mode !== undefined && !SELECTION_MODES.has(mode)) {
    return fail('construction', 'invalid-selection-mode', 'selectionMode must be none, single or multiple.', { mode })
  }
  if (isRowSelectable !== undefined && typeof isRowSelectable !== 'function') {
    return fail('construction', 'invalid-selection-mode', 'isRowSelectable must be a function.')
  }
  if ((mode ?? 'multiple') === 'multiple' && isRowSelectable === undefined) return ok(DEFAULT_SELECTION_RULES)
  return ok(Object.freeze({ mode: mode ?? 'multiple', isRowSelectable: isRowSelectable ?? SELECT_ANY }))
}

/** Rejects a gesture the mode does not allow: `none` allows no selection and `single` no bulk gesture. */
export function rejectSelectionMode(rules: TabularSelectionRules, bulk: boolean): TabularResult<true> {
  return rules.mode === 'multiple' || (!bulk && rules.mode === 'single')
    ? ok(true)
    : fail('transition-rejection', 'selection-mode-rejected', `Selection mode ${rules.mode} does not allow this selection event.`, { mode: rules.mode })
}

/** Rejects a whole selection the mode cannot hold; rows' selectability is not part of it, since a host may assert any selection. */
export function checkSelectionMode(rules: TabularSelectionRules, selection: TabularRowSelection): TabularResult<true> {
  if (rules.mode === 'multiple') return ok(true)
  const held = rules.mode === 'single' ? 1 : 0
  return selection.kind === 'explicit-rows' && selection.rowIDs.length <= held
    ? ok(true)
    : fail('transition-rejection', 'selection-mode-rejected', `Selection mode ${rules.mode} holds at most ${held} selected rows.`, { mode: rules.mode })
}

export function createExplicitRowSelection(
  rowIDs: readonly TabularRowID[],
  limits: TabularLimits,
): TabularResult<TabularRowSelection> {
  const expression = createExpression('explicit', rowIDs, limits)
  return expression.ok ? ok(wrapExpression(expression.value)) : expression
}

export function canonicalizeRowSelection(
  selection: TabularRowSelection,
  limits: TabularLimits,
): TabularResult<TabularRowSelection> {
  if (selection === null || typeof selection !== 'object' || (selection.kind !== 'explicit-rows' && selection.kind !== 'all-matching')) {
    return fail('construction', 'invalid-controlled-shape', 'Row selection must be explicit-rows or all-matching.')
  }
  if (selection.kind === 'all-matching'
    && (!validGeneration(selection.sourceGeneration) || !validGeneration(selection.matchRevision))) {
    return fail('construction', 'invalid-controlled-shape', 'Selection bindings must be non-negative safe integers.')
  }
  const current = rowSelectionExpressions.get(selection)
  if (current !== undefined
    && current.maxExceptions === limits.maxSelectionIDs
    && current.maxIDCodeUnits === limits.maxIDCodeUnits) return ok(selection)
  const exceptions = selection.kind === 'explicit-rows' ? selection.rowIDs : selection.excludedRowIDs
  const expression = createExpression(selection.kind === 'explicit-rows' ? 'explicit' : 'complement', exceptions, limits)
  return expression.ok ? ok(wrapExpression(expression.value, selection)) : expression
}

export function rowSelectionContains(selection: TabularRowSelection, rowID: TabularRowID): boolean {
  return expressionOf(selection).contains(rowID)
}

export function rowSelectionScopeError(
  selection: TabularRowSelection,
  sourceGeneration: number,
  matchRevision: number,
): 'stale-source-generation' | 'stale-query-revision' | null {
  if (selection.kind !== 'all-matching') return null
  if (selection.sourceGeneration !== sourceGeneration) return 'stale-source-generation'
  return selection.matchRevision === matchRevision ? null : 'stale-query-revision'
}

export function sameRowSelection(left: TabularRowSelection, right: TabularRowSelection): boolean {
  if (left === right) return true
  if (left.kind !== right.kind) return false
  if (left.kind === 'all-matching' && right.kind === 'all-matching') {
    if (rowSelectionScopeError(left, right.sourceGeneration, right.matchRevision) !== null) return false
  }
  const a = left.kind === 'all-matching' ? left.excludedRowIDs : left.rowIDs
  const b = right.kind === 'all-matching' ? right.excludedRowIDs : right.rowIDs
  return a.length === b.length && a.every((id, index) => id === b[index])
}

/**
 * All-matching control state for a normalized snapshot, including retained stale views. The rows are counted when the
 * view holds every matching one. Otherwise only an all-matching selection without exclusions is known to be complete,
 * and one with exclusions is mixed: an excluded row may have left the list, so their number tells nothing.
 */
export function getAllMatchingSelectionState(snapshot: TabularSnapshot): TabularBulkSelectionState {
  const { acceptedViewState, rowSelection: selection, sourceGeneration, queryRevision, matchRevision } = snapshot.state
  const view = acceptedViewState.kind !== 'none'
    && acceptedViewState.view.sourceGeneration === sourceGeneration
    && acceptedViewState.view.queryRevision === queryRevision ? acceptedViewState.view : null
  const count = view?.matchingLeafCount
  const total = count?.kind === 'known' ? count.value : null
  if (total === 0) return 'unchecked'
  const complement = selection.kind === 'all-matching'
  if (complement) {
    if (rowSelectionScopeError(selection, sourceGeneration, matchRevision) !== null) return 'unchecked'
    if (selection.excludedRowIDs.length === 0) return 'checked'
  }
  if (view === null) return complement ? 'indeterminate' : 'unchecked'
  const expression = expressionOf(selection)
  let leaves = 0, selected = 0
  for (const row of view.rows) if (row.kind === 'leaf') {
    leaves += 1
    if (expression.contains(row.id)) selected += 1
  }
  const whole = leaves === total
  if (selected === 0 && (whole || !complement)) return 'unchecked'
  return whole && selected === total ? 'checked' : 'indeterminate'
}

export function toggleExplicitRowSelection(
  selection: TabularRowSelection,
  rowID: TabularRowID,
  limits: TabularLimits,
): TabularResult<TabularRowSelection> {
  const error = validateID(rowID, 'rowID', limits)
  if (error !== null) return { ok: false, error }
  const canonical = canonicalizeIfNeeded(selection, limits)
  if (!canonical.ok) return canonical
  try {
    return ok(wrapExpression(toggleSelectionID(expressionOf(canonical.value), rowID, expressionOptions(limits)), canonical.value))
  } catch (cause) {
    return expressionFailure(cause, limits)
  }
}

export function setVisibleRowSelectionRange(
  selection: TabularRowSelection,
  visibleRowIDs: readonly TabularRowID[],
  anchorRowID: TabularRowID,
  rowID: TabularRowID,
  selected: boolean,
  limits: TabularLimits,
): TabularResult<TabularRowSelection> {
  const valid = validateRangeInput(anchorRowID, rowID, selected, limits)
  if (!valid.ok) return valid
  const anchorIndex = visibleRowIDs.indexOf(anchorRowID)
  const rowIndex = visibleRowIDs.indexOf(rowID)
  if (anchorIndex === -1 || rowIndex === -1) return invalidRange(anchorRowID, rowID)
  return applyRowSelectionIDs(
    selection,
    visibleRowIDs.slice(Math.min(anchorIndex, rowIndex), Math.max(anchorIndex, rowIndex) + 1),
    selected,
    limits,
  )
}

export function setIndexedVisibleRowSelectionRange(
  selection: TabularRowSelection,
  rows: readonly TabularRow[],
  indexes: ReadonlyMap<TabularRowID, number>,
  anchorRowID: TabularRowID,
  rowID: TabularRowID,
  selected: boolean,
  limits: TabularLimits,
): TabularResult<TabularRowSelection> {
  const range = collectIndexedRangeIDs(rows, indexes, anchorRowID, rowID, selected, limits, SELECT_ANY, false)
  return range.ok ? applyRowSelectionIDs(selection, range.value, selected, limits) : range
}

/**
 * The selectable leaf rows between two loaded rows, endpoints included, in O(range) with the retained
 * index. A range of the keyboard may end on a group row, which contributes no row of its own.
 */
export function collectIndexedRangeIDs(
  rows: readonly TabularRow[],
  indexes: ReadonlyMap<TabularRowID, number>,
  anchorRowID: TabularRowID,
  rowID: TabularRowID,
  selected: boolean,
  limits: TabularLimits,
  isRowSelectable: (rowID: TabularRowID) => boolean,
  groupEndpoints: boolean,
): TabularResult<readonly TabularRowID[]> {
  const valid = validateRangeInput(anchorRowID, rowID, selected, limits)
  if (!valid.ok) return valid
  const anchorIndex = indexes.get(anchorRowID) ?? -1
  const rowIndex = indexes.get(rowID) ?? -1
  if (anchorIndex === -1 || rowIndex === -1
    || rows[anchorIndex]?.id !== anchorRowID || rows[rowIndex]?.id !== rowID
    || (!groupEndpoints && (rows[anchorIndex]?.kind !== 'leaf' || rows[rowIndex]?.kind !== 'leaf'))) return invalidRange(anchorRowID, rowID)
  const range: TabularRowID[] = []
  const end = Math.max(anchorIndex, rowIndex)
  for (let index = Math.min(anchorIndex, rowIndex); index <= end; index += 1) {
    const row = rows[index]!
    if (row.kind === 'leaf' && isRowSelectable(row.id)) range.push(row.id)
  }
  return ok(range)
}

/** The selectable leaf rows of the loaded view: the current page, or the loaded blocks of a window. O(rows). */
export function collectVisibleRowIDs(view: TabularView | null, isRowSelectable: (rowID: TabularRowID) => boolean): readonly TabularRowID[] {
  const ids: TabularRowID[] = []
  if (view !== null) for (const row of view.rows) if (row.kind === 'leaf' && isRowSelectable(row.id)) ids.push(row.id)
  return ids
}

/** One row's toggle under the mode: `single` replaces the selection with the row, or clears it when the row was the selection. */
export function toggleRowSelectionInMode(
  selection: TabularRowSelection,
  rowID: TabularRowID,
  rules: TabularSelectionRules,
  limits: TabularLimits,
): TabularResult<TabularRowSelection> {
  const mode = rejectSelectionMode(rules, false)
  if (!mode.ok) return mode
  const error = validateID(rowID, 'rowID', limits)
  if (error !== null) return { ok: false, error }
  if (!rules.isRowSelectable(rowID)) return fail('transition-rejection', 'row-not-selectable', 'The row cannot be selected.', { rowID })
  return rules.mode === 'single'
    ? createExplicitRowSelection(rowSelectionContains(selection, rowID) ? [] : [rowID], limits)
    : toggleExplicitRowSelection(selection, rowID, limits)
}

const visibleRowsStates = new WeakMap<TabularView, { readonly selection: TabularRowSelection; readonly state: TabularBulkSelectionState }>()

/**
 * Bulk control state for the loaded rows, which is the current page or the loaded blocks of a window: checked when
 * every selectable row is selected, unchecked when none is. Where every row is selectable the result is kept per view,
 * so a repeated read while only the cursor moves costs one lookup. A predicate can read something that changed since,
 * so it is asked again: O(rows).
 */
export function getVisibleRowsSelectionState(
  snapshot: Pick<TabularSnapshot, 'state'>,
  isRowSelectable: (rowID: TabularRowID) => boolean = SELECT_ANY,
): TabularBulkSelectionState {
  const { acceptedViewState, rowSelection } = snapshot.state
  if (acceptedViewState.kind === 'none') return 'unchecked'
  const view = acceptedViewState.view
  const keeps = isRowSelectable === SELECT_ANY
  const kept = keeps ? visibleRowsStates.get(view) : undefined
  if (kept?.selection === rowSelection) return kept.state
  const expression = expressionOf(rowSelection)
  let rows = 0, selected = 0
  for (const row of view.rows) if (row.kind === 'leaf' && isRowSelectable(row.id)) {
    rows += 1
    if (expression.contains(row.id)) selected += 1
  }
  const state = selected === 0 ? 'unchecked' : selected === rows ? 'checked' : 'indeterminate'
  if (keeps) visibleRowsStates.set(view, { selection: rowSelection, state })
  return state
}

function validateRangeInput(
  anchorRowID: TabularRowID,
  rowID: TabularRowID,
  selected: boolean,
  limits: TabularLimits,
): TabularResult<true> {
  const anchorError = validateID(anchorRowID, 'anchorRowID', limits)
  if (anchorError !== null) return { ok: false, error: anchorError }
  const rowError = validateID(rowID, 'rowID', limits)
  if (rowError !== null) return { ok: false, error: rowError }
  return typeof selected === 'boolean'
    ? ok(true)
    : fail('transition-rejection', 'invalid-selection-range', 'Range selection requires a boolean selected state.')
}

function invalidRange(anchorRowID: TabularRowID, rowID: TabularRowID): TabularResult<never> {
  return fail('transition-rejection', 'invalid-selection-range', 'Range selection endpoints must be visible leaf rows.', { anchorRowID, rowID })
}

export function applyRowSelectionIDs(
  selection: TabularRowSelection,
  rangeIDs: readonly TabularRowID[],
  selected: boolean,
  limits: TabularLimits,
): TabularResult<TabularRowSelection> {
  const canonical = canonicalizeIfNeeded(selection, limits)
  if (!canonical.ok) return canonical
  const range = createExpression('explicit', rangeIDs, limits)
  if (!range.ok) return range
  try {
    const current = expressionOf(canonical.value)
    const next = selected
      ? unionSelectionExpressions(current, range.value, expressionOptions(limits))
      : subtractSelectionExpressions(current, range.value, expressionOptions(limits))
    return ok(wrapExpression(next, canonical.value))
  } catch (cause) {
    return expressionFailure(cause, limits)
  }
}

export function selectAllMatchingRows(
  sourceGeneration: number,
  matchRevision: number,
  limits: TabularLimits,
): TabularResult<TabularRowSelection> {
  if (!validGeneration(sourceGeneration) || !validGeneration(matchRevision)) {
    return fail('transition-rejection', 'invalid-controlled-shape', 'Selection bindings must be non-negative safe integers.')
  }
  return ok(wrapExpression(createSelectionExpression('complement', [], expressionOptions(limits)), { sourceGeneration, matchRevision }))
}

export function reconcileRowSelectionBinding(
  selection: TabularRowSelection,
  sourceGeneration: number,
  matchRevision: number,
  sourceReplaced: boolean,
): TabularRowSelection {
  const current = expressionOf(selection)
  if (sourceReplaced) return wrapExpression(createSelectionExpression('explicit', [], current))
  if (selection.kind === 'all-matching'
    && (selection.sourceGeneration !== sourceGeneration || selection.matchRevision !== matchRevision)) {
    return wrapExpression(createSelectionExpression('explicit', [], current))
  }
  return selection
}

export function reconcileAuthoritativeRowRemoval(
  selection: TabularRowSelection,
  removedRowIDs: readonly TabularRowID[],
): TabularRowSelection {
  if (removedRowIDs.length === 0) return selection
  const current = expressionOf(selection)
  const explicit = current.kind === 'explicit'
  if (!removedRowIDs.some((id) => current.contains(id) === explicit)) return selection
  const removed = new Set(removedRowIDs)
  return wrapExpression(
    createSelectionExpression(current.kind, current.exceptions.filter((id) => !removed.has(id)), current),
    selection,
  )
}

export function createGroupLeafSelectionTarget(
  selection: TabularRowSelection,
  groupID: TabularGroupID,
  sourceGeneration: number,
  matchRevision: number,
  limits: TabularLimits,
): TabularResult<Extract<TabularSelectionTarget, { kind: 'group-leaves' }>> {
  const error = validateID(groupID, 'groupID', limits)
  if (error !== null) return { ok: false, error }
  if (!validGeneration(sourceGeneration) || !validGeneration(matchRevision)) {
    return fail('transition-rejection', 'invalid-controlled-shape', 'Group selection bindings must be non-negative safe integers.')
  }
  const exclusions = selection.kind === 'all-matching'
    && selection.sourceGeneration === sourceGeneration
    && selection.matchRevision === matchRevision
    ? expressionOf(selection).exceptions
    : Object.freeze([])
  return ok(Object.freeze({ kind: 'group-leaves', sourceGeneration, matchRevision, groupID, excludedRowIDs: exclusions }))
}

function canonicalizeIfNeeded(selection: TabularRowSelection, limits: TabularLimits): TabularResult<TabularRowSelection> {
  return rowSelectionExpressions.has(selection) ? ok(selection) : canonicalizeRowSelection(selection, limits)
}

function expressionOf(selection: TabularRowSelection): SelectionExpression<TabularRowID> {
  const canonical = rowSelectionExpressions.get(selection)
  if (canonical !== undefined) return canonical
  const exceptions = selection.kind === 'explicit-rows' ? selection.rowIDs : selection.excludedRowIDs
  return createSelectionExpression(selection.kind === 'explicit-rows' ? 'explicit' : 'complement', exceptions, {
    maxExceptions: Math.max(100_000, exceptions.length),
  })
}

function createExpression(
  kind: 'explicit' | 'complement',
  exceptions: readonly TabularRowID[],
  limits: TabularLimits,
): TabularResult<SelectionExpression<TabularRowID>> {
  const result = tryCreateSelectionExpression(kind, exceptions, {
    maxExceptions: limits.maxSelectionIDs,
    maxIDCodeUnits: limits.maxIDCodeUnits,
  })
  if (result.ok) return ok(result.value)
  if (result.error.code === 'item-ceiling-exceeded') {
    return fail('resource-rejection', 'selection-id-ceiling-exceeded', 'Row selection exceeds the configured ceiling.', {
      actual: exceptions.length,
      ceiling: limits.maxSelectionIDs,
    })
  }
  if (result.error.code === 'duplicate-id') {
    return fail('construction', 'duplicate-identity', 'Row selection identities must be unique.', result.error.details)
  }
  return fail(result.error.class, 'invalid-controlled-shape', result.error.message, result.error.details)
}

function expressionOptions(limits: TabularLimits): { readonly maxExceptions: number; readonly maxIDCodeUnits: number } {
  return { maxExceptions: limits.maxSelectionIDs, maxIDCodeUnits: limits.maxIDCodeUnits }
}

function wrapExpression(
  expression: SelectionExpression<TabularRowID>,
  binding: Pick<Extract<TabularRowSelection, { kind: 'all-matching' }>, 'sourceGeneration' | 'matchRevision'> | TabularRowSelection | undefined = undefined,
): TabularRowSelection {
  const output: Record<PropertyKey, unknown> = expression.kind === 'explicit'
    ? { kind: 'explicit-rows', rowIDs: expression.exceptions }
    : {
        kind: 'all-matching',
        sourceGeneration: binding !== undefined && 'sourceGeneration' in binding ? binding.sourceGeneration : 0,
        matchRevision: binding !== undefined && 'matchRevision' in binding ? binding.matchRevision : 0,
        excludedRowIDs: expression.exceptions,
      }
  const selection = Object.freeze(output) as unknown as TabularRowSelection
  rowSelectionExpressions.set(selection, expression)
  return selection
}

function expressionFailure(cause: unknown, limits: TabularLimits): TabularResult<never> {
  if (cause instanceof Error && 'code' in cause && cause.code === 'item-ceiling-exceeded') {
    return fail('resource-rejection', 'selection-id-ceiling-exceeded', 'Row selection exceeds the configured ceiling.', {
      ceiling: limits.maxSelectionIDs,
    })
  }
  throw cause
}

function validGeneration(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 0
}
