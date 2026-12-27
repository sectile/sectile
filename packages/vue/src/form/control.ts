import {
  computed,
  getCurrentInstance,
  inject,
  onBeforeUpdate,
  onBeforeUnmount,
  onMounted,
  onUpdated,
  provide,
  shallowRef,
  Fragment,
  isVNode,
  type ComputedRef,
  type ShallowRef,
  type VNodeChild,
} from 'vue'
import type { FormPreparationResult } from '@sectile/dom/form'
import { connectNativeMessages, type FormControlMessages, type NativeMessagesConnection } from '@sectile/dom/form/messages'
import { useHostID } from '../host-provider.js'
import { joinDescriptions } from '../internal/descriptions.js'
import { useNextTickTask } from '../internal/scheduled-task.js'

export type { FormPreparationResult } from '@sectile/dom/form'

export type FormControlPathSegment = string | number
export type FormControlRelativePath = FormControlPathSegment | readonly FormControlPathSegment[]
export type FormControlSubmissionElement =
  | HTMLButtonElement
  | HTMLInputElement
  | HTMLSelectElement
  | HTMLTextAreaElement
export type FormLabelMode = 'for' | 'labelledby' | 'legend'
/** Components use this literal option key so unused initializers remain tree-shakable. */
export const formLabelModeKey = '__sectileFormLabelMode'

/**
 * Component options a FormField reads from its children's VNodes before they set up.
 * Declare them as literal options on a component definition.
 */
export interface FormComponentMetadata {
  /** How the enclosing FormField labels this control, from its props as they are written when they decide it. */
  readonly __sectileFormLabelMode?: FormLabelMode | ((props: Readonly<Record<string, unknown>>) => FormLabelMode) | undefined
  /** Which date-time picker inputs this part renders. Copy it from a Sectile part; its value is not a public format. */
  readonly __sectileSubmissionPart?: number | undefined
}

/** The metadata a wrapper spreads into its own options so FormField still reads what the wrapped part declares. */
export function inheritFormComponentMetadata(part: unknown): FormComponentMetadata {
  const source = part as FormComponentMetadata | null | undefined
  return { __sectileFormLabelMode: source?.__sectileFormLabelMode, __sectileSubmissionPart: source?.__sectileSubmissionPart }
}

/** Inspect materialized native/Fragment children without evaluating component slots. */
export function visitFormComponents(
  children: VNodeChild, visit: (component: Readonly<Record<string, unknown>>, props: Readonly<Record<string, unknown>>) => boolean | void,
): void {
  const pending = [children]
  while (pending.length > 0) {
    const child = pending.pop()
    if (Array.isArray(child)) {
      for (let index = child.length - 1; index >= 0; index--) pending.push(child[index])
    } else if (isVNode(child)) {
      const type = child.type
      if (typeof type === 'string' || type === Fragment) pending.push(child.children as VNodeChild)
      else if ((typeof type === 'object' || typeof type === 'function') && visit(type as unknown as Record<string, unknown>, child.props ?? {}) === false) return
    }
  }
}
export type FormMetadataAttribute =
  | 'id'
  | 'name'
  | 'form'
  | 'required'
  | 'disabled'
  | 'readonly'
  | 'aria-describedby'
  | 'aria-errormessage'
  | 'aria-invalid'
  | 'aria-labelledby'
  | 'aria-disabled'
  | 'aria-required'
  | 'aria-readonly'

export interface FormControlCapabilities {
  readonly id?: boolean
  readonly name?: boolean
  readonly form?: boolean
  readonly describedBy?: boolean
  readonly invalid?: boolean
  readonly labelledBy?: boolean
  /** The text of the element is part of its name, such as a chosen value. A `for` label alone would hide that text. */
  readonly ownText?: boolean
  readonly required?: boolean
  readonly disabled?: boolean
  readonly readonly?: boolean
}

export interface FormSubmissionCapabilities {
  readonly name?: boolean
  readonly form?: boolean
  readonly required?: boolean
  readonly disabled?: boolean
  readonly readonly?: boolean
}

