import { nextTick } from 'vue'
import type { FormPreparationResult } from '../form/control.js'

export interface PreparedDraft {
  /** Commits the typed text. False when the field refused it, or when the owner of its value has yet to answer. */
  readonly prepare: () => boolean | undefined
  /** Whether the owner has yet to answer a committed value. */
  readonly unanswered: () => boolean
  /** The value the owner holds. */
  readonly held: () => unknown
}

/** Settles typed text before a submission, and waits while the owner of a controlled value renders its answer. */
export function prepareDraft(draft: PreparedDraft): FormPreparationResult | Promise<FormPreparationResult> {
  const held = draft.held()
  if (draft.prepare() !== false) return undefined
  return draft.unanswered() ? awaitAnswer(draft, held) : false
}

async function awaitAnswer(draft: PreparedDraft, held: unknown): Promise<FormPreparationResult> {
  await nextTick()
  // An owner that renders the same value again, also as a new object, took the typed text back.
  return JSON.stringify(draft.held()) === JSON.stringify(held) ? 'unavailable' : prepareDraft(draft)
}
