import type { Field, Issue, State } from './state.contracts.js'
import { fieldWithIssues, sameIssues } from './records.js'
import { appendStoredField, createFieldStore, type FieldStore, getStoredField, removeStoredField, replaceStoredFields } from './storage/fields.js'
import { createIssueStore, type IssueStore, removeIssues } from './storage/issues.js'
import { deriveState, fieldStoreOf, issueStoreOf, type StateChanges } from './storage/snapshot.js'
import type { StableID } from '@sectile/core'

export function projectRelatedIssues<ID extends StableID>(
  fields: readonly Field<ID>[],
  globalIssues: readonly Issue<ID>[],
): readonly Field<ID>[] {
  const registered = new Set(fields.map((field) => field.id))
  const relatedByField = new Map<ID, Issue<ID>[]>()
  const allIssues = [
    ...fields.flatMap((field) => field.issues),
    ...globalIssues,
  ]
  for (const issue of allIssues) {
    for (const id of issue.relatedFieldIds ?? []) {
      if (!registered.has(id)) continue
      const related = relatedByField.get(id)
      if (related === undefined) relatedByField.set(id, [issue])
      else related.push(issue)
    }
  }
  return Object.freeze(fields.map((field) => {
    const relatedIssues = Object.freeze(relatedByField.get(field.id) ?? [])
    if (sameIssues(field.relatedIssues, relatedIssues)) return field
    return fieldWithIssues(field, field.issues, relatedIssues)
  }))
}

export function deriveWithIssueProjection<ID extends StableID>(
  state: State<ID>,
  inputFields: readonly Field<ID>[],
  inputGlobalIssues: readonly Issue<ID>[],
  changes: StateChanges = {},
): State<ID> {
  const registered = new Set(inputFields.map((field) => field.id))
  const incomingByField = new Map<ID, Issue<ID>[]>()
  const globalIssues: Issue<ID>[] = []
  for (const issue of inputGlobalIssues) {
    if (issue.fieldID === undefined || !registered.has(issue.fieldID)) {
      globalIssues.push(issue)
      continue
    }
    const incoming = incomingByField.get(issue.fieldID)
    if (incoming === undefined) incomingByField.set(issue.fieldID, [issue])
    else incoming.push(issue)
  }
  const frozenGlobalIssues = Object.freeze(globalIssues)
  const directFields = inputFields.map((field) => {
    const incoming = incomingByField.get(field.id) ?? []
    return fieldWithIssues(
      field,
      Object.freeze([...field.issues, ...incoming]),
      Object.freeze([]),
    )
  })
  const fields = createFieldStore(projectRelatedIssues(directFields, frozenGlobalIssues))
  return deriveState(
    state,
    changes,
    fields,
    createIssueStore(frozenGlobalIssues, fields),
  )
}

export function deriveWithIncrementalIssueProjection<ID extends StableID>(
  state: State<ID>,
  directReplacements: ReadonlyMap<ID, Field<ID>>,
  globalIssues: readonly Issue<ID>[],
  issuesInEachField: Issue<ID>[],
  affectedFieldIDs: ReadonlySet<ID>,
): State<ID> {
  const fields = replaceStoredFields(fieldStoreOf(state), directReplacements)
  // The issues of one field come in its order already; only the fields are out of place.
  const slotOf = (issue: Issue<ID>): number => (
    (issue.fieldID === undefined ? undefined : fields.indexByID.get(issue.fieldID)) ?? fields.slots
  )
  const allIssues = issuesInEachField.sort((left, right) => slotOf(left) - slotOf(right))
  const issues = createIssueStore(globalIssues, fields, allIssues)
  return deriveState(state, {}, replaceStoredFields(fields, relatedReplacements(fields, issues, affectedFieldIDs)), issues)
}

/**
 * Appends a new field that neither owns, adopts, nor is related to an issue.
 * The issue projection is then unchanged and shared. Returns null when it must
 * be rebuilt because the field takes part in an issue.
 */