export type FormElementSource<ElementType extends HTMLElement = HTMLElement> =
  | Readonly<ShallowRef<ElementType | null | undefined>>
  | (() => ElementType | null)

export interface FormSubmissionRegistration {
  readonly element: FormElementSource<FormControlSubmissionElement>
  readonly relativeName?: FormControlRelativePath
  readonly capabilities?: FormSubmissionCapabilities
  readonly explicit?: readonly FormMetadataAttribute[]
}

export type FormSubmissionSource =
  | readonly FormSubmissionRegistration[]
  | (() => readonly FormSubmissionRegistration[])

/**
 * Finishes what a control still holds back, such as a typed text, before a Form reads its value. `false` or an issue
 * stops the submission with a message of the control, and a promise makes it wait, for instance for the owner of a
 * controlled value.
 */
export type FormControlPreparation = () => FormPreparationResult | PromiseLike<FormPreparationResult>

export interface FormControlRegistration {
  readonly element: FormElementSource
  readonly semanticControl?: FormElementSource
  readonly focusTarget?: FormElementSource
  readonly validationTarget?: FormElementSource
  readonly submissions?: FormSubmissionSource
  readonly labelMode?: FormLabelMode
  readonly capabilities?: FormControlCapabilities
  readonly explicit?: readonly FormMetadataAttribute[]
  readonly reset?: () => void
  readonly prepareSubmission?: FormControlPreparation | undefined
  readonly getValue?: (() => unknown) | undefined
  readonly isValueEqual?: ((current: unknown, baseline: unknown) => boolean) | undefined
  /**
   * Whether the control submits any number of values under its one name. The values of the Form then hold a list for it,
   * also for one value and for none. A `<select multiple>` and a file input with `multiple` need no answer.
   */
  readonly multiple?: (() => boolean) | undefined
}

export interface FormControlParticipation {
  readonly participating: boolean
  readonly controlProps: ComputedRef<Readonly<Record<string, unknown>>>
  /**
   * The provided text of an issue the control itself finds, such as an unreadable text: the text given to the control,
   * else the text of its FormField. Empty when neither has one.
   */
  readonly message: FormControlMessages
  /** Publish accepted asynchronous control values, or their explicit reset baseline. */
  readonly refreshValue?: (mode?: 'value' | 'baseline') => void
}

export interface FormFieldDefaults {
  readonly disabled: boolean
  readonly readonly: boolean
  readonly required: boolean
}

export interface FormControlFieldContext {
  readonly registerControl: (registration: FormControlRegistration) => () => void
  readonly attributesFor: (registration: FormControlRegistration) => Readonly<Record<string, unknown>>
  readonly submissionAttributesFor: (submission: FormSubmissionRegistration) => Readonly<Record<string, unknown>>
  readonly defaults?: Readonly<ShallowRef<FormFieldDefaults>>
  readonly messages?: FormControlMessages
  readonly refreshControl?: (registration: FormControlRegistration, mode?: 'value' | 'baseline') => void
}

