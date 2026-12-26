import {
  type FormParticipant,
  type FormConnection,
  type FormSubmitResult as DOMFormSubmitResult,
  type FormSubmitPayload as DOMFormSubmitPayload,
  createForm,
} from '@sectile/dom/form'
import {
  defineComponent,
  type PropType,
  type SlotsType,
  type VNodeChild,
  shallowRef,
  nextTick,
  onMounted,
  onBeforeUnmount,
  watch,
  provide,
  h,
  mergeProps,
} from 'vue'
import type {
  FormIssueInput,
  FormSchema,
  FormValidateHandler,
  FormInteractionValidationTrigger,
  FormSubmitHandler,
  FormSubmitErrorMapper,
  FormState,
  FormRootSlotProps,
  FormIssue,
  FormCompositionDiagnostic,
  FormSubmitResult,
  FormRootComponent,
  FormSubmitEvent,
} from './form.contracts.js'
import { provideHostActive, useHostActive, useHostID } from '../host-provider.js'
import { useNextTickTask } from '../internal/scheduled-task.js'
import {
  type FormSubmissionFailure,
  type FormIssueSource,
  type FormReinitializeOptions,
  getFormFieldIDByPath,
} from '@sectile/form/state'
import { type FormContext, formContextKey, useFormSelectorFromContext } from './form.context.js'

interface RegisteredParticipant {
  readonly participant: FormParticipant<string>
  unregister?: () => void
}

