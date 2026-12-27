import {
  defineComponent,
  type PropType,
  type SlotsType,
  type VNodeChild,
  computed,
  shallowRef,
  nextTick,
  onMounted,
  onBeforeUnmount,
  onScopeDispose,
  watch,
  provide,
  h,
  mergeProps,
} from 'vue'
import type { FormFieldPath } from '@sectile/form/path'
import { partProps } from './part.js'
import type { FormFieldSlotProps, FormFieldMetaInput, FormIssue } from './form.contracts.js'
import {
  useFieldFormContext,
  useFormFieldSelectorFromContext,
  formFieldContextKey,
  type FormFieldContext,
} from './form.context.js'
import { provideHostActive, useHostActive, useHostID } from '../host-provider.js'
import {
  safeEncodeFormFieldPath,
  resolveElement,
  applyMetadata,
  restoreMetadata,
  type AppliedMetadata,
  resolveSubmissionRegistrations,
  nativeSubmissionCapabilities,
  safeEncodeSubmissionName,
  nativeCandidates,
  createNativeFallbackRegistration,
  sameSubmissionElements,
  type NativeFallbackProblem,
} from './native.js'
import {
  type FormControlRegistration,
  type FormSubmissionRegistration,
  type FormComponentMetadata,
  type FormLabelMode,
  type FormMetadataAttribute,
  type FormFieldDefaults,
  provideFormControlFieldContext,
  formLabelModeKey,
  formSubmissionMetadata,
  visitFormComponents,
  formControlMessages,
  formControlMetadata,
} from './control.js'
import type { FormIssueSource } from '@sectile/form/state'
import type { FormParticipant, FormSubmissionElement } from '@sectile/dom/form'
import type { FormControlMessages } from '@sectile/dom/form/messages'
import { focusedElementOf } from '../internal/focus.js'
import { useNextTickTask } from '../internal/scheduled-task.js'
import { Primitive } from '../primitive.js'

