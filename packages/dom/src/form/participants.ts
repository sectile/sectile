import type {
  FormCommand,
  FormEvent,
  FormState,
} from '@sectile/form/state'
import {
  encodeFormFieldPath,
  tryCreateFormFieldPath,
} from '@sectile/form/path'
import type { StableID } from '@sectile/core'
import type {
  FormParticipant,
  FormSubmissionElement,
} from './form.contracts.js'

export function readFormParticipantValue<ID extends StableID>(
  participant: FormParticipant<ID>,
): unknown {
  return participant.getValue === undefined
    ? readParticipantValue(participant)
    : participant.getValue()
}

export function formParticipantValuesEqual<ID extends StableID>(
  participant: FormParticipant<ID>,
  current: unknown,
  baseline: unknown,
): boolean {
  return participant.isValueEqual?.(current, baseline)
    ?? sameParticipantValue(current, baseline)
}

export function readParticipantName<ID extends StableID>(
  participant: FormParticipant<ID>,
): string | null {
  if (participant.name !== undefined && participant.name !== null) {
    return safeEncodeFormFieldPath(participant.name)
  }
  for (const element of participant.submissionElements ?? []) {
    const name = readControlName(element)
    if (name !== null) return name
  }
  return readControlName(
    participant.semanticControl ?? participant.element,
  )
}

export function participantTargets<ID extends StableID>(
  participant: FormParticipant<ID>,
): readonly HTMLElement[] {
  return [...new Set([
    participant.element,
    participant.semanticControl,
    participant.focusTarget,
    participant.validationTarget,
    ...(participant.submissionElements ?? []),
  ].filter((element): element is HTMLElement => element !== undefined))]
}

/**
 * Returns the first native-invalid control in validation-target order, or null.
 * Targets are visited as validation, semantic, then submission controls, falling
 * back to the participant element; revisiting a duplicate reads the same validity.
 */
export function invalidValidationTarget<ID extends StableID>(
  participant: FormParticipant<ID>,
): HTMLElement | null {
  if (participant.active === false) return null
  const validation = participant.validationTarget
  const semantic = participant.semanticControl
  const submissions = participant.submissionElements
  let visited = false
  if (validation !== undefined) {
    visited = true
    if (isNativeInvalid(validation)) return validation
  }
  if (semantic !== undefined) {
    visited = true
    if (isNativeInvalid(semantic)) return semantic
  }
  if (submissions !== undefined) {
    for (let index = 0; index < submissions.length; index += 1) {
      const submission = submissions[index]
      if (submission === undefined) continue
      visited = true
      if (isNativeInvalid(submission)) return submission
    }
  }
  if (visited) return null
  return isNativeInvalid(participant.element) ? participant.element : null
}

interface OrderedEntry<ID extends StableID> {
  readonly participant: FormParticipant<ID>
  readonly element: HTMLElement
  readonly index: number
}

function orderedEntries<ID extends StableID>(
  participants: ReadonlyMap<ID, FormParticipant<ID>>,
): readonly OrderedEntry<ID>[] {
  const entries: OrderedEntry<ID>[] = []
  for (const participant of participants.values()) {
    entries.push({ participant, element: participant.element, index: entries.length })
  }
  return entries.sort((left, right) => {
    const position = left.element.compareDocumentPosition(right.element)
    if ((position & Node.DOCUMENT_POSITION_FOLLOWING) !== 0) return -1
    if ((position & Node.DOCUMENT_POSITION_PRECEDING) !== 0) return 1
    return left.index - right.index
  })
}

export function orderedParticipants<ID extends StableID>(
  participants: ReadonlyMap<ID, FormParticipant<ID>>,
): readonly FormParticipant<ID>[] {
  return orderedEntries(participants).map((entry) => entry.participant)
}

export interface ParticipantOrder<ID extends StableID> {
  /** Re-discovers document order and projects it through `reorder-fields`. */
  readonly reorder: (state: () => FormState<ID>, observing: boolean) => void
  /** Releases the verified element of an unregistered participant. */
  readonly forget: (id: ID) => void
  /** Disconnects change detection and drops every verified element. */
  readonly stop: () => void
}

/**
 * Keeps Form field order equal to the stable document-order sort of registered
 * participants. After one full sort, a form-scoped MutationObserver proves
 * whether verified participant elements kept their relative order: insertions
 * cannot reorder existing nodes, so only a removal of a verified element or of
 * one of its ancestors invalidates the proof. While the proof holds, a single
 * new or retargeted participant is placed by binary search; anything else falls
 * back to the full sort.
 */
