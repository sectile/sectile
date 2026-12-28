import type { EmailFieldMessages } from '@sectile/vue/email-field'
import { provideFormControlMessages, type FormControlMessages } from '@sectile/vue/form-boundary'
import { computed, ref, type Ref, type ShallowRef } from 'vue'
import { useMessages } from '../shared/opus.messages'
import { numberIssueMessages, textConstraintMessages, textFormatMessages, type TextConstraintMessages, type TextFormatMessages } from './text-issue.messages'

type IssueArguments = Parameters<FormControlMessages>

/** The text of a constraint every text input can have, or '' for another issue. */
function constraintMessage(messages: TextConstraintMessages, issue: IssueArguments[0], details: IssueArguments[1]): string {
  switch (issue) {
    case 'missing': return messages.issueMissing
    case 'too-short': return messages.issueTooShort(details.minLength ?? 0)
    case 'too-long': return messages.issueTooLong(details.maxLength ?? 0)
    // Browsers add the title to their own message too: it says what the pattern asks for.
    case 'pattern-mismatch': return details.title ? `${messages.issuePattern} ${details.title}` : messages.issuePattern
    default: return ''
  }
}

/** The text of the format an email, URL or phone field asks for, or '' for another issue. */
function formatMessage(messages: TextFormatMessages, issue: IssueArguments[0], { schemes }: IssueArguments[1]): string {
  switch (issue) {
    // Only a URL field reports its schemes, and its example names one of them.
    case 'type-mismatch': return schemes === undefined ? messages.issueEmail : messages.issueURL(schemes.includes('https') ? 'https' : schemes[0] ?? 'https')
    case 'scheme-not-allowed': return messages.issueScheme(schemes ?? [])
    case 'invalid-format': return messages.issueTel
    default: return ''
  }
}

/** The message function a validated text field takes, stable until the provided messages change. */
export function useIssueMessages(): Readonly<Ref<EmailFieldMessages>> {
  const constraints = useMessages('textInput', textConstraintMessages)
  const formats = useMessages('textInput', textFormatMessages)
  return computed(() => (issue, details) => constraintMessage(constraints.value, issue, details) || formatMessage(formats.value, issue, details))
}

/**
 * Shows the text of a missing value, a length and a pattern for the headless text field below the component. A field
 * with a check of the application gives the text for what that check refuses, or nothing for the text of a pattern.
 */
export function provideNativeTextMessages(refused?: () => string | undefined): void {
  const messages = useMessages('textInput', textConstraintMessages)
  provideFormControlMessages((issue, details) => refused !== undefined && issue === 'invalid-format'
    ? refused() || messages.value.issuePattern
    : constraintMessage(messages.value, issue, details))
}

/** Shows why the headless number, quantity or spin button field below the component cannot take the typed text. */
export function provideNumberIssues(): void {
  const constraints = useMessages('textInput', textConstraintMessages)
  const numbers = useMessages('textInput', numberIssueMessages)
  provideFormControlMessages((issue, details) => {
    switch (issue) {
      case 'invalid-format': return numbers.value.issueNumber
      case 'out-of-range': return numbers.value.issueNumberRange(details.min, details.max)
      case 'step-mismatch': return numbers.value.issueNumberStep(details.step)
      default: return constraintMessage(constraints.value, issue, details)
    }
  })
}

interface TextFieldControl {
  clear(): boolean
}

/**
 * The editable element of a text field: `root` itself, or the one that stands in the frame `root`. The hidden submission
 * input and an input that an application puts at an end of the frame are others.
 */
export function textElementIn(root: unknown): HTMLInputElement | HTMLTextAreaElement | undefined {
  // Duck-typed so a handler that runs without DOM globals never throws.
  const element = root as Element | null | undefined
  const tag = element?.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA') return element as HTMLInputElement | HTMLTextAreaElement
  return element?.querySelector?.(':scope > input:not([type="hidden"]), :scope > textarea') as HTMLInputElement | HTMLTextAreaElement | null ?? undefined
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
