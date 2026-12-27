/** A field of two dates, of two times or of both. One input shows its start and one its end. */
import {
  computed, defineComponent, h, inject, mergeProps, provide, shallowRef, ssrContextKey,
  type ComponentObjectPropsOptions, type ComputedRef, type DefineSetupFnComponent, type PropType, type ShallowRef,
  type SlotsType, type VNodeChild,
} from 'vue'
import type { Result } from '@sectile/core/result'
import type { RevisionSnapshot } from '@sectile/core/revision'
import type { TextEditingState } from '@sectile/core/text'
import type { FormControlMessages } from '@sectile/dom/form/messages'
import type { DraftPreparation } from '@sectile/dom/text'
import { hiddenInputSubmissionCapabilities, useCompositeFormControl, useFormMetadataPresence, useFormSubmissionProps } from '../../form/control.js'
import { joinDescriptions } from '../../internal/descriptions.js'
import { ownedValue, useOwnedControl, type OwnedValue } from '../../internal/composite-control.js'
import { useConnectedElements, type ConnectedElements } from '../../internal/element-connection.js'
import { Primitive, type PrimitiveAs } from '../../primitive.js'
import type { TextStyle } from './editing-format.js'
import { useFieldConfiguration } from './segment-field.js'

export type RangeEndpoint = 'start' | 'end'

interface RangeFieldState<Range> {
  readonly value: Range | null
  readonly start: { readonly inputState: TextEditingState }
  readonly end: { readonly inputState: TextEditingState }
  readonly active: RangeEndpoint
}

interface RangeFieldValues<Range> {
  readonly value?: Range | null
  /** An end alone, which the field keeps itself until the other one is there too. */
  readonly startValue?: null
  readonly endValue?: null
}

interface RangeFieldConfiguration {
  readonly disabled?: boolean
  readonly readOnly?: boolean
  readonly required?: boolean
}

interface HostedRangeField<Range, Configuration> {
  getSnapshot(): RevisionSnapshot<RangeFieldState<Range>>
  getSubmittedText(endpoint: RangeEndpoint): string
  configure(configuration: Configuration, values?: RangeFieldValues<Range>): Result<RevisionSnapshot<RangeFieldState<Range>>, string>
  syncControlledValues(values: RangeFieldValues<Range>): Result<RevisionSnapshot<RangeFieldState<Range>>, string>
}

interface RangeFieldController<Range, Configuration> extends HostedRangeField<Range, Configuration> {
  follow(listener: () => void): () => void
}

interface RangeFieldConnection<Range, Configuration> extends HostedRangeField<Range, Configuration> {
  handleEvent(event: 'cancel'): boolean
  prepareSubmission(): DraftPreparation
  disconnect(): void
}

export interface RangeFieldProps<Range, Policies> {
  readonly name?: string | undefined
  readonly form?: string | undefined
  readonly modelValue?: Range | null
  readonly defaultValue?: Range | null
  readonly policies?: Policies
  readonly disabled?: boolean
  readonly readonly?: boolean
  /** Also `required` in the policies asks for a value. */
  readonly required?: boolean
  readonly startLabel?: string
  readonly endLabel?: string
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}

export interface RangeFieldSlotProps<Range> {
  readonly value: Range | null
  readonly startText: string
  readonly endText: string
  readonly active: RangeEndpoint
  readonly disabled: boolean
  readonly readonly: boolean
}

/** What a kind of field is called. The inputs find their root by it. */
export interface RangeFieldName {
  readonly name: string
  readonly scope: string
  readonly key: symbol
}

export interface RangeFieldKind<Configuration, Controller, Connection, StyleProps extends object> extends RangeFieldName {
  readonly styleProps: ComponentObjectPropsOptions<StyleProps>
  /** How the field writes its texts. It is called while the component is set up. */
  readonly useStyle: (props: Readonly<StyleProps>) => ComputedRef<TextStyle<unknown>>
  readonly create: (options: Configuration) => Result<Controller, string>
  readonly connect: (options: {
    readonly controller: Controller
    readonly startInput?: HTMLInputElement | undefined
    readonly endInput?: HTMLInputElement | undefined
    readonly message: FormControlMessages
  }) => Connection
  readonly getAttributes: (controller: Controller, endpoint: RangeEndpoint) => Readonly<Record<string, string | undefined>>
}