export function createParticipantOrder<ID extends StableID>(
  form: HTMLFormElement,
  participants: ReadonlyMap<ID, FormParticipant<ID>>,
  transition: (event: FormEvent<ID>) => readonly FormCommand<ID>[] | null,
): ParticipantOrder<ID> {
  const verifiedByID = new Map<ID, HTMLElement>()
  const verifiedElements = new Set<Node>()
  let observer: MutationObserver | null = null
  let trusted = false

  const removesVerifiedElement = (node: Node): boolean => {
    if (verifiedElements.has(node)) return true
    if (node.nodeType !== Node.ELEMENT_NODE || (node as Element).firstElementChild === null) return false
    const descendants = (node as Element).getElementsByTagName('*')
    for (let index = 0; index < descendants.length; index += 1) {
      if (verifiedElements.has(descendants[index]!)) return true
    }
    return false
  }
  const consume = (records: readonly MutationRecord[]): void => {
    for (let record = 0; trusted && record < records.length; record += 1) {
      const removed = records[record]!.removedNodes
      for (let index = 0; index < removed.length; index += 1) {
        if (removesVerifiedElement(removed[index]!)) {
          trusted = false
          return
        }
      }
    }
  }
  const observe = (): boolean => {
    if (observer !== null) return true
    const Observer = form.ownerDocument.defaultView?.MutationObserver
    if (Observer === undefined) return false
    observer = new Observer(consume)
    observer.observe(form, { childList: true, subtree: true })
    return true
  }
  const distrust = (): void => {
    trusted = false
    verifiedByID.clear()
    verifiedElements.clear()
  }
  const apply = (state: FormState<ID>, ids: readonly ID[]): boolean => {
    const fields = state.fields
    if (ids.length !== fields.length) return false
    for (let index = 0; index < ids.length; index += 1) {
      if (fields[index]!.id !== ids[index]) {
        return transition({ type: 'reorder-fields', ids }) !== null
      }
    }
    return true
  }

  /** Returns false when the verified order cannot place the current participants. */
  const reorderVerified = (read: () => FormState<ID>): boolean => {
    if (!trusted || observer === null) return false
    consume(observer.takeRecords())
    if (!trusted) return false
    const state = read()
    const fields = state.fields
    if (fields.length !== participants.size) return false
    let moving: FormParticipant<ID> | undefined
    let movingElement: HTMLElement | undefined
    let movingIndex = -1
    for (let index = 0; index < fields.length; index += 1) {
      const participant = participants.get(fields[index]!.id)
      if (participant === undefined) return false
      const element = participant.element
      if (verifiedByID.get(participant.id) === element) continue
      if (moving !== undefined) return false
      moving = participant
      movingElement = element
      movingIndex = index
    }
    if (moving === undefined || movingElement === undefined) return true
    if (verifiedElements.has(movingElement) || !form.contains(movingElement)) return false
    let low = 0
    let high = fields.length - 1
    while (low < high) {
      const middle = (low + high) >>> 1
      const other = verifiedByID.get(fields[middle < movingIndex ? middle : middle + 1]!.id)!
      const position = movingElement.compareDocumentPosition(other)
      if ((position & Node.DOCUMENT_POSITION_FOLLOWING) !== 0) high = middle
      else if ((position & Node.DOCUMENT_POSITION_PRECEDING) !== 0) low = middle + 1
      else return false
    }
    const previous = verifiedByID.get(moving.id)
    if (previous !== undefined) verifiedElements.delete(previous)
    verifiedByID.set(moving.id, movingElement)
    verifiedElements.add(movingElement)
    if (low === movingIndex) return true
    const ids: ID[] = []
    for (let index = 0; index < fields.length; index += 1) {
      if (index === movingIndex) continue
      if (ids.length === low) ids.push(moving.id)
      ids.push(fields[index]!.id)
    }
    if (ids.length === low) ids.push(moving.id)
    if (!apply(state, ids)) distrust()
    return true
  }

  const reorderFully = (read: () => FormState<ID>, observing: boolean): void => {
    distrust()
    // Observe before sorting so mutations made by notification listeners after
    // the sort remain visible to the proof established below.
    const observed = observing && observe()
    if (observed) observer!.takeRecords()
    const entries = orderedEntries(participants)
    const ids = entries.map((entry) => entry.participant.id)
    if (!apply(read(), ids) || !observed || observer === null) return
    const fields = read().fields
    if (fields.length !== entries.length) return
    for (let index = 0; index < entries.length; index += 1) {
      const entry = entries[index]!
      if (
        fields[index]!.id !== entry.participant.id
        || participants.get(entry.participant.id) !== entry.participant
        || verifiedElements.has(entry.element)
        || !form.contains(entry.element)
      ) {
        distrust()
        return
      }
      verifiedByID.set(entry.participant.id, entry.element)
      verifiedElements.add(entry.element)
    }
    trusted = true
    consume(observer.takeRecords())
  }

  return {
    reorder(read, observing) {
      if (observing && reorderVerified(read)) return
      reorderFully(read, observing)
    },
    forget(id) {
      const element = verifiedByID.get(id)
      if (element === undefined) return
      verifiedByID.delete(id)
      verifiedElements.delete(element)
    },
    stop() {
      observer?.disconnect()
      observer = null
      distrust()
    },
  }
}