class FormControlValueRefresh {
  #field: FormControlFieldContext | undefined
  #registration: FormControlRegistration | undefined
  public constructor(field: FormControlFieldContext, registration: FormControlRegistration) { this.#field = field; this.#registration = registration }
  public refresh = (mode: 'value' | 'baseline' = 'value'): void => {
    if (this.#registration) this.#field?.refreshControl?.(this.#registration, mode)
  }
  public release(): void { this.#field = undefined; this.#registration = undefined }
}
const inactiveRefresh = (): void => {}

const formControlFieldContextKey = Symbol('SectileFormControlField')
const formControlOwnerKey = Symbol('SectileFormControlOwner')
const formControlResetKey = Symbol('SectileFormControlReset')
const formControlMessagesKey = Symbol('SectileFormControlMessages')
const formControlFlagsKey = Symbol('SectileFormControlFlags')
const controlMetadataKey = /* @__PURE__ */ Symbol('SectileControlMetadata')
type MetadataControlRegistration = FormControlRegistration & {
  [controlMetadataKey]?: Readonly<Record<string, unknown>> | undefined
  [formControlMessagesKey]?: FormControlMessages | undefined
}
export function formControlMetadata(registration: FormControlRegistration): Readonly<Record<string, unknown>> | undefined {
  return (registration as MetadataControlRegistration)[controlMetadataKey]
}
/** The messages a derived control provides for a registered control. */
export function formControlMessages(registration: FormControlRegistration): FormControlMessages | undefined {
  return (registration as MetadataControlRegistration)[formControlMessagesKey]
}
interface FormControlFlagsContext {
  readonly defaults: ComputedRef<FormFieldDefaults>
  readonly explicit: ComputedRef<readonly FormMetadataAttribute[]>
}
type NativeControlRegistration = FormControlRegistration & { [formControlFlagsKey]?: ComputedRef<readonly FormMetadataAttribute[]> | undefined }
const formFlagKeys = ['disabled', 'readonly', 'required'] as const
const submissionMetadataKey = /* @__PURE__ */ Symbol('SectileSubmissionMetadata')
type SubmissionMetadataElement = HTMLElement & { [submissionMetadataKey]?: Readonly<ShallowRef<readonly FormMetadataAttribute[]>> }

/** A native part owns metadata that cannot be inferred from absent DOM attributes. */
export function useFormSubmissionMetadata(owned: readonly FormMetadataAttribute[] = []): (element: FormControlSubmissionElement | null) => void {
  const explicit = useFormMetadataPresence(owned)
  let current: SubmissionMetadataElement | null = null
  const release = (): void => {
    if (current?.[submissionMetadataKey] === explicit) delete current[submissionMetadataKey]
    current = null
  }
  onBeforeUnmount(release)
  return element => {
    if (element === current) return
    release(); current = element
    if (current !== null) current[submissionMetadataKey] = explicit
  }
}

export function formSubmissionMetadata(element: HTMLElement): readonly FormMetadataAttribute[] | undefined {
  return (element as SubmissionMetadataElement)[submissionMetadataKey]?.value
}
/** What speaks for the controls below it: the control that owns them, else their field. */
type FormControlScope = symbol | FormControlFieldContext | null
interface FormControlResetContext { readonly scope: FormControlScope; readonly reset: () => void }
interface FormControlMessagesContext {
  readonly scope: FormControlScope
  readonly messages: FormControlMessages
  /** Carried here so that only a bundle that provides messages contains the connection. */
  readonly connect: (registration: FormControlRegistration, messages: FormControlMessages) => void
}

function useFormControlScope(): FormControlScope {
  return inject<symbol | false>(formControlOwnerKey, false) || inject<FormControlFieldContext | null>(formControlFieldContextKey, null)
}

function useParticipatingField(): FormControlFieldContext | null {
  return inject(formControlOwnerKey, false) ? null : inject<FormControlFieldContext | null>(formControlFieldContextKey, null)
}

// Isolate the reader from the provider's props, participants and Form controller.
function fieldDefaultsView(source: Readonly<ShallowRef<FormFieldDefaults>>): ComputedRef<FormFieldDefaults> {
  return computed(() => source.value)
}

/** Read inherited control defaults without registering another semantic control. */
export function useFormFieldDefaults(): ComputedRef<FormFieldDefaults> | undefined {
  const source = useParticipatingField()?.defaults
  return source === undefined ? undefined : fieldDefaultsView(source)
}

/** Match inherited native metadata with the controller's interaction policies. */
export function useFormControlFlags(props: Readonly<{ [Key in keyof FormFieldDefaults]?: boolean | undefined }>): ComputedRef<FormFieldDefaults> {
  const defaults = useParticipatingField()?.defaults
  const explicit = useFormMetadataPresence()
  const flags = computed<FormFieldDefaults>(previous => {
    const next = {} as { -readonly [Key in keyof FormFieldDefaults]: boolean }
    for (const key of formFlagKeys) next[key] = explicit.value.includes(key) ? props[key] === true : defaults?.value[key] ?? props[key] === true
    return previous !== undefined && formFlagKeys.every(key => previous[key] === next[key]) ? previous : Object.freeze(next)
  })
  provide<FormControlFlagsContext>(formControlFlagsKey, {
    defaults: flags,
    explicit: computed(() => formFlagKeys.filter(key => explicit.value.includes(key))),
  })
  return flags
}

/** A derived control decorates its inner owner's registration, not a second control. */
export function provideFormControlReset(reset: () => void): void {
  provide<FormControlResetContext>(formControlResetKey, { scope: useFormControlScope(), reset })
}

/**
 * Give the control below the text of its native constraints, such as a missing value. The text appears in the message
 * of its FormField, or in the bubble of the browser outside one. It is read when an issue is reported, so it can
 * follow a language that changes. An empty text leaves the issue to the FormField, then to the browser.
 */
export function provideFormControlMessages(messages: FormControlMessages): void {
  provide<FormControlMessagesContext>(formControlMessagesKey, {
    scope: useFormControlScope(), messages, connect: useNativeFormMessages,
  })
}

/** Show the messages of a control no FormField registered, which only the browser validates. */
function useNativeFormMessages(registration: FormControlRegistration, messages: FormControlMessages): void {
  const instance = getCurrentInstance()
  let connection: NativeMessagesConnection | undefined
  onMounted(() => {
    const root = (instance!.vnode.el as Partial<Node> | null)?.getRootNode?.()
    if (root) connection = connectNativeMessages({
      root, messages,
      owns: element => submissionParts(registration).some(source => (typeof source === 'function' ? source() : source.value) === element),
    })
  })
  onUpdated(() => connection?.refresh())
  onBeforeUnmount(() => connection?.disconnect())
}

function submissionParts({ submissions = [], element, validationTarget = element }: FormControlRegistration): readonly FormElementSource[] {
  return [validationTarget, ...(typeof submissions === 'function' ? submissions() : submissions).map(part => part.element), element]
}

/**
 * Answer a native reset for a control no FormField registered, parts of another control included. The browser puts
 * back only its own inputs, so without this the control would keep a value the form no longer shows, or lose one.
 */
function useNativeFormReset(registration: FormControlRegistration, reset: () => void): void {
  const instance = getCurrentInstance()
  const rendered = (): Partial<Node> | null => instance!.vnode.el as Partial<Node> | null
  let root: Node | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  const listen = (event: Event): void => {
    if (event.target !== controlForm(registration, rendered())) return
    clearTimeout(timer)
    // Later listeners may still cancel the reset, and the browser applies it after all of them.
    timer = setTimeout(() => {
      if (!event.defaultPrevented) reset()
    })
  }
  onMounted(() => {
    // A reset event does not leave the shadow tree of its form. A renderer without a DOM has no native form.
    root = rendered()?.getRootNode?.()
    root?.addEventListener('reset', listen, true)
  })
  onBeforeUnmount(() => {
    root?.removeEventListener('reset', listen, true)
    clearTimeout(timer)
  })
}

/** The form a control submits to, or the one around it while it renders nothing to submit. */
function controlForm({ submissions = [], element }: FormControlRegistration, rendered: Partial<Node> | null): unknown {
  for (const part of [...typeof submissions === 'function' ? submissions() : submissions, { element }]) {
    const node = typeof part.element === 'function' ? part.element() : part.element.value
    if (node) return 'form' in node ? node.form : node.closest('form')
  }
  // A fragment starts at a text node, which has no `closest` of its own.
  return rendered?.parentElement?.closest('form')
}

export function provideFormControlFieldContext(context: FormControlFieldContext): void {
  provide(formControlFieldContextKey, context)
  provide(formControlOwnerKey, false)
  provide(formControlFlagsKey, null)
}

/** Project an existing composite owner's native submission; never register another control. */
export function useFormSubmissionProps(
  submission: FormSubmissionRegistration,
  props?: Readonly<Partial<Record<'name' | 'form' | 'required' | 'disabled' | 'readonly', unknown>>>,
): ComputedRef<Readonly<Record<string, unknown>>> {
  const project = useFormSubmissionProjection(props)
  return computed(() => project(submission))
}

/** Project indexed submissions at render time without adding a Form dependency to controls. */
export function useFormSubmissionProjection(
  props?: Readonly<Partial<Record<'name' | 'form' | 'required' | 'disabled' | 'readonly', unknown>>>,
): (submission: FormSubmissionRegistration) => Readonly<Record<string, unknown>> {
  const project = useSubmissionDefaultsProjection()
  const explicit = props === undefined ? undefined : useFormMetadataPresence()
  return submission => {
    const attributes = project(submission)
    if (props !== undefined) for (const key of ['name', 'form', 'required', 'disabled', 'readonly'] as const) {
      if (submission.capabilities?.[key] === true && (explicit!.value.includes(key) || attributes[key] === undefined)) attributes[key] = props[key]
    }
    return attributes
  }
}

/** Field-only projection for composite parts that own their interaction policies. */
export function useFormSubmissionDefaults(submission: FormSubmissionRegistration): ComputedRef<Readonly<Record<string, unknown>>> {
  const field = useParticipatingField()
  return computed(() => field?.submissionAttributesFor(submission) ?? {})
}

function useSubmissionDefaultsProjection(): (submission: FormSubmissionRegistration) => Record<string, unknown> {
  const field = useParticipatingField()
  const scoped = inject<FormControlFlagsContext | null>(formControlFlagsKey, null)
  return submission => {
    const inherited = { ...field?.submissionAttributesFor(submission) }
    if (field !== null && scoped !== null) for (const key of formFlagKeys) {
      if (submission.capabilities?.[key] === true && scoped.explicit.value.includes(key)) inherited[key] = scoped.defaults.value[key]
    }
    return inherited
  }
}

/** Preserve authored undefined separately from an absent native metadata attribute. */
export function useFormMetadataPresence(fixedExplicit: readonly FormMetadataAttribute[] = []): Readonly<ShallowRef<readonly FormMetadataAttribute[]>> {
  const instance = getCurrentInstance()
  const fixed = [...fixedExplicit]
  const authored = metadataAttributes.map(attribute => hasMetadataAttribute(instance?.vnode.props ?? null, attribute))
  const collectExplicit = (): readonly FormMetadataAttribute[] => Object.freeze([
    ...new Set([
      ...fixed,
      ...metadataAttributes.filter((_attribute, index) => authored[index]),
    ]),
  ])
  const explicit = shallowRef(collectExplicit())
  onBeforeUpdate(() => {
    let changed = false
    for (let index = 0; index < metadataAttributes.length; index++) {
      const next = hasMetadataAttribute(instance?.vnode.props ?? null, metadataAttributes[index]!)
      if (next !== authored[index]) { authored[index] = next; changed = true }
    }
    if (changed) explicit.value = collectExplicit()
  })
  return explicit
}

export function useFormControl(registration: FormControlRegistration): FormControlParticipation {
  const field = useParticipatingField()
  const derived = inject<FormControlResetContext | null>(formControlResetKey, null)
  // It decorates this control, not the ones shown inside it, which can sit in a form of their own.
  provide(formControlResetKey, null)
  const provided = inject<FormControlMessagesContext | null>(formControlMessagesKey, null)
  provide(formControlMessagesKey, null)
  // A derived control above an owner decorates that owner, not its parts.
  const scope = useFormControlScope()
  const reset = derived?.scope === scope
    ? () => { derived.reset(); registration.reset?.() } : registration.reset
  const messages = provided?.scope === scope ? provided.messages : undefined
  const message: FormControlMessages = (issue, details) => messages?.(issue, details) || field?.messages?.(issue, details) || ''
  if (field === null) {
    if (reset) useNativeFormReset(registration, reset)
    if (messages) provided!.connect(registration, messages)
    return Object.freeze({
      participating: false, message, controlProps: computed<Readonly<Record<string, unknown>>>(() => Object.freeze({})),
    })
  }
  const explicit = useFormMetadataPresence(registration.explicit)
  const scoped = (registration as NativeControlRegistration)[formControlFlagsKey]
  const combinedExplicit = scoped === undefined ? explicit : computed(() => [...new Set([...scoped.value, ...explicit.value])])
  const normalized = { ...registration, [controlMetadataKey]: getCurrentInstance()?.props, [formControlMessagesKey]: messages, get explicit() { return combinedExplicit.value } }
  if (reset) normalized.reset = reset
  Object.freeze(normalized)
  const instance = getCurrentInstance(), own = shallowRef(ownDescription(instance?.vnode.props))
  onBeforeUpdate(() => { own.value = ownDescription(instance?.vnode.props) })
  const controlProps = computed<Readonly<Record<string, unknown>>>(() => {
    const attributes = field.attributesFor(normalized), said = attributes['aria-describedby']
    return own.value === undefined || said === undefined ? attributes
      : Object.freeze({ ...attributes, 'aria-describedby': joinDescriptions(own.value, said) })
  })
  let unregister: (() => void) | undefined
  let refresher: FormControlValueRefresh | undefined, disposed = false
  // A value its owner changed has no event of its own. Every part of the control shows it once the render is over.
  const valueTask = useNextTickTask(() => { field.refreshControl?.(normalized) })
  onUpdated(valueTask.schedule)
  onMounted(() => { unregister = field.registerControl(normalized) })
  onBeforeUnmount(() => { disposed = true; try { unregister?.() } finally { unregister = undefined; refresher?.release() } })
  return Object.freeze({ participating: true, message, controlProps, get refreshValue() {
    if (disposed) return inactiveRefresh
    refresher ??= new FormControlValueRefresh(field, normalized)
    return refresher.refresh
  } })
}

/** Names an element by the label of its field and by its own text, such as the chosen value. */
export function namedWithText(attributes: Readonly<Record<string, unknown>>, id: unknown): Readonly<Record<string, unknown>> {
  const label = attributes['aria-labelledby']
  return label === undefined || id === undefined ? attributes : { ...attributes, id, 'aria-labelledby': `${label} ${id}` }
}

const standIn = /* @__PURE__ */ Object.freeze({
  element: () => null,
  capabilities: /* @__PURE__ */ Object.freeze({ describedBy: true, invalid: true, labelledBy: true, ownText: true }),
}) satisfies FormControlRegistration

/**
 * Adds what the field says to an element that takes the focus in place of its control, such as the preview of an
 * Editable or the button of a file input. It is no second control. A name and a description of its own stay with it.
 */
export function useFormControlStandIn(): (attrs: Readonly<Record<string, unknown>>) => Readonly<Record<string, unknown>> {
  const field = useParticipatingField(), id = useHostID()
  if (field === null) return attrs => attrs
  return attrs => {
    const said = field.attributesFor(standIn)
    return {
      ...said, ...attrs, id: attrs['id'] ?? id,
      'aria-invalid': attrs['aria-invalid'] ?? said['aria-invalid'],
      'aria-labelledby': `${said['aria-labelledby']} ${attrs['aria-labelledby'] ?? attrs['id'] ?? id}`,
      'aria-describedby': joinDescriptions(attrs['aria-describedby'], said['aria-describedby']),
    }
  }
}

export const nativeInputControlCapabilities = Object.freeze({
  id: true,
  name: true,
  form: true,
  describedBy: true,
  invalid: true,
  required: true,
  disabled: true,
  readonly: true,
}) satisfies FormControlCapabilities

export const compositeControlCapabilities = Object.freeze({
  id: true,
  describedBy: true,
  invalid: true,
  labelledBy: true,
}) satisfies FormControlCapabilities

export const hiddenInputSubmissionCapabilities = Object.freeze({
  name: true,
  form: true,
  required: true,
  disabled: true,
}) satisfies FormSubmissionCapabilities

export const hiddenSelectSubmissionCapabilities = hiddenInputSubmissionCapabilities

export const hiddenValueSubmissionCapabilities = Object.freeze({
  name: true,
  form: true,
  disabled: true,
}) satisfies FormSubmissionCapabilities

export function useNativeInputFormControl(
  element: Readonly<ShallowRef<HTMLInputElement | HTMLTextAreaElement | null | undefined>>,
  options: {
    readonly reset?: () => void
    readonly prepareSubmission?: FormControlPreparation
    readonly getValue?: () => unknown
    readonly isValueEqual?: (current: unknown, baseline: unknown) => boolean
  } = {},
): FormControlParticipation {
  const registration: NativeControlRegistration = {
    [formControlFlagsKey]: inject<FormControlFlagsContext | null>(formControlFlagsKey, null)?.explicit,
    element: element as FormElementSource<HTMLInputElement>,
    semanticControl: element as FormElementSource<HTMLInputElement>,
    focusTarget: element as FormElementSource<HTMLInputElement>,
    validationTarget: element as FormElementSource<HTMLInputElement>,
    labelMode: 'for',
    capabilities: nativeInputControlCapabilities,
  }
  return useFormControl(withFormCallbacks(registration, options))
}

export function useCompositeFormControl(options: {
  readonly root: FormElementSource
  readonly focusTarget?: FormElementSource
  readonly validationTarget?: FormElementSource
  readonly submissions?: FormSubmissionSource
  readonly labelMode?: FormLabelMode
  readonly reset?: () => void
  readonly prepareSubmission?: FormControlPreparation
  readonly getValue?: () => unknown
  readonly isValueEqual?: (current: unknown, baseline: unknown) => boolean
  readonly multiple?: () => boolean
}): FormControlParticipation {
  return useFormControl(withFormCallbacks({
    element: options.root,
    semanticControl: options.root,
    focusTarget: options.focusTarget ?? options.root,
    validationTarget: options.validationTarget ?? options.root,
    labelMode: options.labelMode ?? 'labelledby',
    capabilities: compositeControlCapabilities,
    ...(options.submissions === undefined ? {} : { submissions: options.submissions }),
  }, options))
}

const formCallbackKeys = ['reset', 'prepareSubmission', 'getValue', 'isValueEqual', 'multiple'] as const

function withFormCallbacks(
  registration: FormControlRegistration,
  options: Pick<FormControlRegistration, typeof formCallbackKeys[number]>,
): FormControlRegistration {
  const target = registration as unknown as Record<string, unknown>
  for (const key of formCallbackKeys) {
    const callback = options[key]
    if (callback !== undefined) target[key] = callback
  }
  return registration
}

export function provideFormControlOwner(): void {
  provide(formControlOwnerKey, Symbol())
}

/** An independent surface retains its Form root, while explicit fields establish fresh participation. */
export function provideFormControlBoundary(): void {
  provide(formControlFieldContextKey, null)
  provide(formControlOwnerKey, false)
  provide(formControlFlagsKey, null)
  provide(formControlResetKey, null)
  provide(formControlMessagesKey, null)
}

const metadataAliases: Readonly<Record<FormMetadataAttribute, string>> = {
  id: 'id', name: 'name', form: 'form', required: 'required', disabled: 'disabled',
  readonly: 'readOnly',
  'aria-describedby': 'ariaDescribedby',
  'aria-errormessage': 'ariaErrormessage',
  'aria-invalid': 'ariaInvalid',
  'aria-labelledby': 'ariaLabelledby',
  'aria-disabled': 'ariaDisabled',
  'aria-required': 'ariaRequired',
  'aria-readonly': 'ariaReadonly',
}
const metadataAttributes = Object.keys(metadataAliases) as FormMetadataAttribute[]

const ownDescription = (props: Readonly<Record<string, unknown>> | null | undefined): unknown =>
  props?.['aria-describedby'] ?? props?.[metadataAliases['aria-describedby']]

function hasMetadataAttribute(
  vnodeProps: Readonly<Record<string, unknown>> | null,
  attribute: FormMetadataAttribute,
): boolean {
  return vnodeProps !== null && (Object.hasOwn(vnodeProps, attribute) || Object.hasOwn(vnodeProps, metadataAliases[attribute]))
}