interface RangeFieldEnd {
  readonly input: ShallowRef<HTMLInputElement | null>
  readonly text: () => string
  /** What the field around both inputs says of this one, which goes by its own name in the group. */
  readonly fromField: ComputedRef<Readonly<Record<string, unknown>>>
  /** What the input says of itself, and whether the person is in it. */
  readonly attributes: ComputedRef<Readonly<Record<string, unknown>>>
}

type RangeFieldContext = Readonly<Record<RangeEndpoint, RangeFieldEnd>>

type RangeFieldEmits<Range> = { 'update:modelValue': (value: Range | null) => boolean }

export function createRangeFieldRoot<
  Range extends object, Policies extends object, Configuration extends RangeFieldConfiguration & { readonly policies?: Policies },
  Controller extends RangeFieldController<Range, Configuration>, Connection extends RangeFieldConnection<Range, Configuration>,
  StyleProps extends object,
>(kind: RangeFieldKind<Configuration, Controller, Connection, StyleProps>): DefineSetupFnComponent<
  RangeFieldProps<Range, Policies> & StyleProps, RangeFieldEmits<Range>, SlotsType<{ default: (props: RangeFieldSlotProps<Range>) => VNodeChild }>
> {
  type State = RangeFieldState<Range>
  return defineComponent({
    __sectileFormLabelMode: 'labelledby',
    name: `Sectile${kind.name}Root`,
    inheritAttrs: false,
    props: {
      ...kind.styleProps,
      name: { type: String as PropType<string | undefined>, default: undefined },
      form: { type: String as PropType<string | undefined>, default: undefined },
      modelValue: { type: Object as PropType<Range | null>, default: undefined },
      defaultValue: { type: Object as PropType<Range | null>, default: null },
      policies: { type: Object as PropType<Policies>, default: undefined },
      disabled: { type: Boolean, default: false },
      readonly: { type: Boolean, default: false },
      required: { type: Boolean, default: false },
      startLabel: { type: String, default: undefined },
      endLabel: { type: String, default: undefined },
      as: { type: [String, Object, Function] as PropType<PrimitiveAs>, default: 'div' },
      asChild: { type: Boolean, default: false },
    },
    emits: { 'update:modelValue': (_value: Range | null): boolean => true },
    slots: Object as SlotsType<{ default: (props: RangeFieldSlotProps<Range>) => VNodeChild }>,
    setup(given, { attrs, emit, slots }) {
      const props = given as unknown as Readonly<RangeFieldProps<Range, Policies> & StyleProps>
      const style = kind.useStyle(props)
      const root = shallowRef<HTMLElement | null>(null)
      const inputs = { start: shallowRef<HTMLInputElement | null>(null), end: shallowRef<HTMLInputElement | null>(null) }
      const shown = computed(() => {
        const startInput = inputs.start.value ?? undefined, endInput = inputs.end.value ?? undefined
        return startInput === undefined && endInput === undefined ? undefined : { startInput, endInput }
      })
      const connected: ConnectedElements<Connection> = useConnectedElements(
        () => shown.value, (elements) => kind.connect({ ...elements, controller, message: participation.message }),
      )
      const loneEnd: OwnedValue<State, Configuration, null> = {
        controlled: false, source: computed(() => undefined), hear: () => {}, take: ({ state }) => state === null ? null : undefined,
      }
      const { controller, state, configuration, awaitAnswer, reset } = useOwnedControl<
        State, Configuration, RangeFieldValues<Range>, Controller, Connection
      >({
        configuration: useFieldConfiguration<Configuration>(props, () => ({
          ...(props.startLabel === undefined ? {} : { startLabel: props.startLabel }),
          ...(props.endLabel === undefined ? {} : { endLabel: props.endLabel }),
          ...style.value,
        })),
        values: {
          value: ownedValue<State, Configuration, Range | null>({
            name: [`${kind.name}Root`, 'modelValue'], initial: props.defaultValue ?? null, read: () => props.modelValue,
            tell: (value) => {
              emit('update:modelValue', value)
              awaitAnswer()
            },
          }),
          startValue: loneEnd, endValue: loneEnd,
        },
        create: kind.create,
        connection: connected.current,
      })
      const submissions = {
        start: { element: inputs.start, relativeName: 'start', capabilities: hiddenInputSubmissionCapabilities },
        end: { element: inputs.end, relativeName: 'end', capabilities: hiddenInputSubmissionCapabilities },
      } as const
      const explicit = useFormMetadataPresence()
      const participation = useCompositeFormControl({
        root,
        focusTarget: () => inputs.start.value ?? inputs.end.value,
        submissions: [submissions.start, submissions.end],
        prepareSubmission: () => connected.current()?.prepareSubmission(),
        reset: () => {
          connected.current()?.handleEvent('cancel')
          reset()
          // The browser put back the texts as they were first rendered, also in the middle of a composition.
          connected.reconnect()
        },
        getValue: () => [controller.getSubmittedText('start'), controller.getSubmittedText('end')],
      })
      const createEnd = (endpoint: RangeEndpoint): RangeFieldEnd => {
        const inherited = useFormSubmissionProps(submissions[endpoint])
        return {
          input: inputs[endpoint],
          text: () => state.value[endpoint].inputState.snapshot.text,
          fromField: computed(() => {
            const { name, form } = props, { 'aria-describedby': describedBy, 'aria-errormessage': errorMessage } = participation.controlProps.value
            return {
              ...(describedBy === undefined ? {} : { 'aria-describedby': describedBy }),
              ...(errorMessage === undefined ? {} : { 'aria-errormessage': errorMessage }),
              ...inherited.value,
              // A name of the page has its own form; the paths of a FormField are encoded by the field.
              ...(explicit.value.includes('name') ? { name: name === undefined || name === '' ? name : `${name}.${endpoint}` } : {}),
              ...(explicit.value.includes('form') ? { form } : {}),
            }
          }),
          attributes: computed(() => {
            const { disabled = false, readOnly = false, required = false } = configuration.value
            return {
              disabled, readonly: readOnly, required, ...kind.getAttributes(controller, endpoint),
              'data-active': state.value.active === endpoint ? '' : undefined,
            }
          }),
        }
      }
      provide<RangeFieldContext>(kind.key, { start: createEnd('start'), end: createEnd('end') })
      const slotProps = computed<RangeFieldSlotProps<Range>>(() => {
        const { value, start, end, active } = state.value, { disabled = false, readOnly = false } = configuration.value
        return Object.freeze({
          value, startText: start.inputState.snapshot.text, endText: end.inputState.snapshot.text, active, disabled, readonly: readOnly,
        })
      })
      return (): VNodeChild => h(Primitive, mergeProps(attrs, participation.controlProps.value, {
        as: props.as, asChild: props.asChild,
        elementRef: (element: unknown) => { root.value = element as HTMLElement | null },
        role: 'group',
        'data-scope': kind.scope,
        'data-part': 'root',
        'data-disabled': slotProps.value.disabled ? '' : undefined,
        'data-readonly': slotProps.value.readonly ? '' : undefined,
      }), { default: () => slots['default']?.(slotProps.value) })
    },
  }) as unknown as DefineSetupFnComponent<
    RangeFieldProps<Range, Policies> & StyleProps, RangeFieldEmits<Range>, SlotsType<{ default: (props: RangeFieldSlotProps<Range>) => VNodeChild }>
  >
}

