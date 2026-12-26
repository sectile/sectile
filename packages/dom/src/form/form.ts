import {
  applyFormEvent,
  getFormField,
  getFormFieldIDsByIssueSource,
  getFormIssuesBySource,
  isFormSubmissionRequested,
  tryCreateFormState,
  type FormCommand,
  type FormEvent,
  type FormFieldInput,
  type FormFieldState,
  type FormIssue,
  type FormReinitializeOptions,
  type FormState,
  type FormSubmissionFailure,
  type FormValidationIntent,
  type FormValidationTrigger,
} from '@sectile/form/state'
import { tryCreateFormValues, type FormValues } from '@sectile/form/values'
import type { FormSchema, StandardSchemaV1 } from '@sectile/form/schema'
import { FormResultError, type FormErrorCode, type FormResult } from '@sectile/form/error'
import type { SectileError, StableID } from '@sectile/core'
import type {
  FormAnnounceSummaryHandler,
  FormConnection,
  FormFieldSelector,
  FormInteractionValidationTrigger,
  FormOptions,
  FormParticipant,
  FormPreparationResult,
  FormReconfigureOptions,
  FormResetHandler,
  FormSelectionListener,
  FormSelector,
  FormSnapshot,
  FormStateChangeHandler,
  FormSubmitErrorMapper,
  FormSubmitHandler,
  FormSubmitPayload,
  FormSubmitResult,
  FormSubscribeOptions,
  FormUpdateHandler,
  FormValidateContext,
  FormValidateHandler,
  FormValidationResult,
} from './form.contracts.js'
export * from './form.contracts.js'
import {
  createParticipantOrder,
  formParticipantValuesEqual,
  isNativeInvalid,
  listNames,
  orderedParticipants,
  participantTargets,
  readFormParticipantValue,
  readParticipantName,
} from './participants.js'
import {
  collectNativeIssues,
  mapValidationIssues,
  orderedIssues,
  schemaException,
  standardSchemaPath,
  summaryMessage,
  validationException,
} from './validation.js'
import {
  createNativeFormData,
  defaultSubmissionFailure,
  isNativeSubmitter,
  isPromiseLike,
  nativeSubmitterForm,
  normalizeSubmissionIssues,
  takeNativeValidation,
  wantsNativeValidation,
} from './submission.js'
import { focusedElementOf } from '../internal/focus-loss.js'
import { createResetDispatchTask } from './reset-dispatch.js'
import type { FormControlIssue } from './messages.js'
import { preparedInputs } from '../text/draft-submission.js'

// The summary is a permanent alert region so assistive technology registers it
// before issue text arrives (WCAG technique ARIA19). The alert role already
// implies assertive, atomic announcement; an extra aria-live is redundant and
// double-speaks in VoiceOver on iOS.
const summaryAttributes = [
  ['data-scope', 'form'], ['data-part', 'summary'], ['role', 'alert'], ['tabindex', '-1'],
] as const

interface FormPreparation<ID extends StableID> {
  readonly refused: Map<ID, FormControlIssue>
  readonly pending: readonly Promise<readonly [FormParticipant<ID>, FormPreparationResult]>[]
}

interface SelectorSubscription<Input> {
  readonly select: (input: Input) => unknown
  readonly listener: (selected: unknown, previous: unknown) => void
  readonly equals: (previous: unknown, next: unknown) => boolean
  selected: unknown
  active: boolean
  readonly createdRevision: number
}

export function createForm<
  ID extends StableID = StableID,
  Input extends object = FormValues,
  Output extends object = Input,
>(
  options: FormOptions<ID, Input, Output>,
): FormConnection<ID, Input, Output> {
  const result = tryCreateForm(options)
  if (!result.ok) throw new FormResultError(result.error)
  return result.value
}

export function tryCreateForm<
  ID extends StableID = StableID,
  Input extends object = FormValues,
  Output extends object = Input,
