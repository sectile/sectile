/** What a submission learns about a typed text. `unanswered`: the owner has yet to say which value it holds. */
export type DraftSettlement = 'settled' | 'refused' | 'unanswered'

/**
 * Whether a submission can read the value of a field. `false`: the field refused the text and reported why.
 * `'unavailable'`: the owner of the value did not take it.
 */
export type DraftReadiness = boolean | 'unavailable'

/** The readiness of a field, at once or after the owner of its value answered. */
export type DraftPreparation = DraftReadiness | Promise<DraftReadiness>

export interface SubmittedDraft {
  readonly inputs: () => readonly HTMLInputElement[]
  /** Commits the text and reports a refused one at its input. */
  readonly settle: () => DraftSettlement
  /** The text of the value the field holds, which tells a new answer from the value it had. */
  readonly committedText: () => string
  /** Whether a form without Form can send the value the field holds. A field that leaves this out always can. */
  readonly complete?: () => boolean
}

/** The inputs each Form settles itself before it reads their values. */
export const preparedInputs: WeakMap<HTMLFormElement, (input: HTMLInputElement) => boolean> = /* @__PURE__ */ new WeakMap()
const forms: WeakMap<HTMLFormElement, FormDrafts> = /* @__PURE__ */ new WeakMap()
/** The field that edits an input now. An answer can replace the field, and its input then leads to the new one. */
const fields: WeakMap<HTMLInputElement, SubmittedDraft> = /* @__PURE__ */ new WeakMap()

/** Commits a text that is still a draft. Only a controlled field has an owner to wait for. */
export function settleDraft(settled: () => boolean, commit: () => boolean, controlled: boolean): DraftSettlement {
  if (settled()) return 'settled'
  if (!commit()) return 'refused'
  return !controlled || settled() ? 'settled' : 'unanswered'
}

/** Settles a typed text for a submission, and waits while the owner of a controlled value answers. */
export function prepareDraft(draft: SubmittedDraft, waits = 0): DraftPreparation {
  const inputs = draft.inputs(), held = draft.committedText(), settlement = draft.settle()
  if (settlement !== 'unanswered') return settlement === 'settled'
  // An owner answers each input once.
  return waits < Math.max(1, inputs.length) ?awaitAnswer(draft, held, waits + 1) : 'unavailable'
}

async function awaitAnswer(draft: SubmittedDraft, held: string, waits: number): Promise<DraftReadiness> {
  const [input] = draft.inputs()
  // An owner renders its answer in a microtask, so the values are settled by the next task.
  await new Promise(resolve => { setTimeout(resolve) })
  const answered = input === undefined ? draft : fields.get(input)
  // Nothing is left to settle for a field that the answer removed.
  if (answered === undefined) return true
  // The value it had before means that its owner refused the new one.
  return answered.committedText() === held ? 'unavailable' : prepareDraft(answered, waits)
}

/** Prepares the fields of one value one after the other, so that a time joins the date its owner has accepted. */
export function prepareInputs(inputs: readonly (HTMLInputElement | undefined)[]): DraftPreparation {
  for (const [index, input] of inputs.entries()) {
    const draft = input === undefined ? undefined : fields.get(input), answer = draft === undefined || prepareDraft(draft)
    if (typeof answer === 'object') return answer.then(ready => ready === true ? prepareInputs(inputs.slice(index + 1)) : ready)
    if (answer !== true) return answer
  }
  return true
}

export interface DraftSubmission {
  /** Takes the form of the field, or null for one outside a form. Without either the field stops taking part. */
  (form?: HTMLFormElement | null): void
  readonly prepare: () => DraftPreparation
}

/** Settles a typed text before its form submits. One listener per form serves all its fields. */
export function bindDraftSubmission(draft: SubmittedDraft): DraftSubmission {
  let active: HTMLFormElement | null = null
  return Object.assign((form?: HTMLFormElement | null): void => {
    for (const input of draft.inputs()) {
      if (form !== undefined) fields.set(input, draft)
      else if (fields.get(input) === draft) fields.delete(input)
    }
    const next = form ?? null
    if (next === active) return
    if (active !== null) forms.get(active)?.remove(draft)
    active = next
    if (next === null) return
    let drafts = forms.get(next)
    if (drafts === undefined) forms.set(next, drafts = new FormDrafts(next))
    drafts.add(draft)
  }, { prepare: () => prepareDraft(draft) })
}

class FormDrafts implements EventListenerObject {
  readonly #form: HTMLFormElement
  readonly #drafts = new Set<SubmittedDraft>()
  #waiting = false
  #settling = false

  constructor(form: HTMLFormElement) {
    this.#form = form
    form.addEventListener('submit', this, true)
  }

  add(draft: SubmittedDraft): void { this.#drafts.add(draft) }

  remove(draft: SubmittedDraft): void {
    this.#drafts.delete(draft)
    this.#release()
  }

  /** A submission that waits still goes on, also when the answer removed or replaced the last field. */
  #release(): void {
    if (this.#drafts.size > 0 || this.#waiting) return
    this.#form.removeEventListener('submit', this, true)
    forms.delete(this.#form)
  }

  handleEvent(event: Event): void {
    if (event.defaultPrevented) return
    if (this.#settling || this.#waiting) { stop(event); return }
    this.#settling = true
    try { this.#settle(event as SubmitEvent) }
    catch (error) { stop(event); throw error }
    finally { this.#settling = false }
  }

  #settle(event: SubmitEvent): void {
    const prepared = preparedInputs.get(this.#form)
    for (const draft of this.#drafts) {
      const inputs = draft.inputs()
      if (prepared !== undefined && inputs.some(prepared)) continue
      const answer = prepareDraft(draft)
      if (answer === true && draft.complete?.() !== false) continue
      stop(event)
      if (typeof answer === 'object') void this.#wait(answer, inputs, event.submitter)
      else report(inputs)
      return
    }
  }

  /** The submission starts over with a field that is ready, so the other drafts build on the answer of its owner. */
  async #wait(answer: Promise<DraftReadiness>, inputs: readonly HTMLInputElement[], submitter: HTMLElement | null): Promise<void> {
    this.#waiting = true
    try {
      const ready = await answer.finally(() => { this.#waiting = false })
      if (ready === true) resubmit(this.#form, submitter)
      else report(inputs)
    } finally { this.#release() }
  }
}

/** As for a failed native constraint, the application hears of no submission. */
function stop(event: Event): void {
  event.preventDefault()
  event.stopImmediatePropagation()
}

function resubmit(form: HTMLFormElement, submitter: HTMLElement | null | undefined): void {
  const button = submitter as HTMLButtonElement | null | undefined
  if (button?.form === form) form.requestSubmit(button)
  else form.requestSubmit()
}

function report(inputs: readonly HTMLInputElement[]): void {
  const input = inputs.find(({ validity }) => validity?.valid === false) ?? inputs[0]
  // A text its owner took back is valid again, so there is no message to show.
  input?.focus()
  input?.reportValidity?.()
}
