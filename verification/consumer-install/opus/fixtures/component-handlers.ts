import { defineComponentHandlers, defineFormHandlers, Form, useComponentEvent, type ComponentHandlers } from '@sectile/opus'
import { defineComponent } from 'vue'

const ProjectChoice = defineComponent({
  emits: {
    select: (project: string) => project.length > 0,
    'update:expanded': (expanded: boolean) => typeof expanded === 'boolean',
  },
})

declare module 'vue' {
  interface GlobalComponents {
    ProjectChoice: typeof ProjectChoice
  }
}

defineComponentHandlers('CommandPalette', {
  'update:open'(open) {
    const value: boolean = open
    return value
  },
})
// @ts-expect-error A panel overlay opens through its trigger or a controller, so it reports no open state.
defineComponentHandlers('Dialog', { 'update:open'() {} })

type CloseReason = 'escape' | 'interact-outside' | 'focus-leave' | 'close-button' | 'trigger' | 'select' | 'swipe'
  | 'anchor-hidden' | 'programmatic' | 'ancestor-closed'
defineComponentHandlers('Dialog', {
  openChangeRequest(details) {
    const reason: CloseReason | undefined = details.reason
    if (details.cancelable) details.cancel()
    return reason
  },
})
defineComponentHandlers('MenuButton', {
  openChangeRequest(details) {
    const reason: CloseReason | undefined = details.reason
    return reason
  },
})
defineComponentHandlers('ContextMenu', {
  openChangeRequest(details) {
    const reason: CloseReason | undefined = details.reason
    return reason
  },
})
defineComponentHandlers('Select', {
  openChangeRequest(details) {
    const reason: CloseReason | undefined = details.reason
    return reason
  },
})
defineComponentHandlers('CascadeSelect', {
  openChangeRequest(details) {
    const reason: CloseReason | undefined = details.reason
    return reason
  },
})
for (const choice of ['Combobox', 'TreeSelect', 'DateField', 'DateTimeRangeField', 'TimeField', 'TimeRangeField'] as const) defineComponentHandlers(choice, {
  openChangeRequest: (details) => { if (details.reason === 'focus-leave') details.cancel() },
})

const projectHandlers = {
  select(project) {
    return project.toUpperCase()
  },
  'update:expanded'(open) {
    const value: boolean = open
    return value
  },
} satisfies ComponentHandlers<typeof ProjectChoice>
const local = defineComponentHandlers(ProjectChoice, projectHandlers)
const registered = defineComponentHandlers('ProjectChoice', { select: project => project.toUpperCase() })
const result: string = local.onSelect('spring')
const registeredResult: string = registered.onSelect('summer')

defineComponentHandlers('AppButton', {
  click(event) {
    const mouse: MouseEvent = event
    return mouse.button
  },
})

const misspelled = { ...projectHandlers, selected: () => {} }
// @ts-expect-error Only public listener keys are allowed, including on objects passed by reference.
defineComponentHandlers('ProjectChoice', misspelled)
declare const conditionalHandlers: Pick<typeof projectHandlers, 'select'> | typeof misspelled
// @ts-expect-error Every branch must use public listener keys.
defineComponentHandlers('ProjectChoice', conditionalHandlers)
// @ts-expect-error Unknown component names have no public event contract.
defineComponentHandlers('MissingProjectChoice', {})
// @ts-expect-error Listener arguments come from the declared emit payload.
defineComponentHandlers(ProjectChoice, { select: (project: number) => String(project) })
// @ts-expect-error Inputs use the event name.
defineComponentHandlers(ProjectChoice, { onSelect() {} })
// @ts-expect-error Vue renderer hooks are distinct from component listeners.
defineComponentHandlers('Dialog', { vnodeMounted() {} })
// @ts-expect-error Regular component props do not belong in the listener object.
defineComponentHandlers('Dialog', { defaultOpen: true })

const NumericProjectChoice = defineComponent({ emits: { select: (project: number) => Number.isFinite(project) } })
declare const choice: typeof ProjectChoice | typeof NumericProjectChoice
defineComponentHandlers(choice, { select: project => String(project) })
// @ts-expect-error The handler must accept the event payload of either component.
defineComponentHandlers(choice, { select: (project: string) => project.toUpperCase() })
const choiceEvents = useComponentEvent(choice, 'select')
const choiceValue: string | number | undefined = choiceEvents.latest.value
choiceEvents.bindings.onSelect('spring')
choiceEvents.bindings.onSelect(1)