const FormRootImpl = defineComponent({
  name: 'SectileFormRoot',
  inheritAttrs: false,
  props: {
    issues: { type: Array as PropType<readonly FormIssueInput[]>, default: () => [] },
    schema: { type: Object as PropType<FormSchema>, default: undefined },
    validate: { type: Function as PropType<FormValidateHandler>, default: undefined },
    validateOn: {
      type: Array as PropType<readonly FormInteractionValidationTrigger[]>,
      default: () => [],
    },
    revalidateOn: {
      type: Array as PropType<readonly FormInteractionValidationTrigger[]>,
      default: () => ['input'],
    },
    onSubmit: { type: Function as PropType<FormSubmitHandler>, default: undefined },
    mapSubmitError: { type: Function as PropType<FormSubmitErrorMapper>, default: undefined },
  },
  emits: {
    reset: (): boolean => true,
    stateChange: (_state: FormState): boolean => true,
    diagnosticsChange: (_diagnostics: readonly FormCompositionDiagnostic[]): boolean => true,
  },
  slots: Object as SlotsType<{ default: (props: FormRootSlotProps) => VNodeChild }>,
  setup(props, { attrs, emit, expose, slots }) {
    const availability = useHostActive()
    const active = shallowRef(availability.value)
    provideHostActive(active)
    const root = shallowRef<HTMLFormElement | null>(null)
    const summary = shallowRef<HTMLElement | null>(null)
    const summaryID = `${useHostID()}-summary`
    const connection = shallowRef<FormConnection<string> | null>(null)
    const participants = new Map<string, RegisteredParticipant>()
    // A reset and a new baseline ask for the values the controls show after the render that follows them. Until then a
    // changed value belongs to that baseline and is no edit.
    let baselineGeneration = 0
    let baselineConnection: FormConnection<string> | null = null
    const baselineTask = useNextTickTask(() => {
      const target = baselineConnection
      const generation = baselineGeneration
      baselineConnection = null
      if (target === null || connection.value !== target || !active.value) return
      for (const [id, registered] of [...participants]) {
        if (connection.value !== target || !active.value || generation !== baselineGeneration) break
        if (participants.get(id) === registered && registered.participant.active !== false)
          target.refreshParticipant(id, 'baseline')
      }
    })
    const awaitBaseline = (): void => {
      baselineTask.cancel()
      const target = baselineConnection = connection.value, generation = ++baselineGeneration
      // A control can queue a microtask before its Vue render. Join that render's nextTick.
      queueMicrotask(() => { if (target !== null && generation === baselineGeneration) baselineTask.schedule() })
    }
    const forgetBaseline = (): void => { baselineGeneration += 1; baselineConnection = null; baselineTask.cancel() }
    const fieldDiagnostics = new Map<object, FormCompositionDiagnostic>()
    const fallbackMessage = shallowRef<string | null>(null)
    let summaryOwners = 0
    let diagnosticRevision = 0
    let publishedDiagnostics: readonly FormCompositionDiagnostic[] = []
    let syncConfiguredIssues = (): void => {}
    const diagnosticsTask = useNextTickTask(() => {
      const target = connection.value
      if (target === null) return
      const revision = diagnosticRevision
      const diagnostics = active.value ? [...fieldDiagnostics.values()] : []
      if (diagnostics.length === 0) fallbackMessage.value = null
      if (active.value && !target.setConfigurationBlocked(diagnostics.length > 0)) return
      if (connection.value !== target || revision !== diagnosticRevision) return
      if (diagnostics.length === publishedDiagnostics.length && diagnostics.every((value, index) => (
        sameDiagnostic(value, publishedDiagnostics[index])
      ))) return
      publishedDiagnostics = Object.freeze(diagnostics)
      emit('diagnosticsChange', publishedDiagnostics)
    })

    const register = (participant: FormParticipant<string>): (() => void) => {
      const registered: RegisteredParticipant = { participant }
      participants.set(participant.id, registered)
      if (connection.value !== null) registered.unregister = connection.value.registerParticipant(participant)
      void nextTick(syncConfiguredIssues)
      return (): void => {
        if (participants.get(participant.id) !== registered) return
        registered.unregister?.()
        participants.delete(participant.id)
        void nextTick(syncConfiguredIssues)
      }
    }
    const setFieldDiagnostic = (owner: object, diagnostic: FormCompositionDiagnostic | null): void => {
      if (diagnostic === null) {
        if (!fieldDiagnostics.delete(owner)) return
      } else {
        if (sameDiagnostic(diagnostic, fieldDiagnostics.get(owner))) return
        fieldDiagnostics.set(owner, diagnostic)
      }
      diagnosticRevision += 1
      diagnosticsTask.schedule()
    }
    const registerSummary = (): (() => void) => {
      summaryOwners += 1
      fallbackMessage.value = null
      return () => { summaryOwners -= 1 }
    }
    const submit = (
      payload: DOMFormSubmitPayload<string>,
    ): DOMFormSubmitResult<string> | PromiseLike<DOMFormSubmitResult<string>> => {
      const handler = props.onSubmit
      if (handler === undefined) return
      const target = connection.value
      if (target === null) return
      const settle = (resolved: FormSubmitResult): DOMFormSubmitResult<string> => {
        if (typeof resolved !== 'object' || resolved === null || resolved.ok !== false) {
          return { ok: true }
        }
        const issues = resolveIssueInputs(target, 'server', resolved.issues ?? [])
        const failure = resolved.failure
          ?? (issues.length === 0 ? submissionErrorFailure() : undefined)
        return {
          ok: false,
          ...(failure === undefined ? {} : { failure }),
          ...(issues.length === 0 ? {} : { issues }),
        }
      }
      let result: FormSubmitResult
      try {
        const candidate = handler(toFormSubmitEvent(payload))
        if (isPromiseLike(candidate)) {
          return Promise.resolve(candidate).then(
            settle,
            (error: unknown) => ({
              ok: false as const,
              failure: mapSubmissionError(props.mapSubmitError, error),
            }),
          )
        }
        result = candidate
      } catch (error) {
        return {
          ok: false,
          failure: mapSubmissionError(props.mapSubmitError, error),
        }
      }
      return settle(result)
    }
    // Both read the present prop, so a rule written in a template stays the same rule through the renders of its owner.
    const validate: FormValidateHandler = (values, context) => props.validate?.(values, context) ?? {}
    const schema: FormSchema = { get '~standard'() { return props.schema!['~standard'] } }
    const configuration = () => ({
      ...(summary.value === null ? {} : { summary: summary.value }),
      renderSummaryContent: false,
      manageSummaryVisibility: false,
      ...(props.schema === undefined ? {} : { schema }),
      ...(props.validate === undefined ? {} : { validate }),
      validateOn: props.validateOn,
      revalidateOn: props.revalidateOn,
      ...(props.onSubmit === undefined ? {} : { onSubmit: submit }),
      onReset: () => { awaitBaseline(); emit('reset') },
      onReinitialize: awaitBaseline,
      onAnnounceSummary: (issues: readonly FormIssue[]) => {
        if (summaryOwners === 0) {
          fallbackMessage.value = issues.find(issue => issue.source === 'configuration')?.message ?? null
        }
      },
      onStateChange: (next: FormState) => {
        emit('stateChange', next)
      },
    })
    syncConfiguredIssues = (): void => {
      const target = connection.value
      if (target === null) return
      target.replaceIssues('form', resolveIssueInputs(target, 'form', props.issues))
    }
    const mount = (): void => {
      if (root.value === null || !availability.value) return
      connection.value?.destroy()
      connection.value = createForm({
        form: root.value,
        ...configuration(),
      })
      for (const registered of participants.values()) {
        registered.unregister = connection.value.registerParticipant(registered.participant)
      }
      syncConfiguredIssues()
      diagnosticsTask.schedule()
      emit('stateChange', connection.value.state)
      active.value = connection.value.getActive()
    }
    const mountTask = useNextTickTask(mount)

    onMounted(mountTask.schedule)
    onBeforeUnmount(() => {
      forgetBaseline()
      diagnosticsTask.cancel(); fieldDiagnostics.clear()
      mountTask.cancel()
      connection.value?.destroy()
      connection.value = null
    })
    watch(availability, next => {
      if (!next) {
        forgetBaseline()
        active.value = false; mountTask.cancel(); connection.value?.suspend()
        diagnosticsTask.schedule()
      }
    }, { flush: 'sync' })
    watch(availability, next => {
      if (!next) return
      if (connection.value === null) mountTask.schedule()
      else {
        try {
          connection.value.reconfigure(configuration())
          connection.value.resume()
          active.value = connection.value.getActive()
          diagnosticsTask.schedule()
        } catch (error) {
          active.value = false
          try { connection.value.suspend() } catch { /* Preserve the initiating resumption failure. */ }
          throw error
        }
      }
    }, { flush: 'post' })
    watch([
      () => summary.value,
      () => props.schema === undefined,
      () => props.validate === undefined,
      () => props.validateOn.join(),
      () => props.revalidateOn.join(),
      () => props.onSubmit === undefined,
    ], () => {
      void nextTick(() => { if (active.value) connection.value?.reconfigure(configuration()) })
    })
    watch(() => props.issues, () => { void nextTick(syncConfiguredIssues) }, { deep: true })

    const actions = {
      submitStarted: (): number | null => connection.value?.submitStarted() ?? null,
      submitSucceeded: (generation: number): boolean => connection.value?.submitSucceeded(generation) ?? false,
      submitFailed: (
        generation: number,
        result: { readonly failure?: FormSubmissionFailure; readonly issues?: readonly FormIssue[] },
      ): boolean => connection.value?.submitFailed(generation, result) ?? false,
      replaceIssues: (source: FormIssueSource, issues: readonly FormIssue[]): boolean => connection.value?.replaceIssues(source, issues) ?? false,
      reinitialize: (options?: FormReinitializeOptions): void => connection.value?.reinitialize(options),
      reset: (): void => connection.value?.reset(),
    }
    const formContext: FormContext = {
      active,
      summary,
      summaryID,
      register,
      registerSummary,
      setFieldDiagnostic,
      connection,
      refreshValue: id => { if (baselineConnection === null) connection.value?.refreshParticipant(id, 'value') },
    }
    provide<FormContext>(formContextKey, formContext)
    const validation = useFormSelectorFromContext(
      formContext,
      () => (current) => current.validation,
    )
    const submission = useFormSelectorFromContext(
      formContext,
      () => (current) => current.submission,
    )
    const selectedState = useFormSelectorFromContext(formContext, () => (current) => current)
    const valid = useFormSelectorFromContext(formContext, () => (current) => current.valid)
    const touched = useFormSelectorFromContext(formContext, () => (current) => current.touched)
    const dirty = useFormSelectorFromContext(formContext, () => (current) => current.dirty)
    const slotProps: FormRootSlotProps = Object.freeze({
      get state() { return selectedState.value },
      get validation() { return validation.value },
      get submission() { return submission.value },
      get valid() { return valid.value },
      get touched() { return touched.value },
      get dirty() { return dirty.value },
      get submitted() { return submission.value.count > 0 },
      get submitCount() { return submission.value.count },
      ...actions,
    })
    expose(actions)

    return (): VNodeChild => {
      const content = slots['default']?.(slotProps) ?? []
      let children = content
      if (fallbackMessage.value !== null) {
        const fallback = h('div', {
          role: 'alert',
          'data-scope': 'form',
          'data-part': 'configuration-message',
        }, fallbackMessage.value)
        children = Array.isArray(content) ? [...content, fallback] : [content, fallback]
      }
      return h('form', mergeProps(attrs, {
        ref: (element: unknown) => { root.value = element as HTMLFormElement | null },
        'data-scope': 'form',
        'data-part': 'root',
        ...(!active.value ? { inert: true, 'aria-hidden': 'true' } : {}),
        'data-validation-status': validation.value.status,
        'data-submission-status': submission.value.status,
      }), children)
    }
  },
})