export function createRangeFieldInput({ name, scope, key }: RangeFieldName, endpoint: RangeEndpoint) {
  const component = `Sectile${name}${endpoint === 'start' ? 'Start' : 'End'}Input`
  return defineComponent({
    name: component,
    inheritAttrs: false,
    setup(_props, { attrs }) {
      const context = inject<RangeFieldContext>(key)
      if (context === undefined) throw new TypeError(`${component} must be used inside ${name}Root.`)
      const { input, text, fromField, attributes } = context[endpoint]
      const renderServerValue = inject(ssrContextKey, undefined) !== undefined
      let firstText: string | undefined
      const setInput = (node: unknown): void => { input.value = node instanceof HTMLInputElement ? node : null }
      return (): VNodeChild => h('input', mergeProps(fromField.value, attrs, {
        ref: setInput,
        'aria-describedby': joinDescriptions(attrs['aria-describedby'], fromField.value['aria-describedby']),
        ...attributes.value,
        // The page may ask for its value in words of its own.
        placeholder: attrs['placeholder'] ?? attributes.value['placeholder'],
        'data-scope': scope,
        'data-part': `${endpoint}-input`,
        // From here on the connection writes the text.
        ...(renderServerValue ? { value: text() } : { defaultValue: firstText ??= text() }),
      }))
    },
  })
}