/**
 * The names whose controls submit any number of values, so the values hold a list for them whatever their number. A
 * disabled control submits nothing and has no list either.
 */
export function listNames<ID extends StableID>(form: HTMLFormElement, participants: ReadonlyMap<ID, FormParticipant<ID>>): ReadonlySet<string> {
  const names = new Set<string>(), checkboxes = new Set<string>()
  for (const element of Array.from(form.elements) as HTMLInputElement[]) {
    const { type, name } = element
    const checkbox = type === 'checkbox'
    if (!name || !checkbox && !(element.multiple && (type === 'select-multiple' || type === 'file')) || element.matches(':disabled')) continue
    if (checkbox && !checkboxes.has(name)) checkboxes.add(name)
    else names.add(name)
  }
  for (const participant of participants.values()) {
    if (participant.active === false || participant.multiple !== true) continue
    const name = participant.submissionElements?.[0]?.name || readParticipantName(participant)
    if (name) names.add(name)
  }
  return names
}

export function isNativeInvalid(control: HTMLElement): boolean {
  const candidate = control as HTMLElement & {
    readonly validity?: ValidityState
    readonly willValidate?: boolean
  }
  return candidate.willValidate !== false && candidate.validity?.valid === false
}

function readParticipantValue<ID extends StableID>(
  participant: FormParticipant<ID>,
): readonly unknown[] {
  const explicit = participant.submissionElements ?? []
  const candidates = explicit.length > 0
    ? explicit
    : [participant.semanticControl ?? participant.element].filter(isSubmissionElement)
  return Object.freeze(candidates.map(readSubmissionValue))
}

function isSubmissionElement(element: HTMLElement): element is FormSubmissionElement {
  return element.tagName === 'BUTTON'
    || element.tagName === 'INPUT'
    || element.tagName === 'SELECT'
    || element.tagName === 'TEXTAREA'
}

function readSubmissionValue(element: FormSubmissionElement): unknown {
  if (element.tagName === 'SELECT') {
    const select = element as HTMLSelectElement
    return Object.freeze([
      'select',
      select.multiple,
      Object.freeze([...select.options]
        .filter((option) => option.selected)
        .map((option) => option.value)),
    ])
  }
  if (element.tagName === 'INPUT') {
    const input = element as HTMLInputElement
    const type = input.type.toLowerCase()
    if (type === 'checkbox' || type === 'radio') {
      return Object.freeze(['checked', input.checked, input.value])
    }
    if (type === 'file') {
      return Object.freeze([
        'files',
        Object.freeze(Array.from(input.files ?? []).map((file) => Object.freeze([
          file.name,
          file.size,
          file.type,
          file.lastModified,
        ]))),
      ])
    }
  }
  return Object.freeze(['value', element.value])
}

function sameParticipantValue(left: unknown, right: unknown): boolean {
  if (Object.is(left, right)) return true
  if (!Array.isArray(left) || !Array.isArray(right) || left.length !== right.length) return false
  return left.every((value, index) => sameParticipantValue(value, right[index]))
}

function readControlName(element: HTMLElement): string | null {
  const name = (element as HTMLElement & { readonly name?: string }).name?.trim()
  return name === undefined || name.length === 0 ? null : name
}

function safeEncodeFormFieldPath(path: import('@sectile/form/path').FormFieldPath): string | null {
  const result = tryCreateFormFieldPath(path)
  return result.ok ? encodeFormFieldPath(result.value) : null
}