export const FormRoot = FormRootImpl as unknown as FormRootComponent

function sameDiagnostic(value: FormCompositionDiagnostic, previous: FormCompositionDiagnostic | undefined): boolean {
  return previous !== undefined && value.fieldID === previous.fieldID && value.code === previous.code && value.message === previous.message
}

function toFormSubmitEvent(
  payload: DOMFormSubmitPayload<string>,
): FormSubmitEvent {
  return Object.freeze({
    formData: payload.formData,
    values: payload.values,
    submitter: payload.submitter,
    state: payload.state,
    reinitialize: payload.reinitialize,
    nativeEvent: payload.event,
    get defaultPrevented() { return payload.event.defaultPrevented },
    preventDefault: () => payload.event.preventDefault(),
    stopPropagation: () => payload.event.stopPropagation(),
    stopImmediatePropagation: () => payload.event.stopImmediatePropagation(),
  })
}

function isPromiseLike(value: unknown): value is PromiseLike<FormSubmitResult> {
  return typeof value === 'object'
    && value !== null
    && 'then' in value
    && typeof value.then === 'function'
}

function resolveIssueInputs(
  target: FormConnection<string>,
  source: 'form' | 'server',
  input: readonly FormIssueInput[],
): readonly FormIssue[] {
  const state = target.getSnapshot().state
  return Object.freeze(input.map((issue, index) => {
    const owner = issue.path === undefined ? null : getFormFieldIDByPath(state, issue.path)
    const relatedFieldIds = new Set<string>()
    for (const path of issue.relatedPaths ?? []) {
      const related = getFormFieldIDByPath(state, path)
      if (related !== null && related !== owner) relatedFieldIds.add(related)
    }
    const related = Object.freeze([...relatedFieldIds])
    return Object.freeze({
      id: issue.id ?? `form-${source}-issue-${index + 1}`,
      message: issue.message,
      source,
      ...(owner === null ? {} : { fieldID: owner }),
      ...(related.length === 0 ? {} : { relatedFieldIds: related }),
    })
  }))
}

function mapSubmissionError(
  mapper: FormSubmitErrorMapper | undefined,
  reason: unknown,
): FormSubmissionFailure {
  if (mapper !== undefined) {
    try {
      const mapped = mapper(reason)
      if (mapped !== undefined) return Object.freeze({ message: mapped.message })
    } catch {
      // Mapping failures are intentionally replaced by the safe fallback below.
    }
  }
  return submissionErrorFailure()
}

function submissionErrorFailure(): FormSubmissionFailure {
  return Object.freeze({
    message: 'Form submission failed.',
  })
}
