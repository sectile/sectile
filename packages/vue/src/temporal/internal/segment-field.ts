/** A field of a date, of a time or of both. One input shows it, whose text has parts. */
import {
  computed, defineComponent, h, inject, mergeProps, shallowRef, ssrContextKey,
  type ComponentObjectPropsOptions, type ComputedRef, type DefineSetupFnComponent, type PropType, type ShallowRef, type VNodeChild,
} from 'vue'
import type { Result } from '@sectile/core/result'
import type { RevisionSnapshot } from '@sectile/core/revision'
import type { TextEditingState } from '@sectile/core/text'
import type { FormControlMessages } from '@sectile/dom/form/messages'
import type { DraftPreparation } from '@sectile/dom/text'
import { hiddenInputSubmissionCapabilities, useFormControlFlags, useFormSubmissionProps, useNativeInputFormControl } from '../../form/control.js'
import { keepRules, ownedValue, useOwnedControl, type OwnedControl } from '../../internal/composite-control.js'
import { useConnectedElement, type ConnectedElement } from '../../internal/element-connection.js'
import type { TextStyle } from './editing-format.js'

interface SegmentFieldState<Value> { readonly value: Value | null; readonly inputState: TextEditingState }

interface SegmentFieldValues<Value> { readonly value?: Value | null }

/** What every such field is configured with. */
interface SegmentFieldConfiguration {
  readonly disabled?: boolean
  readonly readOnly?: boolean
  readonly required?: boolean
}

interface HostedField<Value, Configuration> {
  getSnapshot(): RevisionSnapshot<SegmentFieldState<Value>>
  configure(configuration: Configuration, values?: SegmentFieldValues<Value>): Result<RevisionSnapshot<SegmentFieldState<Value>>, string>
  syncControlledValues(values: SegmentFieldValues<Value>): Result<RevisionSnapshot<SegmentFieldState<Value>>, string>
}

interface SegmentFieldController<Value, Configuration> extends HostedField<Value, Configuration> {
  follow(listener: () => void): () => void
  getSubmittedText(): string
}

interface SegmentFieldConnection<Value, Configuration> extends HostedField<Value, Configuration> {
  handleEvent(event: 'cancel'): boolean
  prepareSubmission(): DraftPreparation
  focusCurrent(options?: FocusOptions): void
  disconnect(): void
}

/** How a kind of field shows itself in an input. */
export interface SegmentInputKind<Controller, Connection> {
  readonly scope: string
  readonly connect: (options: { readonly controller: Controller; readonly input: HTMLInputElement; readonly message: FormControlMessages }) => Connection
  readonly getAttributes: (controller: Controller) => Readonly<Record<string, string | undefined>>
}

export interface SegmentInput<Connection> {
  readonly input: Readonly<ShallowRef<HTMLInputElement | null>>
  readonly connected: ConnectedElement<Connection>
  /** `own` takes the place of what the field says of itself. */
  render(attrs: Readonly<Record<string, unknown>>, own?: Readonly<Record<string, unknown>>): VNodeChild
}

/**
 * The input of a field, which takes part in a form for it. `field` reads the control behind the input. The component that
 * renders the input can also be another one than the one that made the control.
 */
export function useSegmentInput<
  Value, Configuration extends SegmentFieldConfiguration,
  Controller extends SegmentFieldController<Value, Configuration>, Connection extends SegmentFieldConnection<Value, Configuration>,
>(
  { scope, connect, getAttributes }: SegmentInputKind<Controller, Connection>,
  field: () => Pick<OwnedControl<SegmentFieldState<Value>, Configuration, Controller>, 'controller' | 'configuration' | 'state' | 'reset'>,
): SegmentInput<Connection> {
  const input = shallowRef<HTMLInputElement | null>(null)
  const connected = useConnectedElement((element) => connect({
    controller: field().controller, input: element as HTMLInputElement, message: participation.message,
  }))
  const participation = useNativeInputFormControl(input, {
    prepareSubmission: () => connected.current()?.prepareSubmission(),
    reset: () => {
      connected.current()?.handleEvent('cancel')
      field().reset()
      // The browser put back the text as it was first rendered, also in the middle of a composition.
      connected.reconnect()
    },
    getValue: () => field().controller.getSubmittedText(),
  })
  const submission = participation.participating
    ? useFormSubmissionProps({ element: input, capabilities: hiddenInputSubmissionCapabilities }) : undefined
  const attributes = computed((): Readonly<Record<string, unknown>> => {
    const { controller, configuration } = field(), { disabled = false, readOnly = false, required = false } = configuration.value
    return { disabled, readonly: readOnly, required, ...getAttributes(controller) }
  })
  const renderServerValue = inject(ssrContextKey, undefined) !== undefined
  let firstText: string | undefined
  const setInput = (node: unknown): void => {
    input.value = node instanceof HTMLInputElement ? node : null
    connected.setElement(node)
  }
  return {
    input, connected,
    render: (attrs, own = {}) => {
      const text = field().state.value.inputState.snapshot.text
      return h('input', mergeProps(submission?.value ?? {}, attrs, {
        ref: setInput,
        ...attributes.value,
        // The page may ask for its value in words of its own.
        placeholder: attrs['placeholder'] ?? attributes.value['placeholder'],
        'data-scope': scope,
        'data-part': 'input',
        ...own,
        // From here on the connection writes the text.
        ...(renderServerValue ? { value: text } : { defaultValue: firstText ??= text }),
      }, participation.controlProps.value))
    },
  }
}

