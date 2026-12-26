import type { FormIssue, FormSubmissionFailure } from '@sectile/form/state'
import type { StableID } from '@sectile/core'
import type { FormSubmissionElement } from './form.contracts.js'

export function createNativeFormData(
  form: HTMLFormElement,
  submitter: HTMLElement | null,
): FormData {
  return submitter === null ? new FormData(form) : new FormData(form, submitter)
}

export function isNativeSubmitter(element: HTMLElement): boolean {
  if (element.tagName === 'BUTTON') {
    const type = element.getAttribute('type')?.toLowerCase() ?? 'submit'
    return type === 'submit'
  }
  if (element.tagName !== 'INPUT') return false
  const type = element.getAttribute('type')?.toLowerCase() ?? 'text'
  return type === 'submit' || type === 'image'
}

/** The value of a `novalidate` attribute that the connection wrote, so an authored one keeps its meaning beside it. */
const heldNativeValidation = 'connected'

/** Whether a submission reads the native constraints: neither the form nor the submitter was told to skip them. */
export function wantsNativeValidation(
  form: HTMLFormElement,
  submitter: HTMLElement | null,
): boolean {
  return (!form.noValidate || form.getAttribute('novalidate') === heldNativeValidation) && !isFormNoValidateSubmitter(submitter)
}

/** Keeps the browser from checking a submission itself, also after an authored `novalidate` was taken away. */
export function takeNativeValidation(form: HTMLFormElement): () => void {
  const hold = (): void => { if (!form.noValidate) form.setAttribute('novalidate', heldNativeValidation) }
  hold()
  const Observer = form.ownerDocument.defaultView?.MutationObserver
  const observer = Observer === undefined ? null : new Observer(hold)
  observer?.observe(form, { attributes: true, attributeFilter: ['novalidate'] })
  return () => {
    observer?.disconnect()
    if (form.getAttribute('novalidate') === heldNativeValidation) form.removeAttribute('novalidate')
  }
}

export function nativeSubmitterForm(submitter: HTMLElement): HTMLFormElement | null {
  return (submitter as FormSubmissionElement).form
}

export function normalizeSubmissionIssues<ID extends StableID>(
  issues: readonly FormIssue<ID>[],
): readonly FormIssue<ID>[] {
  return Object.freeze(issues.map((issue) => Object.freeze({
    ...issue,
    source: 'server' as const,
  })))
}

export function defaultSubmissionFailure(): FormSubmissionFailure {
  return Object.freeze({ message: 'Form submission failed.' })
}

export function isPromiseLike<T>(value: T | PromiseLike<T> | null): value is PromiseLike<T> {
  return value !== null
    && typeof value === 'object'
    && 'then' in value
    && typeof value.then === 'function'
}

function isFormNoValidateSubmitter(element: HTMLElement | null): boolean {
  if (element === null) return false
  return (element as HTMLElement & { readonly formNoValidate?: boolean }).formNoValidate === true
}
