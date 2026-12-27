import {
  inject,
  provide,
  onScopeDispose,
  shallowRef,
  watch,
  type ComputedRef,
  type ShallowRef,
} from 'vue'
import type { FormConnection, FormParticipant } from '@sectile/dom/form'
import type {
  FormFieldSelectorFunction,
  FormFieldSlotProps,
  FormFieldState,
  FormIssue,
  FormCompositionDiagnostic,
  FormSelectorFunction,
  FormState,
  FormSubscribeOptions,
} from './form.contracts.js'
import type {
  FormControlRegistration,
  FormLabelMode,
} from './control.js'
import { provideFormControlBoundary } from './control.js'
import { useHostActive } from '../host-provider.js'

export interface FormContext {
  readonly active: Readonly<ShallowRef<boolean>>
  readonly summary: ShallowRef<HTMLElement | null>
  readonly summaryID: string
  readonly register: (participant: FormParticipant<string>) => () => void
  readonly setFieldDiagnostic: (owner: object, diagnostic: FormCompositionDiagnostic | null) => void
  readonly registerSummary: () => () => void
  readonly connection: ShallowRef<FormConnection<string> | null>
  /** What the parts show before the connection exists: on the server and at the first render of the browser. */
  readonly initialState: () => FormState
  readonly initialField: (id: string) => FormFieldState | null
  /** Makes the name of a field known for `initialField`, because issues name their field by its path. */
  readonly declareField: (id: string, name: string | null) => () => void
  /** Report a value that changed without an event of its own. */
  readonly refreshValue: (id: string) => void
}

export interface FormFieldContext {
  readonly slotProps: ComputedRef<FormFieldSlotProps>
  readonly labelMode: ComputedRef<FormLabelMode>
  readonly registerControl: (registration: FormControlRegistration) => () => void
  readonly attributesFor: (
    registration: FormControlRegistration,
  ) => Readonly<Record<string, unknown>>
}

export const formContextKey = Symbol('SectileForm')
export const formFieldContextKey = Symbol('SectileFormField')

/** Independent popup content keeps its Form root and permits new explicit field owners. */
export function provideFormBoundary(): void {
  provide(formFieldContextKey, null)
  provideFormControlBoundary()
}

export const emptyFormState: FormState = Object.freeze({
  validation: Object.freeze({ generation: 0, status: 'idle', trigger: null, intent: null }),
  revalidation: null,
  submission: Object.freeze({ generation: 0, status: 'idle', count: 0, failure: null }),
  touched: false,
  dirty: false,
  valid: true,
  fields: Object.freeze([]),
  issues: Object.freeze([]),
  allIssues: Object.freeze([]),
})

export function useFormContext(part: string): FormContext {
  const context = inject<FormContext | null>(formContextKey, null)
  if (context === null) throw new TypeError(`${part} must be rendered inside FormRoot.`)
  return context
}

/**
 * The Form of a field, or a stand-in for one. A field of a page that applies each change at once has no Form: it still
 * names, describes and disables its control, and has no issues, because nothing validates it.
 */
export function useFieldFormContext(): FormContext {
  return inject<FormContext | null>(formContextKey, null) ?? {
    active: shallowRef(true),
    summary: shallowRef(null),
    summaryID: '',
    register: () => ignore,
    setFieldDiagnostic: ignore,
    registerSummary: () => ignore,
    connection: shallowRef(null),
    initialState: () => emptyFormState,
    initialField: () => null,
    declareField: () => ignore,
    refreshValue: ignore,
  }
}

function ignore(): void {}

export function useFormFieldContext(part: string): FormFieldContext {
  const context = inject<FormFieldContext | null>(formFieldContextKey, null)
  if (context === null) throw new TypeError(`${part} must be rendered inside FormField.`)
  return context
}

export function useFormSelectorFromContext<Selected>(
  context: FormContext,
  selectorSource: () => FormSelectorFunction<Selected>,
  equalsSource: () => NonNullable<FormSubscribeOptions<Selected>['equals']> = () => Object.is,
): Readonly<ShallowRef<Selected>> {
  const active = useHostActive()
  const initialSelector = selectorSource()
  const selected = shallowRef(
    initialSelector(context.connection.value?.state ?? context.initialState()),
  ) as ShallowRef<Selected>
  let unsubscribe: (() => void) | undefined
  const stop = watch(
    [context.connection, selectorSource, equalsSource, active, () => context.active.value],
    ([target, selector, equals]) => {
      unsubscribe?.()
      unsubscribe = undefined
      const next = selector(target?.state ?? context.initialState())
      if (!equals(selected.value, next)) selected.value = next
      if (target !== null && active.value && context.active.value) {
        unsubscribe = target.subscribeForm(selector, (value) => {
          selected.value = value
        }, { equals })
      }
    },
    { immediate: true, flush: 'sync' },
  )
  onScopeDispose(() => {
    unsubscribe?.()
    stop()
  })
  return selected
}

export function useFormFieldSelectorFromContext<Selected>(
  context: FormContext,
  idSource: () => string,
  selectorSource: () => FormFieldSelectorFunction<Selected>,
  equalsSource: () => NonNullable<FormSubscribeOptions<Selected>['equals']> = () => Object.is,
): Readonly<ShallowRef<Selected>> {
  const active = useHostActive()
  const initialSelector = selectorSource()
  const read = (id: string): FormFieldState | null => {
    const target = context.connection.value
    return target === null ? context.initialField(id) : target.getField(id)
  }
  const selected = shallowRef(initialSelector(read(idSource()))) as ShallowRef<Selected>
  let unsubscribe: (() => void) | undefined
  const stop = watch(
    [context.connection, idSource, selectorSource, equalsSource, active, () => context.active.value],
    ([target, id, selector, equals]) => {
      unsubscribe?.()
      unsubscribe = undefined
      const next = selector(read(id))
      if (!equals(selected.value, next)) selected.value = next
      if (target !== null && active.value && context.active.value) {
        unsubscribe = target.subscribeField(id, selector, (value) => {
          selected.value = value
        }, { equals })
      }
    },
    { immediate: true, flush: 'sync' },
  )
  onScopeDispose(() => {
    unsubscribe?.()
    stop()
  })
  return selected
}