export const FormField = defineComponent({
  name: 'SectileFormField',
  inheritAttrs: false,
  props: {
    id: { type: String, default: undefined },
    name: { type: [String, Array] as PropType<FormFieldPath>, default: undefined },
    form: { type: String, default: undefined },
    required: { type: Boolean, default: undefined },
    disabled: { type: Boolean, default: undefined },
    readonly: { type: Boolean, default: undefined },
    labelMode: { type: String as PropType<FormLabelMode>, default: undefined },
    messages: { type: Function as PropType<FormControlMessages>, default: undefined },
    ...partProps,
  },
  slots: Object as SlotsType<{ default: (props: FormFieldSlotProps) => VNodeChild }>,
  setup(props, { attrs, slots }) {
    const formContext = useFieldFormContext()
    const hostAvailability = useHostActive()
    const availability = computed(() => hostAvailability.value && formContext.active.value)
    const observing = shallowRef(true)
    const active = computed(() => availability.value && observing.value)
    provideHostActive(active)
    const generatedId = useHostID()
    const id = computed(() => props.id ?? `form-field-${generatedId}`)
    const nameKey = computed(() => (
      props.name === undefined ? undefined : safeEncodeFormFieldPath(props.name) ?? undefined
    ))
    const root = shallowRef<HTMLElement | null>(null)
    const controlDefaults = shallowRef<FormFieldDefaults>(Object.freeze({
      disabled: props.disabled === true, readonly: props.readonly === true, required: props.required === true,
    }))
    const controls = shallowRef<readonly FormControlRegistration[]>([])
    const declaredLabelMode = shallowRef<FormLabelMode>()
    const fallback = shallowRef<FormControlRegistration | null>(null)
    const nativeFallbackProblem = shallowRef<NativeFallbackProblem | null>(null)
    /** Nothing in the field takes a label, such as beside a button that names itself. A `<label>` would point nowhere. */
    const unlabelable = shallowRef(false)
    const diagnosticOwner = {}
    const appliedAttributes: AppliedMetadata = new Map()
    let observer: MutationObserver | undefined
    let unregister: (() => void) | undefined
    let registeredId: string | undefined
    let remountPending = false
    let disposed = false
    let activityGeneration = 0
    let observedTargets: readonly HTMLElement[] = []

    const activeRegistrations = computed(() => controls.value.filter(
      (registration) => resolveElement(registration.element) !== null,
    ))
    const activeControl = computed(() => (
      activeRegistrations.value.length === 1
        ? activeRegistrations.value[0]
        : controls.value.length === 0 ? fallback.value : null
    ))
    const labelMode = computed<FormLabelMode>(() => props.labelMode ?? activeControl.value?.labelMode ?? declaredLabelMode.value
      ?? (unlabelable.value ? 'labelledby' : 'for'))
    const semanticControl = (): HTMLElement | null => {
      const registration = activeControl.value
      if (registration === undefined || registration === null) return null
      return resolveElement(registration.semanticControl ?? registration.element)
    }
    const effectiveControlId = computed(() => (
      semanticControl()?.getAttribute('id')?.trim() || `${id.value}-control`
    ))
    onScopeDispose(formContext.declareField(id.value, nameKey.value ?? null))
    const fieldState = useFormFieldSelectorFromContext(
      formContext,
      () => id.value,
      () => (field) => field,
    )
    const fieldActions = Object.freeze({
      setMeta: (meta: FormFieldMetaInput): boolean => (
        formContext.connection.value?.setFieldMeta(id.value, meta) ?? false
      ),
      replaceIssues: (source: FormIssueSource, issues: readonly FormIssue[]): boolean => (
        formContext.connection.value?.replaceFieldIssues(id.value, source, issues) ?? false
      ),
      upsertIssue: (issue: FormIssue): boolean => (
        formContext.connection.value?.upsertFieldIssue(id.value, issue) ?? false
      ),
      removeIssue: (
        issueID: string | number,
      ): boolean => formContext.connection.value?.removeFieldIssue(id.value, issueID) ?? false,
      clearIssues: (source?: FormIssueSource): boolean => (
        formContext.connection.value?.clearFieldIssues(id.value, source) ?? false
      ),
    })
    const slotProps = computed<FormFieldSlotProps>(() => {
      const current = fieldState.value
      const descriptionID = `${id.value}-description`
      const messageID = `${id.value}-message`
      const relatedIssues = current?.relatedIssues ?? []
      const describedBy = `${descriptionID} ${messageID}${
        relatedIssues.length === 0 ? '' : ` ${formContext.summaryID}`
      }`
      const valid = current?.valid ?? true
      return Object.freeze({
        id: id.value,
        controlID: effectiveControlId.value,
        labelID: `${id.value}-label`,
        descriptionID,
        messageID,
        describedBy,
        valid,
        touched: current?.touched ?? false,
        dirty: current?.dirty ?? false,
        issues: current?.issues ?? [],
        relatedIssues,
        ...fieldActions,
      })
    })

    const attributesFor = (
      registration: FormControlRegistration,
    ): Readonly<Record<string, unknown>> => {
      const explicit = new Set(registration.explicit ?? [])
      const capabilities = registration.capabilities ?? {}
      const authored = formControlMetadata(registration)
      const required = explicit.has('required') ? authored?.['required'] === true : props.required === true
      const disabled = explicit.has('disabled') ? authored?.['disabled'] === true : props.disabled === true
      const readonly = explicit.has('readonly') ? authored?.['readonly'] === true : props.readonly === true
      const attributes: Record<string, unknown> = {}
      const assign = (attribute: FormMetadataAttribute, value: unknown): void => {
        if (!explicit.has(attribute) && value !== undefined) attributes[attribute] = value
      }
      if (capabilities.id === true) assign('id', slotProps.value.controlID)
      if (capabilities.name === true) assign('name', nameKey.value)
      if (capabilities.form === true) assign('form', props.form)
      if (capabilities.describedBy === true) {
        // A control with a description of its own joins this one to it.
        attributes['aria-describedby'] = slotProps.value.describedBy
        assign(
          'aria-errormessage',
          slotProps.value.issues.length > 0
            ? slotProps.value.messageID
            : slotProps.value.relatedIssues.length > 0
              ? formContext.summaryID
              : slotProps.value.messageID,
        )
      }
      if (capabilities.invalid === true && !slotProps.value.valid) assign('aria-invalid', 'true')
      if (capabilities.labelledBy === true && (capabilities.ownText === true || labelMode.value === 'labelledby')) {
        assign('aria-labelledby', slotProps.value.labelID)
      }
      if (capabilities.required === true && required) assign('required', true)
      else if (labelMode.value !== 'for' && required) assign('aria-required', 'true')
      if (capabilities.disabled === true && disabled) assign('disabled', true)
      else if (labelMode.value !== 'for' && disabled) assign('aria-disabled', 'true')
      if (capabilities.readonly === true && readonly) assign('readonly', true)
      else if (labelMode.value !== 'for' && readonly) assign('aria-readonly', 'true')
      if (labelMode.value !== 'for') {
        // A custom control may change its value on click or keydown without a
        // native input event. Publish it as an input interaction; targets are
        // re-observed only when that interaction actually replaced one.
        const refreshValue = (): void => {
          const generation = activityGeneration
          queueMicrotask(() => {
            if (disposed || !active.value || generation !== activityGeneration) return
            formContext.refreshValue(id.value)
            refreshParticipantTargets()
          })
        }
        attributes['onClick'] = refreshValue
        attributes['onKeydown'] = refreshValue
      }
      return Object.freeze(attributes)
    }

    const submissionAttributesFor = (submission: FormSubmissionRegistration, resolved?: FormSubmissionElement | null): Readonly<Record<string, unknown>> => {
      const element = submission.capabilities === undefined ? resolved ?? resolveElement(submission.element) : null
      const capabilities = submission.capabilities ?? (element === null ? {} : nativeSubmissionCapabilities(element))
      const attributes: Record<string, unknown> = {}
      if (capabilities.name === true && nameKey.value !== undefined) {
        const submissionName = safeEncodeSubmissionName(nameKey.value, submission.relativeName)
        if (submissionName !== null) attributes['name'] = submissionName
      }
      if (capabilities.form === true && props.form !== undefined) attributes['form'] = props.form
      if (capabilities.required === true && props.required === true) attributes['required'] = true
      if (capabilities.disabled === true && props.disabled === true) attributes['disabled'] = true
      if (capabilities.readonly === true && props.readonly === true) attributes['readonly'] = true
      return Object.freeze(attributes)
    }
    const restoreControlAttributes = (): void => { restoreMetadata(appliedAttributes) }
    const applyControlAttributes = (): void => {
      if (!active.value || disposed) return
      restoreControlAttributes()
      const registration = activeControl.value
      if (registration === undefined || registration === null) return
      const semantic = resolveElement(registration.semanticControl ?? registration.element)
      if (semantic !== null) {
        applyMetadata(semantic, attributesFor(registration), registration.explicit, appliedAttributes)
      }
      for (const submission of resolveSubmissionRegistrations(registration)) {
        const element = resolveElement(submission.element)
        if (element === null) continue
        const explicit = formSubmissionMetadata(element) ?? submission.explicit ?? registration.explicit
        applyMetadata(element, submissionAttributesFor(submission, element), explicit, appliedAttributes)
      }
    }

    const discoverNativeFallback = (): void => {
      if (!active.value || disposed) return
      if (controls.value.length > 0 || root.value === null) {
        fallback.value = null
        nativeFallbackProblem.value = null
        unlabelable.value = false
        return
      }
      const candidates = nativeCandidates(root.value)
      unlabelable.value = candidates.length === 0 && root.value.ownerDocument.getElementById(slotProps.value.controlID) === null
      const discovered = createNativeFallbackRegistration(root.value, candidates)
      nativeFallbackProblem.value = discovered.problem
      if (discovered.registration === null) {
        fallback.value = null
        return
      }
      const next = discovered.registration
      const current = fallback.value
      if (
        current !== null
        && resolveElement(current.semanticControl ?? current.element)
          === resolveElement(next.semanticControl ?? next.element)
        && sameSubmissionElements(
          resolveSubmissionRegistrations(current),
          resolveSubmissionRegistrations(next),
        )
      ) return
      fallback.value = next
    }

    const syncDiagnostic = (): void => {
      if (!active.value || disposed) return
      let problem: NativeFallbackProblem | null = null
      if (props.name !== undefined && nameKey.value === undefined) {
        problem = { code: 'invalid-field-path', message: 'FormField received an invalid field path.' }
      } else if (activeRegistrations.value.length > 1) {
        problem = { code: 'multiple-controls', message: 'FormField received multiple active controls. Register one composite control with explicit targets.' }
      } else if (controls.value.length > 0 && activeRegistrations.value.length === 0) {
        problem = { code: 'unmounted-control', message: 'FormField has no mounted control target.' }
      } else if (nativeFallbackProblem.value !== null) {
        problem = nativeFallbackProblem.value
      } else {
        const registration = activeControl.value
        if (registration !== null && registration !== undefined) {
          const invalidRelativeName = resolveSubmissionRegistrations(registration).some(
            (submission) => submission.relativeName !== undefined
              && nameKey.value !== undefined
              && safeEncodeSubmissionName(nameKey.value, submission.relativeName) === null,
          )
          if (invalidRelativeName) {
            problem = { code: 'invalid-submission-path', message: 'FormField received an invalid relative submission path.' }
          }
        }
      }
      formContext.setFieldDiagnostic(diagnosticOwner, problem === null ? null : Object.freeze({ ...problem, fieldID: id.value }))
    }

    const refreshParticipantTargets = (): void => {
      if (!active.value || disposed) return
      const registration = activeControl.value
      const next = registration === null || registration === undefined
        ? root.value === null ? [] : [root.value]
        : [
            root.value,
            resolveElement(registration.semanticControl ?? registration.element),
            resolveElement(registration.focusTarget ?? registration.element),
            resolveElement(registration.validationTarget ?? registration.element),
            ...resolveSubmissionRegistrations(registration).map(
              (submission) => resolveElement(submission.element),
            ),
          ].filter((element): element is HTMLElement => element !== null)
      if (
        next.length === observedTargets.length
        && next.every((element, index) => element === observedTargets[index])
      ) return
      observedTargets = Object.freeze([...next])
      formContext.connection.value?.refreshParticipant(id.value)
    }

    const registerControl = (registration: FormControlRegistration): (() => void) => {
      controls.value = [...controls.value, registration]
      fallback.value = null
      unlabelable.value = false
      void nextTick(() => {
        applyControlAttributes()
        syncDiagnostic()
        refreshParticipantTargets()
      })
      return (): void => {
        controls.value = controls.value.filter((candidate) => candidate !== registration)
        discoverNativeFallback()
        void nextTick(() => {
          applyControlAttributes()
          syncDiagnostic()
          refreshParticipantTargets()
        })
      }
    }

    const observe = (): void => {
      if (root.value === null || !active.value || disposed) return
      observer ??= new MutationObserver(() => {
        if (!active.value || disposed) return
        discoverNativeFallback()
        applyControlAttributes()
        syncDiagnostic()
        refreshParticipantTargets()
      })
      observer.observe(root.value, { childList: true, subtree: true })
    }
    const mount = (): void => {
      if (root.value === null || !active.value || disposed) return
      if (registeredId !== id.value) { unregister?.(); unregister = undefined; registeredId = undefined }
      discoverNativeFallback()
      observe()
      applyControlAttributes()
      const participant: FormParticipant<string> = {
        id: id.value,
        get active() { return active.value },
        get element() { return root.value as HTMLElement },
        get semanticControl() { return semanticControl() ?? root.value as HTMLElement },
        get focusTarget() {
          const registration = activeControl.value
          return registration === undefined || registration === null
            ? root.value as HTMLElement
            : resolveElement(registration.focusTarget ?? registration.semanticControl ?? registration.element)
              ?? root.value as HTMLElement
        },
        get validationTarget() {
          const registration = activeControl.value
          return registration === undefined || registration === null
            ? root.value as HTMLElement
            : resolveElement(
                registration.validationTarget
                  ?? registration.semanticControl
                  ?? registration.element,
              ) ?? root.value as HTMLElement
        },
        get submissionElements() {
          const registration = activeControl.value
          if (registration === undefined || registration === null) return []
          return resolveSubmissionRegistrations(registration)
            .map((submission) => resolveElement(submission.element))
            .filter((element): element is FormSubmissionElement => element !== null)
        },
        focus: () => {
          if (!active.value || disposed) return false
          const registration = activeControl.value
          const control = registration === undefined || registration === null ? null : correctionTarget(registration)
          control?.focus()
          return control !== null && focusedElementOf(control) === control
        },
        reset: () => activeControl.value?.reset?.(),
        get prepareSubmission() { return activeControl.value?.prepareSubmission },
        get getValue() { return activeControl.value?.getValue },
        get isValueEqual() { return activeControl.value?.isValueEqual },
        get multiple() { return activeControl.value?.multiple?.() },
        messages: (issue, details) => {
          const control = activeControl.value
          return (control ? formControlMessages(control)?.(issue, details) : '') || props.messages?.(issue, details) || ''
        },
        ...(nameKey.value === undefined ? {} : { name: nameKey.value }),
      }
      unregister = formContext.register(participant)
      registeredId = id.value; remountPending = false
      observedTargets = Object.freeze([
        participant.element,
        participant.semanticControl ?? participant.element,
        participant.focusTarget ?? participant.element,
        participant.validationTarget ?? participant.element,
        ...(participant.submissionElements ?? []),
      ])
      syncDiagnostic()
    }
    const mountTask = useNextTickTask(mount)

    onMounted(mountTask.schedule)
    onBeforeUnmount(() => {
      disposed = true; observing.value = false; activityGeneration += 1
      mountTask.cancel()
      observer?.disconnect()
      observer = undefined
      restoreControlAttributes()
      formContext.setFieldDiagnostic(diagnosticOwner, null)
      unregister?.()
      unregister = undefined
      registeredId = undefined
    })
    watch(availability, next => {
      if (next || disposed) return
      observing.value = false; activityGeneration += 1
      mountTask.cancel(); observer?.disconnect()
      formContext.setFieldDiagnostic(diagnosticOwner, null)
      if (registeredId !== undefined) formContext.connection.value?.refreshParticipantActivity(registeredId)
    }, { flush: 'sync' })
    watch(availability, next => {
      if (!next || disposed) return
      observing.value = true
      try {
        if (unregister === undefined || remountPending) mount()
        else { discoverNativeFallback(); observe(); applyControlAttributes(); syncDiagnostic(); refreshParticipantTargets() }
        if (registeredId !== undefined) formContext.connection.value?.refreshParticipantActivity(registeredId)
      } catch (error) {
        observing.value = false; activityGeneration += 1; observer?.disconnect()
        try { if (registeredId !== undefined) formContext.connection.value?.refreshParticipantActivity(registeredId) }
        catch { /* Preserve the initiating resumption failure. */ }
        throw error
      }
    }, { flush: 'post' })
    // Release inherited writers before the control patches newly authored props.
    watch(() => activeControl.value?.explicit, restoreControlAttributes, { flush: 'sync' })
    watch([id, nameKey], () => { remountPending = true; if (active.value) mountTask.schedule() })
    watch([
      activeControl,
      () => activeControl.value?.explicit,
      effectiveControlId,
      labelMode,
      nameKey,
      () => props.form,
      () => props.required,
      () => props.disabled,
      () => props.readonly,
      () => slotProps.value.valid,
    ], () => {
      const previous = controlDefaults.value
      const disabled = props.disabled === true, readonly = props.readonly === true, required = props.required === true
      if (previous.disabled !== disabled || previous.readonly !== readonly || previous.required !== required)
        controlDefaults.value = Object.freeze({ disabled, readonly, required })
      applyControlAttributes()
      syncDiagnostic()
    }, { flush: 'post' })
    provide<FormFieldContext>(formFieldContextKey, {
      slotProps,
      labelMode,
      registerControl,
      attributesFor,
    })
    provideFormControlFieldContext({ registerControl, attributesFor, submissionAttributesFor, defaults: controlDefaults,
      messages: (issue, details) => props.messages?.(issue, details) ?? '',
      refreshControl(registration, mode = 'value') {
        if (!active.value || disposed || registeredId === undefined || activeControl.value !== registration) return
        if (mode === 'value') formContext.refreshValue(registeredId)
        else formContext.connection.value?.refreshParticipant(registeredId, mode)
      },
    })
    // A native element shows the value and the attributes of its owner after the render, and says nothing about it.
    const fallbackTask = useNextTickTask(() => {
      if (!active.value || registeredId === undefined || fallback.value === null) return
      applyControlAttributes()
      formContext.refreshValue(registeredId)
    })
    const onContentUpdated = (): void => { if (fallback.value !== null) fallbackTask.schedule() }

    return (): VNodeChild => h(Primitive, mergeProps(attrs, {
      as: props.as,
      asChild: props.asChild,
      elementRef: (element: unknown) => { root.value = element as HTMLElement | null },
      'data-scope': 'form',
      'data-part': 'field',
      ...(!active.value ? { inert: true, 'aria-hidden': 'true' } : {}),
      'data-valid': slotProps.value.valid ? '' : undefined,
      'data-invalid': slotProps.value.valid ? undefined : '',
      'data-touched': slotProps.value.touched ? '' : undefined,
      'data-dirty': slotProps.value.dirty ? '' : undefined,
      onVnodeUpdated: onContentUpdated,
    }), { default: () => {
      const children = slots['default']?.(slotProps.value)
      declaredLabelMode.value = findDeclaredLabelMode(children)
      return children
    } })
  },
})

/** The target of focus after a refused submission. Of the inputs a control submits itself, the invalid one needs the correction. */
function correctionTarget(registration: FormControlRegistration): HTMLElement | null {
  const target = resolveElement(registration.focusTarget ?? registration.semanticControl ?? registration.element)
  const inputs = resolveSubmissionRegistrations(registration).map(submission => resolveElement(submission.element))
  return inputs.some(input => input === target) && inputs.find(input => input?.validity?.valid === false) || target
}

// Read only already-created VNodes. Component slots belong to their owners and
// must not be executed here; wrappers can declare the field's labelMode instead.
function findDeclaredLabelMode(children: VNodeChild): FormLabelMode | undefined {
  let result: FormLabelMode | undefined
  visitFormComponents(children, (type, props) => {
    const declared = type[formLabelModeKey] as FormComponentMetadata[typeof formLabelModeKey]
    const mode = typeof declared === 'function' ? declared(props) : declared
    if (mode === 'for' || mode === 'labelledby' || mode === 'legend') {
      if (result !== undefined) { result = undefined; return false }
      result = mode
    }
    return true
  })
  return result
}