export interface SegmentFieldProps<Value, Policies> {
  readonly modelValue?: Value | null
  readonly defaultValue?: Value | null
  readonly policies?: Policies
  readonly disabled?: boolean
  readonly readonly?: boolean
  /** Also `required` in the policies asks for a value. */
  readonly required?: boolean
  readonly label?: string
  /** Uses the input that the browser has for this value. */
  readonly native?: boolean
}

export interface SegmentFieldKind<Value, Configuration, Controller, Connection, StyleProps extends object> extends SegmentInputKind<Controller, Connection> {
  readonly name: string
  readonly create: (options: Configuration) => Result<Controller, string>
  readonly styleProps: ComponentObjectPropsOptions<StyleProps>
  /** How the field writes its text. It is called while the component is set up. */
  readonly useStyle: (props: Readonly<StyleProps & { readonly native?: boolean }>) => ComputedRef<TextStyle<unknown>>
}

/** The rules of a field as its component was given them, with what else `own` says of it. */
export function useFieldConfiguration<Configuration>(
  props: Readonly<Partial<Record<'disabled' | 'readonly' | 'required', boolean | undefined>> & { policies?: unknown }>, own: () => object,
): ComputedRef<Configuration> {
  const flags = useFormControlFlags(props)
  const policies = computed<{ readonly required?: boolean } | undefined>((previous) => keepRules(previous, props.policies as object | undefined))
  return computed(() => {
    const { disabled, readonly, required } = flags.value
    return {
      disabled, readOnly: readonly, required: required || policies.value?.required === true,
      ...(policies.value && { policies: policies.value }),
      ...own(),
    } as Configuration
  })
}

export function createSegmentField<
  Value extends object, Policies extends object, Configuration extends SegmentFieldConfiguration & { readonly policies?: Policies },
  Controller extends SegmentFieldController<Value, Configuration>, Connection extends SegmentFieldConnection<Value, Configuration>,
  StyleProps extends object,
>(kind: SegmentFieldKind<Value, Configuration, Controller, Connection, StyleProps>): DefineSetupFnComponent<
  SegmentFieldProps<Value, Policies> & StyleProps, { 'update:modelValue': (value: Value | null) => boolean }
> {
  return defineComponent({
    name: `Sectile${kind.name}`,
    inheritAttrs: false,
    props: {
      ...kind.styleProps,
      modelValue: { type: Object as PropType<Value | null>, default: undefined },
      defaultValue: { type: Object as PropType<Value | null>, default: null },
      policies: { type: Object as PropType<Policies>, default: undefined },
      disabled: { type: Boolean, default: false },
      readonly: { type: Boolean, default: false },
      required: { type: Boolean, default: false },
      label: { type: String, default: undefined },
      native: { type: Boolean, default: false },
    },
    emits: { 'update:modelValue': (_value: Value | null): boolean => true },
    setup(given, { attrs, emit }) {
      const props = given as Readonly<SegmentFieldProps<Value, Policies> & StyleProps>
      const style = kind.useStyle(props)
      const configuration = useFieldConfiguration<Configuration>(props, () => ({
        ...(props.label === undefined ? {} : { label: props.label }),
        ...(props.native === true ? { native: true } : {}),
        ...style.value,
      }))
      const view = useSegmentInput<Value, Configuration, Controller, Connection>(kind, () => field)
      const field: OwnedControl<SegmentFieldState<Value>, Configuration, Controller> = useOwnedControl<
        SegmentFieldState<Value>, Configuration, SegmentFieldValues<Value>, Controller, Connection
      >({
        configuration,
        values: {
          value: ownedValue<SegmentFieldState<Value>, Configuration, Value | null>({
            name: [kind.name, 'modelValue'], initial: props.defaultValue ?? null, read: () => props.modelValue,
            tell: (value) => {
              emit('update:modelValue', value)
              field.awaitAnswer()
            },
          }),
        },
        create: kind.create,
        connection: view.connected.current,
      })
      return (): VNodeChild => view.render(attrs)
    },
  }) as unknown as DefineSetupFnComponent<SegmentFieldProps<Value, Policies> & StyleProps, { 'update:modelValue': (value: Value | null) => boolean }>
}