export function deriveWithAppendedField<ID extends StableID>(
  state: State<ID>,
  field: Field<ID>,
): State<ID> | null {
  if (field.issues.length > 0) return null
  for (const issue of issueStoreOf(state).allValues) {
    if (issue.fieldID === field.id || issue.relatedFieldIds?.includes(field.id) === true) return null
  }
  return deriveState(state, {}, appendStoredField(fieldStoreOf(state), field))
}

/**
 * Removes a registered field. Removing its issues keeps the relative order of
 * every remaining issue, so only fields related to those issues change.
 */
export function deriveWithoutField<ID extends StableID>(
  state: State<ID>,
  field: Field<ID>,
): State<ID> {
  const issueStore = issueStoreOf(state)
  const fields = removeStoredField(fieldStoreOf(state), field)
  if (
    field.issues.length === 0
    && !issueStore.relatedIssueIDsByField.has(field.id)
    && !issueStore.serverIssueIDsByField.has(field.id)
  ) return deriveState(state, {}, fields)
  const removed = new Set(field.issues.map((issue) => issue.id))
  const replacements = new Map<ID, Field<ID>>()
  for (const id of collectIssueFieldIDs(field.issues)) {
    const current = getStoredField(fields, id)
    if (current === undefined) continue
    const next = fieldWithIssues(
      current,
      current.issues,
      Object.freeze(current.relatedIssues.filter((issue) => !removed.has(issue.id))),
    )
    if (next !== current) replacements.set(id, next)
  }
  return deriveState(
    state,
    {},
    replaceStoredFields(fields, replacements),
    removeIssues(issueStore, removed, issueStore.values, field.id),
  )
}

/**
 * Projects a new order of the same registered fields. Membership is unchanged,
 * so issue ownership is reused and only order-dependent outputs are rebuilt.
 */
export function deriveWithFieldOrder<ID extends StableID>(
  state: State<ID>,
  ordered: readonly Field<ID>[],
): State<ID> {
  const issueStore = issueStoreOf(state)
  const allIssues: Issue<ID>[] = []
  for (const field of ordered) {
    for (const issue of field.issues) allIssues.push(issue)
  }
  for (const issue of issueStore.values) allIssues.push(issue)
  const issues = createIssueStore(issueStore.values, fieldStoreOf(state), allIssues)
  const fields = ordered.map((field) => {
    const relatedIDs = issues.relatedIssueIDsByField.get(field.id)
    if (relatedIDs === undefined && field.relatedIssues.length === 0) return field
    return fieldWithIssues(field, field.issues, relatedIssuesOf(issues, relatedIDs))
  })
  return deriveState(state, {}, createFieldStore(fields), issues)
}

function relatedIssuesOf<ID extends StableID>(
  issues: IssueStore<ID>,
  relatedIDs: readonly StableID[] | undefined,
): readonly Issue<ID>[] {
  const related: Issue<ID>[] = []
  for (const issueID of relatedIDs ?? []) {
    const issue = issues.allByID.get(issueID)
    if (issue !== undefined) related.push(issue)
  }
  return Object.freeze(related)
}

function relatedReplacements<ID extends StableID>(
  fields: FieldStore<ID>,
  issues: IssueStore<ID>,
  affected: ReadonlySet<ID>,
): Map<ID, Field<ID>> {
  const replacements = new Map<ID, Field<ID>>()
  for (const id of affected) {
    const field = getStoredField(fields, id)
    if (field === undefined) continue
    const next = fieldWithIssues(field, field.issues, relatedIssuesOf(issues, issues.relatedIssueIDsByField.get(id)))
    if (next !== field) replacements.set(id, next)
  }
  return replacements
}

export function collectIssueFieldIDs<ID extends StableID>(
  issues: readonly Issue<ID>[],
): Set<ID> {
  const ids = new Set<ID>()
  for (const issue of issues) {
    if (issue.fieldID !== undefined) ids.add(issue.fieldID)
    for (const id of issue.relatedFieldIds ?? []) ids.add(id)
  }
  return ids
}
