import type { BoundaryPolicy, StableID } from '../../../shared.js'
import type { Sequence } from '../../../structures/sequence.js'
import {
  DEFAULT_LISTBOX_SELECTION_MODE,
  type ListboxCommand,
  type ListboxEvent,
  type ListboxPolicies,
  type ListboxState,
  type ListboxStateInput,
  type ListboxTypeaheadOptions,
  type ListboxUpdate,
} from '../../composites/listbox.composite.js'
import { ReferenceSelectionState, referenceClearSelection, referenceSelectOne, referenceToggleMultipleSelection } from '../state/selection.reference.js'
import type { SelectionMode } from '../../state/selection.state.js'

interface ReferenceRejection {
  readonly ok: false
  readonly errorClass: 'transition-rejection' | 'resource-rejection'
  readonly errorCode: string
}

export type ReferenceListboxResult<ID extends StableID> =
  | { readonly ok: true; readonly value: ListboxUpdate<ID> }
  | ReferenceRejection

type ReferenceTargetResult<ID extends StableID> =
  | { readonly ok: true; readonly id: ID | null }
  | ReferenceRejection

export function createReferenceListboxState<ID extends StableID>(
  domain: Sequence<ID>,
  input: ListboxStateInput<ID> = {},
  selectionMode: SelectionMode = DEFAULT_LISTBOX_SELECTION_MODE,
): ListboxState<ID> {
  const current = input.current ?? null
  if (current !== null && referenceIndexOf(domain, current) === null) {
    throw new TypeError('reference listbox cursor outside domain')
  }
  const selected = [...new Set(input.selected ?? [])]
  if (selectionMode === 'single' && selected.length > 1) {
    throw new TypeError('reference single listbox selection cardinality')
  }
  for (const id of selected) {
    if (referenceIndexOf(domain, id) === null) {
      throw new TypeError('reference listbox selection outside domain')
    }
  }
  const anchor = input.anchor ?? null
  if (anchor !== null && referenceIndexOf(domain, anchor) === null) {
    throw new TypeError('reference listbox anchor outside domain')
  }
  return referenceState(current, new ReferenceSelectionState(selected, anchor))
}

export function applyReferenceListboxEvent<ID extends StableID>(
  domain: Sequence<ID>,
  state: ListboxState<ID>,
  event: ListboxEvent<ID>,
  policies: ListboxPolicies<ID> = {},
): ReferenceListboxResult<ID> {
  const boundary = policies.boundary ?? 'stop'
  const selectionFollowsFocus = policies.selectionFollowsFocus ?? false
  const selectionMode = policies.selectionMode ?? DEFAULT_LISTBOX_SELECTION_MODE
  const eligible = policies.eligible ?? (() => true)

  if (typeof event === 'object') {
    if (referenceIndexOf(domain, event.id) === null || !eligible(event.id)) {
      return referenceRejected('transition-rejection', 'listbox-target-unavailable')
    }
    if (event.type === 'focus') {
      const selection = selectionFollowsFocus
        ? referenceSelectOne(state.selection, event.id, domain)
        : state.selection
      return referenceAccepted(referenceState(event.id, selection), [
        { type: 'focus', id: event.id },
      ])
    }
    const chosen = referenceChosen(domain, state, event.id, event.type, policies)
    return referenceAccepted(
      referenceState(event.id, chosen),
      event.type === 'activate'
        ? [{ type: 'focus', id: event.id }, { type: 'activate', id: event.id }]
        : [{ type: 'focus', id: event.id }],
    )
  }

  if (event === 'leave') {
    const [chosen] = state.selection.selected
    return referenceAccepted(selectionMode === 'multiple' || chosen === undefined || !eligible(chosen)
      ? state
      : referenceState(chosen, state.selection))
  }

  if (event === 'clear') {
    // A person cannot take back a choice that they cannot use, where several items are chosen.
    const kept = selectionMode === 'multiple'
      ? state.selection.selected.filter((id) => !eligible(id))
      : []
    return referenceAccepted(referenceState(state.cursor.current, kept.length === 0
      ? referenceClearSelection(state.selection)
      : new ReferenceSelectionState(kept, null)))
  }

  if (event === 'toggle' || event === 'activate') {
    const current = state.cursor.current
    if (current === null) return referenceRejected('transition-rejection', 'no-cursor')
    if (!eligible(current)) {
      return referenceRejected('transition-rejection', 'listbox-target-unavailable')
    }
    return referenceAccepted(
      referenceState(current, referenceChosen(domain, state, current, event, policies)),
      event === 'activate' ? [{ type: 'activate', id: current }] : [],
    )
  }

  const edge = event === 'first' || event === 'last'
  const entry = edge || state.cursor.current !== null
    ? undefined
    : state.selection.selected.find((id) => eligible(id))
  const target: ReferenceTargetResult<ID> = entry === undefined
    ? referenceTarget(
        domain,
        edge ? null : state.cursor.current,
        event === 'next' || event === 'first' ? 1 : -1,
        edge ? 'stop' : boundary,
        eligible,
        policies.maxScan,
      )
    : { ok: true, id: entry }
  if (!target.ok) return target
  if (target.id === null) return referenceAccepted(state)
  const selection = selectionFollowsFocus
    ? referenceSelectOne(state.selection, target.id, domain)
    : state.selection
  return referenceAccepted(
    referenceState(target.id, selection),
    [{ type: 'focus', id: target.id }],
  )
}

