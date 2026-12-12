import type { EmailFieldMessages } from '@sectile/vue/email-field'
import { computed, ref, type Ref, type ShallowRef } from 'vue'
import { useMessages } from '../shared/opus.messages'
import { textInputMessages, type TextInputMessages } from './text-input.messages'

type IssueArguments = Parameters<EmailFieldMessages>

/** The text of one validity issue, in the language of the provided messages. */
export function textIssueMessage(messages: TextInputMessages, issue: IssueArguments[0], details: IssueArguments[1]): string {
  switch (issue) {
    case 'missing': return messages.issueMissing
    case 'type-mismatch': {
      // Only a URL field reports its schemes, and its example names one of them.
      const schemes = details.schemes
      return schemes === undefined ? messages.issueEmail : messages.issueUrl(schemes.includes('https') ? 'https' : schemes[0] ?? 'https')
    }
    case 'scheme-not-allowed': return messages.issueScheme(details.schemes ?? [])
    case 'too-short': return messages.issueTooShort(details.minLength ?? 0)
    case 'too-long': return messages.issueTooLong(details.maxLength ?? 0)
    case 'pattern-mismatch': return messages.issuePattern
    case 'invalid-format': return messages.issueTel
  }
}

/** The message function a validated text field takes, stable until the provided messages change. */
export function useIssueMessages(): Readonly<Ref<EmailFieldMessages>> {
  const messages = useMessages('textInput', textInputMessages)
  return computed(() => (issue, details) => textIssueMessage(messages.value, issue, details))
}

interface TextFieldControl {
  clear(): boolean
}

/** The editable element a text field renders inside `root`, found without the hidden submission input. */
export function textElementIn(root: unknown): HTMLInputElement | HTMLTextAreaElement | undefined {
  // Duck-typed so a handler that runs without DOM globals never throws.
  const element = root as Element | null | undefined
  const tag = element?.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA') return element as HTMLInputElement | HTMLTextAreaElement
  return element?.querySelector?.('input:not([type="hidden"]), textarea') as HTMLInputElement | HTMLTextAreaElement | null ?? undefined
}

/**
 * The presentation state of a field with a clear button: whether it holds text, so the button shows, and the
 * element the owner focuses after a clear. The text field reports each settled draft through `sync`.
 */
export function useFieldText(options: {
  control: Readonly<ShallowRef<TextFieldControl | null>>
  element: () => HTMLInputElement | HTMLTextAreaElement | undefined
  initial: () => string
  clearable: () => boolean | undefined
  editable: Readonly<Ref<boolean>>
}) {
  const text = ref(options.initial())
  const canClear = computed(() => Boolean(options.clearable()) && text.value !== '' && options.editable.value)
  const element = options.element

  function focus(focusOptions?: FocusOptions) {
    element()?.focus(focusOptions)
  }

  /** Mirror the element's own text; a form reset and an accepted clear arrive here too. */
  function sync() {
    const input = element()
    if (input) text.value = input.value
  }

  /** Clear from the button: only while it shows, and focus returns to the input. */
  function clearFromButton() {
    if (canClear.value && options.control.value?.clear()) focus({ preventScroll: true })
  }

  function clear(): boolean {
    return options.control.value?.clear() ?? false
  }

  return { canClear, element, focus, sync, clear, clearFromButton }
}
