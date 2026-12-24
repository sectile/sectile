/** What a submission learns about a typed text. `unanswered`: the owner has yet to say which value it holds. */
export type DraftSettlement = 'settled' | 'refused' | 'unanswered'

export interface SubmittedDraft {
  readonly inputs: () => readonly HTMLInputElement[]
  /** Commits the text and reports a refused one at its input. */
  readonly settle: () => DraftSettlement
  /** The text of the value the field holds, which tells a new answer from the value it had. */
  readonly committedText: () => string
}

/** The inputs each Form settles itself before it reads their values. */
export const preparedInputs: WeakMap<HTMLFormElement, (input: HTMLInputElement) => boolean> = /* @__PURE__ */ new WeakMap()
const forms: WeakMap<HTMLFormElement, FormDrafts> = /* @__PURE__ */ new WeakMap()

/** Commits a text that is still a draft. Only a controlled field has an owner to wait for. */
export function settleDraft(settled: () => boolean, commit: () => boolean, controlled: boolean): DraftSettlement {
  if (settled()) return 'settled'
  if (!commit()) return 'refused'
  return !controlled || settled() ? 'settled' : 'unanswered'
}

/** Settles a typed text before its form submits. One listener per form serves all its fields. */
export function bindDraftSubmission(draft: SubmittedDraft): (form?: HTMLFormElement | null) => void {
  let active: HTMLFormElement | null = null
  return (form = null) => {
    if (form === active) return
    if (active !== null) forms.get(active)?.remove(draft)
    active = form
    if (form === null) return
    let drafts = forms.get(form)
    if (drafts === undefined) forms.set(form, drafts = new FormDrafts(form))
    drafts.add(draft)
  }
}

/**
 * What a submission has waited for: how often, and the text of the value the field held before. The input stands for its
 * field, which an answer can replace.
 */
type WaitedDrafts = ReadonlyMap<HTMLInputElement | undefined, { readonly held: string; readonly waits: number }>

class FormDrafts implements EventListenerObject {
  readonly #form: HTMLFormElement
  readonly #drafts = new Set<SubmittedDraft>()
  #waited: WaitedDrafts | undefined
  #timer: ReturnType<typeof setTimeout> | undefined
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
    if (this.#drafts.size > 0 || this.#timer !== undefined) return
    this.#form.removeEventListener('submit', this, true)
    forms.delete(this.#form)
  }

  handleEvent(event: Event): void {
    if (event.defaultPrevented) return
    if (this.#settling || this.#timer !== undefined) { stop(event); return }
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
      const { held: previous, waits = 0 } = this.#waited?.get(inputs[0]) ?? {}, held = draft.committedText(), settlement = draft.settle()
      // The value it had before the wait means that its owner refused the new one. An owner answers each input once.
      if (settlement === 'refused' || previous === held || settlement === 'unanswered' && waits >= inputs.length) {
        stop(event); report(inputs); return
      }
      // One proposal at a time: drafts of one value, such as a date and its time, build on the answer to the last one.
      if (settlement === 'unanswered') { this.#wait(event, new Map(this.#waited).set(inputs[0], { held, waits: waits + 1 })); return }
    }
  }

  #wait(event: SubmitEvent, waited: WaitedDrafts): void {
    stop(event)
    // An owner renders its answer in a microtask, so the values are settled by the next task.
    this.#timer = setTimeout(() => {
      this.#timer = undefined
      this.#waited = waited
      try { resubmit(this.#form, event.submitter) }
      finally { this.#waited = undefined; this.#release() }
    })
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