/** What is chosen after a person toggles or activates one usable item. */
function referenceChosen<ID extends StableID>(
  domain: Sequence<ID>,
  state: ListboxState<ID>,
  id: ID,
  action: 'toggle' | 'activate',
  policies: ListboxPolicies<ID>,
): ListboxState<ID>['selection'] {
  const several = policies.selectionMode === 'multiple'
  const chosen = state.selection.selected.includes(id)
  if (!several) {
    return action === 'toggle' && chosen && policies.deselectable === true
      ? referenceClearSelection(state.selection)
      : referenceSelectOne(state.selection, id, domain)
  }
  if (action === 'activate' && policies.selectOnActivate === false) return state.selection
  if (action === 'activate' && chosen && policies.selectionFollowsFocus === true) return state.selection
  const last = chosen && state.selection.selected.length === 1
  return last && policies.deselectable === false
    ? state.selection
    : referenceToggleMultipleSelection(state.selection, id, domain)
}

export function findReferenceListboxTypeaheadMatch<ID extends StableID>(
  domain: Sequence<ID>,
  current: ID | null,
  query: string,
  options: ListboxTypeaheadOptions<ID>,
): ID | null {
  if (query.length === 0 || domain.size === 0) return null
  const normalize = options.normalize ?? ((text: string) => text.toLowerCase())
  const needle = normalize(query)
  if (needle.length === 0) return null
  const index = current === null ? 0 : referenceIndexOf(domain, current) as number
  const start = (current !== null && [...query].length === 1 ? index + 1 : index) % domain.size
  const eligible = options.eligible ?? (() => true)
  const limit = options.maxScan ?? Number.MAX_SAFE_INTEGER
  let scanned = 0
  for (let offset = 0; offset < domain.size; offset += 1) {
    if (scanned === limit) throw new RangeError('reference typeahead scan ceiling reached')
    const id = domain.at((start + offset) % domain.size)
    scanned += 1
    if (id !== null && eligible(id) && normalize(options.textValue(id)).startsWith(needle)) {
      return id
    }
  }
  return null
}

function referenceTarget<ID extends StableID>(
  domain: Sequence<ID>,
  current: ID | null,
  direction: -1 | 1,
  boundary: BoundaryPolicy,
  eligible: (id: ID) => boolean,
  requestedMaxScan: number | undefined,
): ReferenceTargetResult<ID> {
  if (
    requestedMaxScan !== undefined &&
    (!Number.isSafeInteger(requestedMaxScan) || requestedMaxScan < 0)
  ) {
    return referenceRejected('resource-rejection', 'invalid-scan-ceiling')
  }
  const maxScan = requestedMaxScan ?? Number.MAX_SAFE_INTEGER
  const currentIndex = current === null ? null : referenceIndexOf(domain, current)
  if (current !== null && currentIndex === null) {
    return referenceRejected('transition-rejection', 'listbox-cursor-outside-domain')
  }
  const candidates: number[] = []
  if (currentIndex === null) {
    if (direction > 0) {
      for (let index = 0; index < domain.size; index += 1) candidates.push(index)
    } else {
      for (let index = domain.size - 1; index >= 0; index -= 1) candidates.push(index)
    }
  } else if (direction > 0) {
    for (let index = currentIndex + 1; index < domain.size; index += 1) candidates.push(index)
    if (boundary === 'wrap') {
      for (let index = 0; index < currentIndex; index += 1) candidates.push(index)
    }
  } else {
    for (let index = currentIndex - 1; index >= 0; index -= 1) candidates.push(index)
    if (boundary === 'wrap') {
      for (let index = domain.size - 1; index > currentIndex; index -= 1) candidates.push(index)
    }
  }
  let scanned = 0
  for (const index of candidates) {
    if (scanned === maxScan) {
      return referenceRejected('resource-rejection', 'scan-ceiling-reached')
    }
    const id = domain.at(index)
    scanned += 1
    if (id !== null && eligible(id)) return { ok: true, id }
  }
  return { ok: true, id: null }
}

function referenceIndexOf<ID extends StableID>(domain: Sequence<ID>, id: ID): number | null {
  for (let index = 0; index < domain.size; index += 1) {
    if (domain.at(index) === id) return index
  }
  return null
}

function referenceState<ID extends StableID>(
  current: ID | null,
  selection: ListboxState<ID>['selection'],
): ListboxState<ID> {
  return Object.freeze({ cursor: Object.freeze({ current }), selection })
}

function referenceAccepted<ID extends StableID>(
  state: ListboxState<ID>,
  commands: readonly ListboxCommand<ID>[] = [],
): ReferenceListboxResult<ID> {
  return {
    ok: true,
    value: Object.freeze({ state, commands: Object.freeze([...commands]) }),
  }
}

function referenceRejected(
  errorClass: 'transition-rejection' | 'resource-rejection',
  errorCode: string,
): ReferenceRejection {
  return { ok: false, errorClass, errorCode }
}