>(
  options: FormOptions<ID, Input, Output>,
): FormResult<FormConnection<ID, Input, Output>> {
  const participants = new Map<ID, FormParticipant<ID>>()
  const participantBaselines = new Map<ID, unknown>()
  const participantValues = new Map<ID, unknown>()
  let preparingParticipants = false
  for (const participant of options.participants ?? []) {
    const replacing = participants.has(participant.id)
    const currentValue = readFormParticipantValue(participant)
    participants.set(participant.id, participant)
    participantValues.set(participant.id, currentValue)
    if (!replacing) participantBaselines.set(participant.id, currentValue)
    participant.element.dataset['scope'] = 'form'
    participant.element.dataset['part'] = 'field'
  }
  const initialParticipants = orderedParticipants(participants)
  const initialFields: FormFieldInput<ID>[] = initialParticipants.map((participant) => ({
    id: participant.id,
    name: readParticipantName(participant),
    dirty: !formParticipantValuesEqual(
      participant,
      participantValues.get(participant.id),
      participantBaselines.get(participant.id),
    ),
  }))
  const initial = tryCreateFormState<ID>({
    fields: initialFields,
    issues: options.issues ?? [],
  })
  if (!initial.ok) return initial

  const participantObservers = new Map<ID, () => void>()
  const participantTargetOwners = new WeakMap<Node, FormParticipant<ID>>()
  const handledParticipantEvents = new WeakSet<Event>()
  /** The new baseline a handler asked for, with the submitted values of the fields a person edited before it did. */
  const pendingReinitializations = new Map<number, { readonly options: FormReinitializeOptions; readonly edited: ReadonlyMap<ID, unknown> }>()
  const formSubscribers = new Set<SelectorSubscription<FormState<ID>>>()
  const fieldSubscribers = new Map<ID, Set<SelectorSubscription<FormFieldState<ID> | null>>>()
  const pendingNotifications: Array<{
    readonly event: FormEvent<ID>
    readonly previous: FormState<ID>
    readonly next: FormState<ID>
    readonly revision: number
  }> = []
  let state = initial.value
  let revision = 0
  let active = true
  let observing = true
  let suspending = false
  let observationGeneration = 0
  let resetGeneration = 0
  let applyingReset = false
  const pendingResets = new Set<Event>()
  let recoveringFocus = false
  let releaseNativeValidation: (() => void) | undefined
  /** The submit event the browser may carry out by itself. Any other one is prevented at the end of its handling. */
  let releasedSubmission: SubmitEvent | null = null
  /** Why the last event was refused. */
  let refusal: SectileError<FormErrorCode> | undefined
  let validationSequence = 0
  let validationController: AbortController | null = null
  let nativeResume: { readonly token: number; readonly submitter: HTMLElement | null; readonly generation: number } | null = null
  let nativeResumeToken = 0
  /** The submission that waits for the answers of its participants. */
  let waitingSubmission: object | null = null
  let summary: HTMLElement | undefined = options.summary
  let renderSummaryContent = options.renderSummaryContent ?? true
  let manageSummaryVisibility = options.manageSummaryVisibility ?? true
  let schemaOption: FormSchema<Input, Output> | undefined = options.schema
  let validateOption: FormValidateHandler<ID, Input> | undefined = options.validate
  let validateOn = new Set<FormInteractionValidationTrigger>(options.validateOn ?? [])
  let revalidateOn = new Set<FormInteractionValidationTrigger>(options.revalidateOn ?? ['input'])
  let submitHandler: FormSubmitHandler<ID, Output> | undefined = options.onSubmit
  let submitErrorMapper: FormSubmitErrorMapper<ID> | undefined = options.mapSubmitError
  let resetHandler: FormResetHandler | undefined = options.onReset
  let reinitializeHandler = options.onReinitialize
  let announceSummaryHandler: FormAnnounceSummaryHandler<ID> | undefined = options.onAnnounceSummary
  let stateChangeHandler: FormStateChangeHandler<ID> | undefined = options.onStateChange
  let updateHandler: FormUpdateHandler | undefined = options.onUpdate
  let subscriptionErrorHandler: ((error: unknown) => void) | undefined = options.onSubscriptionError
  let dispatchingNotifications = false
  let summaryOwner: {
    readonly element: HTMLElement
    readonly attributes: readonly (string | null)[]
    readonly content: readonly ChildNode[]
    renderedNode: ChildNode | null | undefined
    renderedText: string | null
    renderedIssues: FormState<ID>['allIssues'] | null
    renderedFailure: FormSubmissionFailure | null
    hidden: string | null | undefined
  } | null = null

  const detachPendingValidationForTopologyChange = (): AbortController | null => {
    const retired = validationController
    validationController = null
    validationSequence += 1
    return retired
  }

  options.form.dataset['scope'] = 'form'
  options.form.dataset['part'] = 'root'
  const restoreSummaryAttribute = (element: HTMLElement, name: string, value: string | null): void => {
    if (value === null) element.removeAttribute(name)
    else element.setAttribute(name, value)
  }
  const releaseSummary = (): void => {
    const owner = summaryOwner
    summaryOwner = null
    summary = undefined
    if (owner === null) return
    const { element } = owner
    for (let index = 0; index < summaryAttributes.length; index += 1) {
      const [name, installed] = summaryAttributes[index]!
      if (element.getAttribute(name) === installed) {
        restoreSummaryAttribute(element, name, owner.attributes[index] ?? null)
      }
    }
    if (owner.hidden !== undefined && element.getAttribute('hidden') === owner.hidden) {
      restoreSummaryAttribute(element, 'hidden', owner.attributes[summaryAttributes.length] ?? null)
    }
    if (owner.renderedNode !== undefined
      && element.textContent === owner.renderedText
      && element.childNodes.length === (owner.renderedNode === null ? 0 : 1)
      && element.firstChild === owner.renderedNode) {
      element.replaceChildren(...owner.content)
    }
  }
  // The summary already shows these exact issue and failure records when the
  // last rendered text node is still its only, unmodified content.
  const summaryShows = (
    owner: NonNullable<typeof summaryOwner>,
    issues: FormState<ID>['allIssues'],
    failure: FormSubmissionFailure | null,
  ): boolean => {
    if (owner.renderedIssues !== issues || owner.renderedFailure !== failure) return false
    const node = owner.renderedNode
    if (node === undefined || owner.element.firstChild !== node) return false
    return node === null || (node.nextSibling === null && node.nodeValue === owner.renderedText)
  }
  const syncSummary = (
    issues: FormState<ID>['allIssues'] = state.allIssues,
    failure: FormSubmissionFailure | null = state.submission.failure,
  ): void => {
    const owner = summaryOwner
    if (owner === null) return
    if (renderSummaryContent && !summaryShows(owner, issues, failure)) {
      const text = summaryMessage(issues, failure)
      owner.element.textContent = text
      owner.renderedText = text
      owner.renderedNode = owner.element.firstChild
      owner.renderedIssues = issues
      owner.renderedFailure = failure
    }
    if (manageSummaryVisibility) {
      const hidden = issues.length === 0 && failure === null
      const current = owner.element.getAttribute('hidden')
      if (current === (hidden ? '' : null)) owner.hidden = current
      else {
        owner.element.hidden = hidden
        owner.hidden = owner.element.getAttribute('hidden')
      }
    }
  }
  const configureSummary = (element: HTMLElement | undefined): void => {
    summary = element
    if (element === undefined) return
    summaryOwner = {
      element,
      attributes: [...summaryAttributes.map(([name]) => element.getAttribute(name)), element.getAttribute('hidden')],
      content: Array.from(element.childNodes),
      renderedNode: undefined,
      renderedText: null,
      renderedIssues: null,
      renderedFailure: null,
      hidden: undefined,
    }
    for (const [name, value] of summaryAttributes) element.setAttribute(name, value)
    syncSummary()
  }
  configureSummary(summary)

  const sameTriggers = (
    left: ReadonlySet<FormInteractionValidationTrigger>,
    right: readonly FormInteractionValidationTrigger[],
  ): boolean => left.size === right.length && right.every((trigger) => left.has(trigger))
  const reconfigure = (next: FormReconfigureOptions<ID, Input, Output>): void => {
    if (!active) return
    const nextValidateOn = next.validateOn ?? []
    const nextRevalidateOn = next.revalidateOn ?? ['input']
    const validationChanged = schemaOption !== next.schema
      || validateOption !== next.validate
      || !sameTriggers(validateOn, nextValidateOn)
      || !sameTriggers(revalidateOn, nextRevalidateOn)
    releaseSummary()
    renderSummaryContent = next.renderSummaryContent ?? true
    manageSummaryVisibility = next.manageSummaryVisibility ?? true
    configureSummary(next.summary)
    schemaOption = next.schema
    validateOption = next.validate
    validateOn = new Set<FormInteractionValidationTrigger>(nextValidateOn)
    revalidateOn = new Set<FormInteractionValidationTrigger>(nextRevalidateOn)
    submitHandler = next.onSubmit
    submitErrorMapper = next.mapSubmitError
    resetHandler = next.onReset
    reinitializeHandler = next.onReinitialize
    announceSummaryHandler = next.onAnnounceSummary
    stateChangeHandler = next.onStateChange
    updateHandler = next.onUpdate
    subscriptionErrorHandler = next.onSubscriptionError
    if (!validationChanged) return
    const sequence = validationSequence + 1
    transition({ type: 'validation-invalidated' }, true)
    if (!active || sequence !== validationSequence) return
    transition({ type: 'replace-issues', source: 'validate', issues: [] })
    if (!active || sequence !== validationSequence) return
    transition({ type: 'replace-issues', source: 'schema', issues: [] })
  }

  const snapshot = (): FormSnapshot<ID> => Object.freeze({ revision, state })
  const reportSubscriptionError = (error: unknown): void => {
    try { subscriptionErrorHandler?.(error) } catch { /* subscriber failures stay isolated */ }
  }
  const dispatchSubscriptions = <Value>(
    subscriptions: ReadonlySet<SelectorSubscription<Value>> | undefined,
    value: Value,
    notificationRevision: number,
  ): void => {
    if (subscriptions === undefined || subscriptions.size === 0) return
    for (const subscription of [...subscriptions]) {
      if (!subscription.active || subscription.createdRevision >= notificationRevision) continue
      let selected: unknown
      try {
        selected = subscription.select(value)
      } catch (error) {
        reportSubscriptionError(error)
        continue
      }
      let equal: boolean
      try {
        equal = subscription.equals(subscription.selected, selected)
      } catch (error) {
        reportSubscriptionError(error)
        continue
      }
      if (equal) continue
      const previous = subscription.selected
      subscription.selected = selected
      try {
        subscription.listener(selected, previous)
      } catch (error) {
        reportSubscriptionError(error)
      }
    }
  }
  // A field's valid state also reads issues that name it as a related field, so changing the issues of one
  // field (or removing it) changes every field those issues point at, on both sides of the transition.
  const withIssueRelatedFieldIDs = (id: ID, previous: FormState<ID>, next: FormState<ID>): Iterable<ID> => {
    let ids: Set<ID> | undefined
    for (const state of [previous, next]) {
      const field = getFormField(state, id)
      if (field === null || field === undefined) continue
      for (const issues of [field.issues, field.relatedIssues]) {
        for (const issue of issues) {
          if (issue.fieldID === undefined && issue.relatedFieldIds === undefined) continue
          ids ??= new Set<ID>([id])
          if (issue.fieldID !== undefined) ids.add(issue.fieldID)
          for (const related of issue.relatedFieldIds ?? []) ids.add(related)
        }
      }
    }
    return ids ?? [id]
  }
  const affectedFieldIDs = (
    event: FormEvent<ID>,
    previous: FormState<ID>,
    next: FormState<ID>,
  ): Iterable<ID> | null => {
    if (event === 'reset' || (typeof event !== 'string' && event.type === 'reinitialize')) {
      return null
    }
    if (typeof event === 'string') return []
    if (event.type === 'register-field') return [event.field.id]
    if (event.type === 'set-field-meta') return [event.id]
    if (
      event.type === 'unregister-field'
      || event.type === 'replace-field-issues'
      || event.type === 'upsert-field-issue'
      || event.type === 'remove-field-issue'
      || event.type === 'clear-field-issues'
    ) return withIssueRelatedFieldIDs(event.id, previous, next)
    const source = event.type === 'replace-issues'
      ? event.source
      : event.type === 'field-value-changed'
        || event.type === 'submit-failed' || event.type === 'submit-succeeded'
        || (event.type === 'validation-started' && event.trigger === 'submit')
        ? 'server'
        : null
    if (source === null) return []
    // Each owner index lists unique IDs; merge them in previous-then-next order.
    const previousIDs = getFormFieldIDsByIssueSource(previous, source)
    const nextIDs = getFormFieldIDsByIssueSource(next, source)
    if (previousIDs.length === 0) return nextIDs
    if (nextIDs.length === 0) return previousIDs
    const ids = new Set(previousIDs)
    for (const id of nextIDs) ids.add(id)
    return ids
  }
  const notify = (event: FormEvent<ID>, previous: FormState<ID>): void => {
    revision += 1
    pendingNotifications.push({ event, previous, next: state, revision })
    if (dispatchingNotifications) return
    dispatchingNotifications = true
    try {
      for (let index = 0; index < pendingNotifications.length; index += 1) {
        const notification = pendingNotifications[index]!
        stateChangeHandler?.(notification.next)
        updateHandler?.()
        dispatchSubscriptions(formSubscribers, notification.next, notification.revision)
        if (!active) break
        const affected = affectedFieldIDs(
          notification.event,
          notification.previous,
          notification.next,
        )
        if (affected === null) {
          for (const [id, subscriptions] of fieldSubscribers) {
            dispatchSubscriptions(
              subscriptions,
              getFormField(notification.next, id),
              notification.revision,
            )
          }
          continue
        }
        for (const id of affected) {
          dispatchSubscriptions(
            fieldSubscribers.get(id),
            getFormField(notification.next, id),
            notification.revision,
          )
        }
      }
    } finally {
      pendingNotifications.length = 0
      dispatchingNotifications = false
    }
  }
  const transition = (
    event: FormEvent<ID>,
    retirePendingValidation = false,
  ): readonly FormCommand<ID>[] | null => {
    refusal = undefined
    if (!active) return null
    const result = applyFormEvent(state, event)
    if (!result.ok) { refusal = result.error; return null }
    const previous = state
    const retiredValidation = retirePendingValidation
      ? detachPendingValidationForTopologyChange()
      : null
    state = result.value.state
    try {
      if (!Object.is(previous, state)) {
        syncSummary()
        notify(event, previous)
      }
    } finally {
      retiredValidation?.abort()
    }
    return result.value.commands
  }
  const readState = (): FormState<ID> => state
  const order = createParticipantOrder(options.form, participants, (event) => transition(event))
  const field = (id: ID): FormFieldState<ID> | undefined => (
    getFormField(state, id) ?? undefined
  )
  const updateParticipant = (
    participant: FormParticipant<ID>,
    flags: { readonly touched?: boolean; readonly dirty?: boolean } = {},
  ): boolean => {
    const current = field(participant.id)
    if (current === undefined) return false
    const touched = flags.touched ?? current.touched
    const dirty = flags.dirty ?? current.dirty
    if (touched === current.touched && dirty === current.dirty) return true
    return transition({
      type: 'set-field-meta',
      id: participant.id,
      meta: { touched, dirty },
    }) !== null
  }
  const valuesEqual = (
    participant: FormParticipant<ID>,
    current: unknown,
    baseline: unknown,
  ): boolean => formParticipantValuesEqual(participant, current, baseline)
  const readValue = (participant: FormParticipant<ID>): unknown => readFormParticipantValue(participant)
  const captureParticipant = (participant: FormParticipant<ID>): unknown => {
    const value = readValue(participant)
    participantValues.set(participant.id, value)
    return value
  }
  const captureAllCurrentValues = (edited?: ReadonlyMap<ID, unknown>): void => {
    if (!active) return
    for (const participant of participants.values()) {
      const value = captureParticipant(participant)
      const baseline = edited?.has(participant.id) === true ? edited.get(participant.id) : value
      participantBaselines.set(participant.id, baseline)
      updateParticipant(participant, { dirty: !valuesEqual(participant, value, baseline) })
    }
  }
  const retirePendingResets = (): void => {
    resetGeneration += 1
    pendingResets.clear()
    resetDispatch.clear()
  }
  const reinitialize = (reinitializeOptions: FormReinitializeOptions = {}, edited?: ReadonlyMap<ID, unknown>): void => {
    if (!active) return
    retirePendingResets()
    const canceledPendingValidation = state.validation.status === 'validating'
    nativeResume = null
    waitingSubmission = null
    pendingReinitializations.clear()
    captureAllCurrentValues(edited)
    const transitionOptions = canceledPendingValidation && reinitializeOptions.preserve?.validation === true
      ? { ...reinitializeOptions, preserve: { ...reinitializeOptions.preserve, validation: false } }
      : reinitializeOptions
    transition({ type: 'reinitialize', options: transitionOptions }, true)
    const kept = [...edited?.keys() ?? []].filter((id) => participants.has(id))
    for (const id of kept) updateParticipant(participants.get(id)!, {
      dirty: !valuesEqual(participants.get(id)!, participantValues.get(id), participantBaselines.get(id)),
    })
    if (active) reinitializeHandler?.(kept)
  }
  const focusInvalid = (startId: ID): boolean => {
    const invalid = state.fields.filter((candidate) => !candidate.valid)
    const start = Math.max(0, invalid.findIndex((candidate) => candidate.id === startId))
    const ordered = [...invalid.slice(start), ...invalid.slice(0, start)]
    for (const candidate of ordered) {
      const participant = participants.get(candidate.id)
      if (participant === undefined || participant.active === false) continue
      if (participant.focus !== undefined) {
        if (participant.focus() !== false) return true
        continue
      }
      const control = participant.focusTarget
        ?? participant.semanticControl
        ?? participant.element
      const focusable = control as HTMLElement & { readonly disabled?: boolean }
      if (focusable.hidden || focusable.disabled === true) continue
      focusable.focus()
      if (focusedElementOf(focusable) === focusable) return true
    }
    return false
  }
  const announce = (issueIds: readonly StableID[]): void => {
    const all = orderedIssues(state)
    const wanted = new Set(issueIds)
    const issues = all.filter((issue) => wanted.has(issue.id))
    // A filtered list that kept every issue equals the canonical list, so the
    // summary can reuse the rendering it already holds for that list.
    syncSummary(issues.length === all.length ? all : issues)
    announceSummaryHandler?.(issues, state.submission.failure)
  }
  const announceFailure = (): void => {
    const failure = state.submission.failure
    if (failure === null) return
    syncSummary([], failure)
    announceSummaryHandler?.([], failure)
  }
  const execute = (commands: readonly FormCommand<ID>[]): void => {
    let focused = false
    for (const command of commands) {
      if (!observing && command.type !== 'reset-field') continue
      if (command.type === 'focus-field') {
        recoveringFocus = true
        try {
          focused = focusInvalid(command.id) || focused
        } finally {
          recoveringFocus = false
        }
      }
      if (command.type === 'announce-summary') {
        announce(command.issueIds)
        if (!focused && command.takesFocus && command.issueIds.length > 0 && summary !== undefined) {
          recoveringFocus = true
          try {
            summary.focus()
            focused = focusedElementOf(summary) === summary
          } finally {
            recoveringFocus = false
          }
        }
      }
      if (command.type === 'announce-submission-failure') announceFailure()
      if (command.type === 'reset-field') participants.get(command.id)?.reset?.()
    }
  }
  const finishValidation = (
    sequence: number,
    generation: number,
    trigger: FormValidationTrigger,
    intent: FormValidationIntent,
    formData: FormData,
    input: Input,
    submitter: HTMLElement | null,
    event: SubmitEvent | null,
    custom: FormValidationResult,
    schema: StandardSchemaV1.Result<Output> | null,
    includeNative: boolean,
  ): void => {
    if (!active || sequence !== validationSequence) return
    // Issues that Form refuses, such as one without a message, must not pass for none.
    const report = (source: 'native' | 'validate' | 'schema', issues: readonly FormIssue<ID>[]): void => {
      if (transition({ type: 'replace-issues', source, issues, generation }) !== null || !active || sequence !== validationSequence) return
      reportRefusal()
      const failed = source === 'schema' ? schemaException(refusal) : validationException(refusal)
      const issue = Object.freeze({ id: `${source}:form:0`, message: failed.issues![0]!.message, source })
      if (transition({ type: 'replace-issues', source, issues: [issue], generation }) === null) {
        transition({ type: 'validation-invalidated' }, true)
      }
    }
    if (intent === 'submission') report('native', includeNative ? collectNativeIssues(participants) : [])
    report('validate', mapValidationIssues(state, 'validate', custom.issues ?? []))
    if (intent === 'submission') {
      const schemaIssues = schema?.issues === undefined
        ? []
        : schema.issues.map((issue) => {
            const path = standardSchemaPath(issue.path)
            return { message: issue.message, ...(path === undefined ? {} : { path }) }
          })
      report('schema', mapValidationIssues(state, 'schema', schemaIssues))
    }
    const commands = transition({ type: 'validation-completed', trigger, intent, generation })
    if (commands === null) return
    execute(commands)
    if (intent !== 'submission') return
    const request = commands.find((command) => command.type === 'submit-requested')
    if (request === undefined || event === null || !canStartSubmission(request.generation)) return
    if (submitHandler === undefined) {
      // The event that waited for an answer is over and was prevented, so the browser gets another one.
      if (event.defaultPrevented) resumeNativeSubmission(submitter, request.generation)
      else releasedSubmission = event
      return
    }
    event.preventDefault()
    const submissionGeneration = request.generation
    const submitted = new Map(participantValues)
    try { if (transition({ type: 'submit-started', generation: submissionGeneration }) === null) return }
    catch (error) {
      failManagedSubmission(submissionGeneration, error)
      throw error
    }
    const payload: FormSubmitPayload<ID, Output> = Object.freeze({
      event,
      formData,
      values: schema !== null && schema.issues === undefined ? schema.value : input as unknown as Output,
      submitter,
      state,
      reinitialize: (reinitializeOptions = {}) => {
        if (!active || submissionGeneration !== state.submission.generation) return
        // What the application writes together with this call is not on screen yet, so a value that differs by now is
        // an edit of the person, and it was not saved.
        const edited = new Map([...submitted].filter(([id, value]) => {
          const participant = participants.get(id)
          return participant !== undefined && !valuesEqual(participant, participantValues.get(id), value)
        }))
        pendingReinitializations.set(submissionGeneration, { options: reinitializeOptions, edited })
      },
    })
    let result: FormSubmitResult<ID>
    try {
      const candidate = submitHandler(payload)
      if (isPromiseLike(candidate)) {
        void Promise.resolve(candidate).then(
          (resolved) => settleManagedSubmission(submissionGeneration, resolved),
          (error: unknown) => failManagedSubmission(submissionGeneration, error),
        )
        return
      }
      result = candidate
    } catch (error) {
      failManagedSubmission(submissionGeneration, error)
      return
    }
    settleManagedSubmission(submissionGeneration, result)
  }
  const settleManagedSubmission = (
    generation: number,
    result: FormSubmitResult<ID>,
  ): void => {
    if (!active || generation !== state.submission.generation) return
    if (typeof result === 'object' && result !== null && result.ok === false) {
      pendingReinitializations.delete(generation)
      let commands = transition({
        type: 'submit-failed',
        generation,
        failure: result.failure
          ?? (result.issues === undefined ? defaultSubmissionFailure() : null),
        issues: normalizeSubmissionIssues(result.issues ?? []),
      })
      if (commands === null && state.submission.status === 'submitting') {
        reportRefusal()
        commands = transition({
          type: 'submit-failed',
          generation,
          failure: defaultSubmissionFailure(),
        })
      }
      if (commands !== null) execute(commands)
      return
    }
    const succeeded = transition({ type: 'submit-succeeded', generation })
    if (succeeded === null) return
    const requested = pendingReinitializations.get(generation)
    pendingReinitializations.delete(generation)
    if (requested !== undefined) reinitialize(requested.options, requested.edited)
  }
  const failManagedSubmission = (generation: number, reason: unknown): void => {
    if (!active || generation !== state.submission.generation) return
    let failure: FormSubmissionFailure
    try {
      failure = submitErrorMapper?.(reason) ?? defaultSubmissionFailure()
    } catch {
      failure = defaultSubmissionFailure()
    }
    settleManagedSubmission(generation, { ok: false, failure })
  }
  const runValidation = (
    trigger: FormValidationTrigger,
    intent: FormValidationIntent,
    changedFieldID: ID | null,
    event: SubmitEvent | null = null,
    submitter: HTMLElement | null = null,
  ): void => {
    if (!active || !observing || preparingParticipants || state.submission.status === 'submitting') return
    // Only a submission settles what a control holds back: validation while a user types must leave the text alone.
    if (trigger !== 'submit') { validateValues(trigger, intent, changedFieldID, event, submitter); return }
    // A second request changes nothing about the submission whose values are checked now.
    if (waitingSubmission !== null || isSubmissionChecked()) return
    let preparation: FormPreparation<ID>
    try { preparation = prepareParticipants() }
    catch (error) {
      if (active) transition({ type: 'validation-invalidated' }, true)
      throw error
    }
    if (!active || !observing) return
    const { refused, pending } = preparation
    if (pending.length === 0) {
      validateValues(trigger, intent, changedFieldID, event, submitter, refused)
      return
    }
    const waiting = waitingSubmission = {}
    void Promise.all(pending).then((answers) => {
      if (waitingSubmission !== waiting) return
      waitingSubmission = null
      for (const [participant, answer] of answers) refuse(refused, participant, answer)
      validateValues(trigger, intent, changedFieldID, event, submitter, refused)
    }, (error: unknown) => {
      if (waitingSubmission !== waiting) return
      waitingSubmission = null
      transition({ type: 'validation-invalidated' }, true)
      throw error
    })
  }
  /** Runs a part of a validation. An error of a callback of the application must not leave the Form checking for good. */
  const guarded = (sequence: number, work: () => void): void => {
    try { work() }
    catch (error) {
      if (state.validation.status === 'validating' && sequence === validationSequence) transition({ type: 'validation-invalidated' }, true)
      throw error
    }
  }
  const reportRefusal = (): void => {
    if (refusal !== undefined) options.form.ownerDocument.defaultView?.reportError?.(new FormResultError(refusal))
  }
  const refuse = (refused: Map<ID, FormControlIssue>, participant: FormParticipant<ID>, answer: FormPreparationResult): void => {
    // A control that left while it was asked has no field that could show why the submission ended.
    if (answer === undefined || answer === true || participant.active === false || participants.get(participant.id) !== participant) return
    refused.set(participant.id, answer === false ? 'incomplete' : answer)
  }
  const validateValues = (
    trigger: FormValidationTrigger,
    intent: FormValidationIntent,
    changedFieldID: ID | null,
    event: SubmitEvent | null,
    submitter: HTMLElement | null,
    refused?: ReadonlyMap<ID, FormControlIssue>,
  ): void => {
    // The controls have settled their values for this submission, so hearing of them later is no edit that retires it.
    if (trigger === 'submit') for (const participant of [...participants.values()]) {
      if (participant.active !== false && participants.get(participant.id) === participant) takeValue(participant)
    }
    const retired = detachPendingValidationForTopologyChange()
    const sequence = validationSequence
    retired?.abort()
    if (!active || sequence !== validationSequence) return
    guarded(sequence, () => { checkValues(sequence, trigger, intent, changedFieldID, event, submitter, refused) })
  }
  const checkValues = (
    sequence: number,
    trigger: FormValidationTrigger,
    intent: FormValidationIntent,
    changedFieldID: ID | null,
    event: SubmitEvent | null,
    submitter: HTMLElement | null,
    refused?: ReadonlyMap<ID, FormControlIssue>,
  ): void => {
    const controller = new AbortController()
    validationController = controller
    const commands = transition({ type: 'validation-started', trigger, intent })
    if (commands === null) return
    if (!active || sequence !== validationSequence) return
    execute(commands)
    if (!active || sequence !== validationSequence) return
    const generation = state.validation.generation

    if (refused !== undefined && refused.size > 0) {
      // The values lack what the control refused, so neither `validate` nor `schema` has anything to say about them.
      transition({ type: 'replace-issues', source: 'native', issues: collectNativeIssues(participants, refused), generation })
      transition({ type: 'replace-issues', source: 'validate', issues: [], generation })
      transition({ type: 'replace-issues', source: 'schema', issues: [], generation })
      const completed = transition({ type: 'validation-completed', trigger, intent, generation })
      if (completed !== null) execute(completed)
      return
    }

    const formData = createNativeFormData(options.form, submitter)
    if (!active || !observing || sequence !== validationSequence) return
    const lists = listNames(options.form, participants)
    const entries: Array<{ readonly path: string; readonly value: FormDataEntryValue }> = []
    for (const [path, value] of formData.entries()) {
      // A file input without a file sends a file without a name, and that is no item of its list.
      if (typeof value === 'string' || value.name !== '' || value.size > 0 || !lists.has(path)) entries.push({ path, value })
    }
    const values = tryCreateFormValues(entries, undefined, [...lists])
    if (!values.ok) {
      if (intent === 'submission') {
        transition({
          type: 'replace-issues',
          source: 'native',
          issues: wantsNativeValidation(options.form, submitter) ? collectNativeIssues(participants) : [],
          generation,
        })
      }
      transition({
        type: 'replace-issues',
        source: 'validate',
        issues: [Object.freeze({
          id: `validate:form-values:${generation}`,
          message: 'Form values could not be constructed safely.',
          source: 'validate',
        })],
        generation,
      })
      if (intent === 'submission') {
        transition({ type: 'replace-issues', source: 'schema', issues: [], generation })
      }
      const completed = transition({ type: 'validation-completed', trigger, intent, generation })
      if (completed !== null) execute(completed)
      return
    }
    const input = values.value as Input
    const context: FormValidateContext<ID> = Object.freeze({
      trigger,
      intent,
      changedFieldID,
      signal: controller.signal,
    })
    let custom: FormValidationResult = {}
    let customPromise: PromiseLike<FormValidationResult> | null = null
    let schema: StandardSchemaV1.Result<Output> | null = null
    let schemaPromise: PromiseLike<StandardSchemaV1.Result<Output>> | null = null
    try {
      const candidate = validateOption?.(input, context) ?? {}
      if (isPromiseLike(candidate)) customPromise = candidate
      else custom = candidate
    } catch (error) {
      custom = validationException(error)
    }
    if (!active || sequence !== validationSequence) return
    if (intent === 'submission' && schemaOption !== undefined) {
      try {
        const candidate = schemaOption['~standard'].validate(input)
        if (isPromiseLike(candidate)) schemaPromise = candidate
        else schema = candidate
      } catch (error) {
        schema = schemaException(error)
      }
    }
    const includeNative = intent === 'submission'
      && wantsNativeValidation(options.form, submitter)
    if (customPromise !== null || schemaPromise !== null) {
      void Promise.all([
        customPromise === null
          ? Promise.resolve(custom).catch(validationException)
          : Promise.resolve(customPromise).catch(validationException),
        schemaPromise === null
          ? Promise.resolve(schema).catch(schemaException)
          : Promise.resolve(schemaPromise).catch(schemaException),
      ]).then(([customResult, schemaResult]) => {
        if (controller.signal.aborted) return
        guarded(sequence, () => {
          finishValidation(
            sequence,
            generation,
            trigger,
            intent,
            formData,
            input,
            submitter,
            event,
            customResult,
            schemaResult,
            includeNative,
          )
        })
      })
      return
    }
    finishValidation(
      sequence,
      generation,
      trigger,
      intent,
      formData,
      input,
      submitter,
      event,
      custom,
      schema,
      includeNative,
    )
  }
  const canStartSubmission = (generation: number): boolean => (
    active && observing && isFormSubmissionRequested(state, generation)
  )
  const resumeNativeSubmission = (submitter: HTMLElement | null, generation: number): void => {
    if (!active) return
    const token = ++nativeResumeToken
    nativeResume = { token, submitter, generation }
    try {
      const associatedForm = submitter === null
        ? null
        : nativeSubmitterForm(submitter)
      if (
        submitter !== null
        && isNativeSubmitter(submitter)
        && associatedForm === options.form
      ) {
        options.form.requestSubmit(submitter as HTMLButtonElement | HTMLInputElement)
      } else {
        options.form.requestSubmit()
      }
    } finally {
      queueMicrotask(() => {
        if (nativeResume?.token === token) nativeResume = null
      })
    }
  }
  const submit = (event: SubmitEvent): void => {
    const submitter = event.submitter && isNativeSubmitter(event.submitter) ? event.submitter : null
    if (nativeResume !== null && nativeResume.submitter === submitter) {
      const generation = nativeResume.generation
      nativeResume = null
      if (!canStartSubmission(generation)) event.preventDefault()
      return
    }
    if (event.defaultPrevented) return
    releasedSubmission = null
    try { runValidation('submit', 'submission', null, event, submitter) }
    finally { if (releasedSubmission !== event) event.preventDefault() }
  }
  /**
   * Refuses a submission with an invalid native control the way the browser does: no other listener hears of it, and the
   * browser shows its message at the first of them. The browser itself is told to leave the check to this connection,
   * because its `invalid` events do not say whether a submission or a call of `checkValidity()` caused them.
   */
  const onNativeCheck = (event: Event): void => {
    if (!active || !observing || event.target !== options.form || event.defaultPrevented) return
    const submitter = (event as SubmitEvent).submitter
    if (!wantsNativeValidation(options.form, submitter ?? null)) return
    let refuses = false
    for (const control of Array.from(options.form.elements) as HTMLElement[]) {
      if (!isNativeInvalid(control)) continue
      const participant = participantFor(control)
      if (participant?.active === false) continue
      refuses = true
      if (participant !== undefined) updateParticipant(participant, { touched: true })
    }
    if (!refuses) return
    event.preventDefault()
    event.stopImmediatePropagation()
    options.form.reportValidity()
    runValidation('submit', 'submission', null)
  }
  const participantFor = (target: EventTarget | null): FormParticipant<ID> | undefined => {
    // The form may live in another window, whose nodes are no instances of this one's `Node`.
    let node = (target as Node | null)?.nodeType === undefined ? null : target as Node | null
    while (node !== null) {
      const participant = participantTargetOwners.get(node)
      if (participant !== undefined && participants.get(participant.id) === participant) return participant
      if (node === options.form) break
      node = node.parentNode
    }
    return undefined
  }
  const isSubmissionChecked = (): boolean => state.validation.status === 'validating' && state.validation.trigger === 'submit'
  const validateAfterInteraction = (
    trigger: FormInteractionValidationTrigger,
    participant: FormParticipant<ID> | undefined,
  ): void => {
    const { revalidation } = state
    if (!(revalidation === null ? validateOn : revalidateOn).has(trigger)) return
    // The submission reads the same values. Only an edit retires it, and an edit has done so by now.
    if (isSubmissionChecked()) return
    runValidation(trigger, revalidation ?? 'interaction', participant?.id ?? null)
  }
  /** Take the present value of a control as the one the Form knows, and tell whether it is another. */
  const takeValue = (participant: FormParticipant<ID>): boolean => {
    const previous = participantValues.get(participant.id)
    const current = readValue(participant)
    if (valuesEqual(participant, current, previous)) return false
    participantValues.set(participant.id, current)
    updateParticipant(participant, { dirty: !valuesEqual(participant, current, participantBaselines.get(participant.id)) })
    transition({ type: 'field-value-changed', id: participant.id }, true)
    return true
  }
  const onValueInteraction = (event: Event): void => {
    if (!active || !observing) return
    if (handledParticipantEvents.has(event)) return
    handledParticipantEvents.add(event)
    const participant = participantFor(event.target)
    if (participant?.active === false) return
    if (participant === undefined) return
    const generation = observationGeneration
    if (event.type === 'input' || event.type === 'change') updateValue(participant, generation)
    else queueMicrotask(() => { updateValue(participant, generation) })
  }
  const updateValue = (participant: FormParticipant<ID>, generation: number): void => {
    if (!active || !observing || participant.active === false || generation !== observationGeneration || participants.get(participant.id) !== participant) return
    const sequence = validationSequence + 1
    if (takeValue(participant) && sequence === validationSequence) validateAfterInteraction('input', participant)
  }
  const onBlur = (event: Event): void => {
    if (!active || !observing) return
    if (recoveringFocus || handledParticipantEvents.has(event)) return
    handledParticipantEvents.add(event)
    const participant = participantFor(event.target)
    if (participant?.active === false) return
    const generation = observationGeneration
    // The control settles its text in its own listener and can restore the value it had, so it is read after that one.
    event.target?.addEventListener('blur', () => {
      if (!active || !observing || generation !== observationGeneration) return
      if (participant !== undefined) {
        updateValue(participant, generation)
        updateParticipant(participant, { touched: true })
      }
      validateAfterInteraction('blur', participant)
    }, { once: true })
  }
  const onSubmit = (event: Event): void => { if (active && observing) submit(event as SubmitEvent) }
  const prepareParticipants = (): FormPreparation<ID> => {
    if (preparingParticipants) throw new TypeError('Form preparation cannot recursively serialize the same form.')
    preparingParticipants = true
    const refused = new Map<ID, FormControlIssue>()
    const pending: Promise<readonly [FormParticipant<ID>, FormPreparationResult]>[] = []
    try {
      for (const participant of [...participants.values()]) {
        if (participants.get(participant.id) !== participant) continue
        const answer = participant.prepareSubmission?.()
        if (typeof answer === 'object') pending.push(Promise.resolve(answer).then((settled) => [participant, settled] as const))
        else refuse(refused, participant, answer)
      }
    } finally { preparingParticipants = false }
    return { refused, pending }
  }
  // Without a submission to delay, a value that waits for its owner is read as it stands.
  const prepareFormData = (submitter: HTMLElement | null): FormData => {
    const { refused: [refused] } = prepareParticipants()
    if (refused !== undefined) throw new TypeError(`Field ${JSON.stringify(refused[0])} holds a value it cannot submit.`)
    return createNativeFormData(options.form, submitter)
  }
  const reset = (): void => {
    if (!active || applyingReset) return
    const generation = resetGeneration
    applyingReset = true
    try {
      nativeResume = null
      waitingSubmission = null
      pendingReinitializations.clear()
      const commands = transition('reset', true)
      if (!active || generation !== resetGeneration) return
      if (commands !== null) execute(commands)
      if (!active || generation !== resetGeneration) return
      resetHandler?.()
      queueMicrotask(() => { if (generation === resetGeneration) captureAllCurrentValues() })
    } finally {
      applyingReset = false
    }
  }
  const settleReset = (event: Event): void => {
    if (pendingResets.delete(event) && !event.defaultPrevented) reset()
  }
  const resetDispatch = createResetDispatchTask(() => {
    for (const event of [...pendingResets]) settleReset(event)
  })
  const onReset = (event: Event): void => {
    if (!active || !observing || applyingReset || event.target !== options.form || event.defaultPrevented) return
    pendingResets.add(event)
    resetDispatch.schedule(event)
  }
  const resetFromConnection = (): void => {
    if (!active || applyingReset) return
    const generation = resetGeneration
    let dispatched: Event | undefined
    const capture = (event: Event): void => { if (event.target === options.form) dispatched = event }
    options.form.addEventListener('reset', capture, true)
    try {
      options.form.reset()
    } finally {
      options.form.removeEventListener('reset', capture, true)
    }
    if (dispatched === undefined || generation !== resetGeneration) return
    pendingResets.delete(dispatched)
    if (!dispatched.defaultPrevented) reset()
  }

  const bindForm = (): void => {
    preparedInputs.set(options.form, (input) => participantTargetOwners.get(input)?.prepareSubmission !== undefined)
    options.form.addEventListener('input', onValueInteraction)
    options.form.addEventListener('change', onValueInteraction)
    options.form.addEventListener('blur', onBlur, true)
    options.form.addEventListener('submit', onNativeCheck, true)
    options.form.addEventListener('submit', onSubmit)
    options.form.addEventListener('reset', onReset)
    releaseNativeValidation = takeNativeValidation(options.form)
  }
  bindForm()

  const observeParticipant = (participant: FormParticipant<ID>): void => {
    participantObservers.get(participant.id)?.()
    participantObservers.delete(participant.id)
    if (!active || !observing) return
    const targets = participantTargets(participant)
    for (const target of targets) participantTargetOwners.set(target, participant)
    const externalTargets = participant.active === false ? [] : targets.filter((target) => !options.form.contains(target))
    const roots = externalTargets.filter((target) => !externalTargets.some(
      (candidate) => candidate !== target && candidate.contains(target),
    ))
    participantObservers.set(participant.id, () => {
      for (const target of roots) {
        target.removeEventListener('input', onValueInteraction)
        target.removeEventListener('change', onValueInteraction)
        target.removeEventListener('blur', onBlur, true)
      }
      for (const target of targets) {
        if (participantTargetOwners.get(target) === participant) participantTargetOwners.delete(target)
      }
    })
    for (const target of roots) {
      target.addEventListener('input', onValueInteraction)
      target.addEventListener('change', onValueInteraction)
      target.addEventListener('blur', onBlur, true)
    }
  }

  const registerParticipant = (participant: FormParticipant<ID>): (() => void) => {
    if (!active) return () => {}
    const replacing = participants.has(participant.id)
    participantObservers.get(participant.id)?.()
    participants.set(participant.id, participant)
    const currentValue = captureParticipant(participant)
    if (!replacing || !participantBaselines.has(participant.id)) {
      participantBaselines.set(participant.id, currentValue)
    }
    observeParticipant(participant)
    participant.element.dataset['scope'] = 'form'
    participant.element.dataset['part'] = 'field'
    if (replacing) {
      const baseline = participantBaselines.get(participant.id)
      transition({
        type: 'set-field-meta',
        id: participant.id,
        meta: {
          name: readParticipantName(participant),
          dirty: !valuesEqual(participant, currentValue, baseline),
        },
      })
    } else {
      transition({
        type: 'register-field',
        field: {
          id: participant.id,
          name: readParticipantName(participant),
        },
      }, true)
    }
    order.reorder(readState, observing)
    return (): void => {
      if (participants.get(participant.id) !== participant) return
      participantObservers.get(participant.id)?.()
      participantObservers.delete(participant.id)
      participants.delete(participant.id)
      order.forget(participant.id)
      participantBaselines.delete(participant.id)
      participantValues.delete(participant.id)
      transition(
        { type: 'unregister-field', id: participant.id },
        true,
      )
    }
  }

  for (const participant of participants.values()) observeParticipant(participant)

  const createSelectorSubscription = <Value, Selected>(
    value: Value,
    selector: (value: Value) => Selected,
    listener: FormSelectionListener<Selected>,
    subscribeOptions: FormSubscribeOptions<Selected> = {},
  ): SelectorSubscription<Value> => ({
    select: selector as (value: Value) => unknown,
    listener: listener as (selected: unknown, previous: unknown) => void,
    equals: (subscribeOptions.equals ?? Object.is) as (previous: unknown, next: unknown) => boolean,
    selected: selector(value),
    active: true,
    createdRevision: revision,
  })
  const subscribeForm = <Selected>(
    selector: FormSelector<ID, Selected>,
    listener: FormSelectionListener<Selected>,
    subscribeOptions?: FormSubscribeOptions<Selected>,
  ): (() => void) => {
    if (!active) return () => {}
    const subscription = createSelectorSubscription(state, selector, listener, subscribeOptions)
    formSubscribers.add(subscription)
    return (): void => {
      if (!subscription.active) return
      subscription.active = false
      formSubscribers.delete(subscription)
    }
  }
  const subscribeField = <Selected>(
    id: ID,
    selector: FormFieldSelector<ID, Selected>,
    listener: FormSelectionListener<Selected>,
    subscribeOptions?: FormSubscribeOptions<Selected>,
  ): (() => void) => {
    if (!active) return () => {}
    const subscription = createSelectorSubscription(
      getFormField(state, id),
      selector,
      listener,
      subscribeOptions,
    )
    let channel = fieldSubscribers.get(id)
    if (channel === undefined) {
      channel = new Set()
      fieldSubscribers.set(id, channel)
    }
    channel.add(subscription)
    return (): void => {
      if (!subscription.active) return
      subscription.active = false
      channel?.delete(subscription)
      if (channel?.size === 0) fieldSubscribers.delete(id)
    }
  }

  const stopObservation = (): void => {
    observing = false; observationGeneration += 1
    retirePendingResets()
    nativeResume = null; waitingSubmission = null
    releaseNativeValidation?.(); releaseNativeValidation = undefined
    preparedInputs.delete(options.form)
    options.form.removeEventListener('input', onValueInteraction)
    options.form.removeEventListener('change', onValueInteraction)
    options.form.removeEventListener('blur', onBlur, true)
    options.form.removeEventListener('submit', onNativeCheck, true)
    options.form.removeEventListener('submit', onSubmit)
    options.form.removeEventListener('reset', onReset)
    for (const disconnect of participantObservers.values()) disconnect()
    participantObservers.clear()
    order.stop()
  }
  const suspend = (): void => {
    if (!active || !observing) return
    suspending = true
    try {
      stopObservation()
      if (state.validation.status === 'validating') transition({ type: 'validation-invalidated' }, true)
      else detachPendingValidationForTopologyChange()?.abort()
    } finally { suspending = false }
  }
  const connection: FormConnection<ID, Input, Output> = {
    get state() { return state },
    getActive: () => active && observing,
    suspend,
    resume: () => {
      if (!active || observing || suspending) return
      observing = true
      try {
        bindForm()
        for (const participant of participants.values()) observeParticipant(participant)
      } catch (error) {
        try { suspend() } catch { /* Preserve the initiating resumption failure. */ }
        throw error
      }
    },
    getSnapshot: snapshot,
    getFormData: (submitter = null) => prepareFormData(submitter),
    reconfigure,
    registerParticipant,
    refreshParticipantActivity: (id) => {
      if (!active) return false
      const participant = participants.get(id)
      if (participant === undefined) return false
      try { observeParticipant(participant) }
      catch (error) {
        try { participantObservers.get(id)?.() } finally { participantObservers.delete(id) }
        throw error
      }
      if (state.validation.status === 'validating') transition({ type: 'validation-invalidated' }, true)
      return true
    },
    refreshParticipant: (id, scope = 'all') => {
      if (!active || scope !== 'all' && scope !== 'value' && scope !== 'baseline') return false
      const participant = participants.get(id)
      if (participant === undefined) return false
      if (scope === 'all') {
        observeParticipant(participant)
        const currentField = field(id)
        const name = readParticipantName(participant)
        if (currentField?.name !== name) transition({ type: 'set-field-meta', id, meta: { name } })
      }
      const previous = participantValues.get(id)
      const current = captureParticipant(participant)
      if (scope === 'baseline') participantBaselines.set(id, current)
      const baseline = participantBaselines.get(id)
      const valueChanged = !valuesEqual(participant, current, previous)
      if (valueChanged || scope === 'baseline') {
        updateParticipant(participant, { dirty: !valuesEqual(participant, current, baseline) })
      }
      if (scope === 'all') order.reorder(readState, observing)
      if (!valueChanged) return true
      const sequence = validationSequence + 1
      transition({ type: 'field-value-changed', id }, true)
      if (preparingParticipants || sequence !== validationSequence) return true
      if (scope === 'value') validateAfterInteraction('input', participant)
      else if (state.revalidation !== null) runValidation('input', state.revalidation, id)
      return true
    },
    getField: (id) => getFormField(state, id),
    setFieldMeta: (id, meta) => transition({ type: 'set-field-meta', id, meta }) !== null,
    replaceFieldIssues: (id, source, issues) => transition({
      type: 'replace-field-issues',
      id,
      source,
      issues,
    }) !== null,
    upsertFieldIssue: (id, issue) => transition({ type: 'upsert-field-issue', id, issue }) !== null,
    removeFieldIssue: (id, issueID) => transition({ type: 'remove-field-issue', id, issueID }) !== null,
    clearFieldIssues: (id, source) => transition({
      type: 'clear-field-issues',
      id,
      ...(source === undefined ? {} : { source }),
    }) !== null,
    replaceIssues: (source, issues) => {
      if (transition({ type: 'replace-issues', source, issues }) !== null) return true
      reportRefusal()
      return false
    },
    setConfigurationBlocked: blocked => {
      if ((getFormIssuesBySource(state, 'configuration').length > 0) === blocked) return active
      return transition({ type: 'set-configuration-blocked', blocked }, true) !== null
    },
    submitStarted: () => {
      const generation = state.submission.generation
      return transition({ type: 'submit-started', generation }) === null ? null : generation
    },
    submitSucceeded: (generation) => transition({ type: 'submit-succeeded', generation }) !== null,
    submitFailed: (generation, result) => {
      const commands = transition({
        type: 'submit-failed',
        generation,
        failure: result.failure ?? null,
        issues: normalizeSubmissionIssues(result.issues ?? []),
      })
      if (commands === null) return false
      execute(commands)
      return true
    },
    reinitialize: (reinitializeOptions) => { reinitialize(reinitializeOptions) },
    reset: resetFromConnection,
    subscribeForm,
    subscribeField,
    destroy: () => {
      if (!active) return
      active = false
      stopObservation()
      pendingNotifications.length = 0
      detachPendingValidationForTopologyChange()?.abort()
      releaseSummary()
      nativeResume = null
      for (const subscription of formSubscribers) subscription.active = false
      formSubscribers.clear()
      for (const channel of fieldSubscribers.values()) {
        for (const subscription of channel) subscription.active = false
      }
      fieldSubscribers.clear()
      participants.clear()
      participantBaselines.clear()
      participantValues.clear()
      pendingReinitializations.clear()
    },
  }
  return { ok: true, value: connection }
}