const quantitySchema: {
  readonly '~standard': {
    readonly version: 1
    readonly vendor: string
    readonly types?: { readonly input: { quantity: string }; readonly output: { quantity: number } }
    validate(input: unknown): { value: { quantity: number } }
  }
} = {
  '~standard': {
    version: 1,
    vendor: 'type-fixture',
    validate: input => ({ value: { quantity: Number(input) } }),
  },
}

const { schema, bindings: formListeners } = defineFormHandlers({
  schema: quantitySchema,
  async submit({ values, nativeEvent }) {
    values.quantity.toFixed()
    const submitted: SubmitEvent = nativeEvent
    // @ts-expect-error The schema converts quantity to a number.
    values.quantity.toUpperCase()
    return values.quantity > 0 ? { ok: true } : { ok: false, issues: [{ message: 'Positive quantity required' }] }
  },
  events: {
    submit(event) {
      const native: SubmitEvent = event
      return native.submitter
    },
    reset() {},
  },
})
const validationSchema: typeof quantitySchema = schema
const form: Parameters<typeof Form<{ quantity: string }, { quantity: number }>>[0] = {
  ...formListeners,
  schema,
}
const formState = useComponentEvent('Form', 'stateChange')
const submitCount: number | undefined = formState.latest.value?.submission.count
const observed = useComponentEvent('ProjectChoice', 'select')
const latest: string | undefined = observed.latest.value
observed.bindings.onSelect('spring')
// @ts-expect-error The latest value is read-only.
observed.latest.value = 'summer'

const untypedForm = defineFormHandlers({
  submit({ values }) {
    const quantity = values.quantity
    // @ts-expect-error A named field is unknown when no schema supplies an output type.
    quantity.toFixed()
  },
})
const implicitSchema: undefined = untypedForm.schema
declare const validateQuantity: boolean
const conditionalForm = defineFormHandlers({
  ...(validateQuantity ? { schema: quantitySchema } : {}),
  submit({ values: value }) {
    const notes: unknown = value.notes
    // @ts-expect-error The schema may be absent, so the field may be untransformed.
    value.quantity.toFixed()
  },
  events: {
    submit(event) {
      const native: SubmitEvent = event
      return native.submitter
    },
  },
})
const conditionalSchema: typeof quantitySchema | undefined = conditionalForm.schema
// @ts-expect-error The returned schema retains the possibility of being absent.
const guaranteedSchema: typeof quantitySchema = conditionalForm.schema
defineFormHandlers({
  schema: {
    '~standard': {
      version: 1,
      vendor: 'type-fixture',
      async validate(input: unknown) {
        return { value: { quantity: Number(input) } }
      },
    },
  },
  submit({ values, nativeEvent }) {
    const quantity: number = values.quantity
    const submitted: SubmitEvent = nativeEvent
  },
})
defineComponentHandlers('AppForm', { submit: event => event.submitter })
const native = useComponentEvent('Form', 'submit')
const lastSubmission: SubmitEvent | undefined = native.latest.value

// @ts-expect-error The submit result must match Form's sync or async result contract.
const invalidSubmit: NonNullable<typeof form.submit> = async () => 'saved'
// @ts-expect-error Options accept observation callbacks. Form props belong on the component.
useComponentEvent('Form', 'submit', { props: { schema } })
// @ts-expect-error The listener helper receives only Vue event names.
defineComponentHandlers('Form', { schema, submit() {} })
// @ts-expect-error Managed submission is configured by defineFormHandlers.
defineComponentHandlers('Form', {}, { schema, submit() {} })
// @ts-expect-error The schema is returned separately for the Form prop.
formListeners.schema
const unknownFormEvents = { reset() {}, saved() {} }
// @ts-expect-error Form only accepts its declared Vue event names.
defineFormHandlers({ events: unknownFormEvents, submit() {} })

export { conditionalForm, formListeners, local, registeredResult, result, untypedForm }
