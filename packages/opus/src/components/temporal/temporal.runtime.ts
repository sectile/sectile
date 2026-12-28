import { computed, defineComponent, h, mergeProps, shallowRef, watch, type Component, type PropType } from 'vue'
import type { LayerCloseReason } from '@sectile/vue/dialog'
import { omitComponentListeners } from '../../component.events'
import { forwardRequestClose, type OverlayListeners } from '../overlay/overlay.events'
import { withCalendarDayLabel } from './calendar-day'
import { TemporalProvider, useTemporalEditingFormatter } from '@sectile/vue/temporal/temporal-provider'
import { provideFormBoundary, provideFormControlReset, useFormFieldDefaults } from '@sectile/vue/form-boundary'
import { PopoverPortal, PopoverRoot, PopoverTrigger } from '@sectile/vue/popover'
import { CalendarContent, CalendarInput, CalendarRoot } from '@sectile/vue/temporal/calendar'
import { WeekCalendarContent, WeekCalendarInput, WeekCalendarRoot } from '@sectile/vue/temporal/week-calendar'
import { WeekRangeCalendarContent, WeekRangeCalendarEndInput, WeekRangeCalendarRoot, WeekRangeCalendarStartInput } from '@sectile/vue/temporal/week-range-calendar'
import { DatePickerRoot, DatePickerAnchor, DatePickerContent, DatePickerInput } from '@sectile/vue/temporal/date-picker'
import {
  DateTimePickerRoot, DateTimePickerAnchor, DateTimePickerDateTimeInput, DateTimePickerDateInput, DateTimePickerTimeInput,
  DateTimePickerTimeChoices, type DateTimeTimeChoicesSlotProps,
} from '@sectile/vue/temporal/date-time-picker'
import {
  DateTimeRangePickerRoot, DateTimeRangePickerAnchor,
  DateTimeRangePickerStartDateInput, DateTimeRangePickerEndDateInput,
  DateTimeRangePickerStartTimeInput, DateTimeRangePickerEndTimeInput,
  DateTimeRangePickerStartDateTimeInput, DateTimeRangePickerEndDateTimeInput,
  DateTimeRangePickerContent, DateTimeRangePickerGrid, DateTimeRangePickerCell, DateTimeRangePickerMonthCell, DateTimeRangePickerTimeChoices,
} from '@sectile/vue/temporal/date-time-range-picker'
import { TimeRangeFieldRoot, TimeRangeFieldStartInput, TimeRangeFieldEndInput, type TimeRangeFieldRootSlotProps } from '@sectile/vue/temporal/time-range-field'
import { DateRangePickerRoot, DateRangePickerAnchor, DateRangePickerStartInput, DateRangePickerEndInput, DateRangePickerContent, DateRangePickerGrid, DateRangePickerCell, DateRangePickerMonthCell } from '@sectile/vue/temporal/date-range-picker'
import { MonthPickerRoot, MonthPickerAnchor, MonthPickerInput } from '@sectile/vue/temporal/month-picker'
import { MonthRangePickerRoot, MonthRangePickerAnchor, MonthRangePickerStartInput, MonthRangePickerEndInput, MonthRangePickerContent, MonthRangePickerGrid, MonthRangePickerCell } from '@sectile/vue/temporal/month-range-picker'
import { RangeCalendarContent, RangeCalendarRoot, RangeCalendarGrid, RangeCalendarCell, RangeCalendarMonthCell, RangeCalendarStartInput, RangeCalendarEndInput } from '@sectile/vue/temporal/range-calendar'
import {
  TimePickerClose, TimePickerRoot, TimePickerColumn, TimePickerContent, TimePickerHandle, TimePickerInput, TimePickerOverlay,
  TimePickerItem, TimePickerPortal, TimePickerTrigger, provideTimePickerColumns,
  type TimePickerColumnProps, type TimePickerColumnSlotProps, type TimePickerContentSlotProps, type TimePickerExpose, type TimePickerRootSlotProps,
} from '@sectile/vue/temporal/time-picker'
import { YearPickerRoot, YearPickerAnchor, YearPickerInput } from '@sectile/vue/temporal/year-picker'
import { YearRangePickerRoot, YearRangePickerAnchor, YearRangePickerStartInput, YearRangePickerEndInput, YearRangePickerContent, YearRangePickerGrid, YearRangePickerCell } from '@sectile/vue/temporal/year-range-picker'
import { withClearableModel, withControlModel } from '../clear/clearable.composition'
import { useFieldClear } from '../clear/clearable'
import { withAnimatedOverlayPart } from '../overlay/overlay-part.motion'
import { provideOverlaySheet } from '../overlay/overlay-sheet'
import { overlaySheetParts } from '../overlay/overlay-sheet-parts'
import { PopoverPanel } from '../overlay/popover-panel'
import { controlEdgeIconProp, controlEdgeSlots, type ControlEdgeSlots } from '../shared/control-edge'
import { controlFlag, definedProps } from '../shared/control.attributes'
import { controlSizeProp, fieldVariantProp, type WithControlSize } from '../shared/control.style'
import { useCompositeValueForm } from '../form/composite-value'
import { useMessages } from '../shared/opus.messages'
import { withPolicyProps, type ClearablePolicyComponent, type WithPolicyProps } from '../shared/policy-props'
import { timeColumnRecipe } from './calendar.style'
import { withDateTimePopup } from './date-time-popup'
import UIScrollFade from '../scroll/UIScrollFade.vue'
import { useScrollArea } from '../scroll/scroll-area.controller'
import { provideTemporalEditingFormat, useTemporalEditingFormat, withTemporalEditing, withTemporalEditingFormat, withTemporalInputAppearance } from './temporal.input'
import { temporalFrameParts, withTemporalPickerAnchor, withTimePickerTrigger } from './temporal.parts'
import { temporalFrameStyle } from './temporal-field.style'
import {
  calendarSheetParts, withCalendarDefaults, type CalendarFormComponent, type CalendarPagingOption, type CalendarPickerOptions, type CalendarTimeModels,
  type ComposedCalendarComponent, type RangeCalendarTimeModels, type TimeChoiceMode,
} from './temporal.composition'
import {
  calendarPolicyProps, dateTimePickerPolicyProps,
  dateTimeRangePickerPolicyProps, timePolicyProps,
} from './temporal-policy-props'
import { timeChoiceFormats, withPickerInputPrecision } from './temporal-input-format'
import { withRangeGridPresentation, withRangeCellPresentation, withRangeContentPresentation } from './temporal-range-presentation'
import { useTemporalDisplay } from './temporal-display'
import { provideTemporalIssues } from './temporal-issue'
import { temporalMessages } from './temporal.messages'
import type { DateFieldGranularity } from '@sectile/temporal/date-field'
import { createTimeFieldFormat, formatTimeFieldValue, parseTimeFieldValue, type TimeFieldFormat, type TimeFieldFormatPart, type TimeFieldPolicies, type TimeFieldPrecision, type TimeValue } from '@sectile/temporal/time-field'
import {
  timeChoicePrecision, tryCreateTimeRangePicker,
  type TimePicker, type TimePickerState, type TimeRangePickerDraft, type TimeRangePickerEndpoint,
} from '@sectile/temporal/time-picker'
import type { TimeRange } from '@sectile/temporal/time-range-field'

export { useTemporalDisplay, type TemporalDisplayFormats } from './temporal-display'
export * from './temporal.parts'
export type { TemporalInputFormats } from './temporal-input-format'
export { createDateFieldFormat as createUIDateFieldFormat } from '@sectile/temporal/date-field'
export { createDateTimeFieldFormat as createUIDateTimeFieldFormat, type DateTimeFieldFormat } from '@sectile/temporal/date-time-field'
export { createTimeFieldFormat as createUITimeFieldFormat, type TimeFieldFormat } from '@sectile/temporal/time-field'
export { default as UIDatePickerValue } from './UIDatePickerValue.vue'
export { default as UIDateRangePickerValue } from './UIDateRangePickerValue.vue'
export { UIDatePickerCell } from './temporal.composition'
export type { CalendarPaging } from './temporal.composition'
export type {
  CalendarCellDescription, CalendarDaySlotProps, CalendarFooterSlotProps, CalendarMonthSlotProps, CalendarWeekdaySlotProps, CalendarYearSlotProps,
} from './calendar-slots'

const inheritedFormat = { formatFromParent: true } as const
const pickerExpose = ['requestClose']
// Every composition below is pure: it only wraps a part in a new component, so a bundler that cannot tell
// (esbuild reads the annotation at the call site only) drops the ones a consumer does not import.
export const UIDatePickerInput = /* @__PURE__ */ withTemporalEditing(DatePickerInput, 'date', inheritedFormat)
const UIDateTimePickerDateTimeInput = /* @__PURE__ */ withTemporalEditing(DateTimePickerDateTimeInput, 'date-time', inheritedFormat)
const UIDateTimePickerDateInput = /* @__PURE__ */ withTemporalEditing(DateTimePickerDateInput, 'date-time-date', inheritedFormat)
const UIDateTimePickerTimeInput = /* @__PURE__ */ withTemporalEditing(DateTimePickerTimeInput, 'date-time-time', inheritedFormat)
const UIDateTimeRangePickerStartDateInput = /* @__PURE__ */ withTemporalEditing(DateTimeRangePickerStartDateInput, 'date-time-date', inheritedFormat)
const UIDateTimeRangePickerEndDateInput = /* @__PURE__ */ withTemporalEditing(DateTimeRangePickerEndDateInput, 'date-time-date', inheritedFormat)
const UIDateTimeRangePickerStartTimeInput = /* @__PURE__ */ withTemporalEditing(DateTimeRangePickerStartTimeInput, 'date-time-time', inheritedFormat)
const UIDateTimeRangePickerEndTimeInput = /* @__PURE__ */ withTemporalEditing(DateTimeRangePickerEndTimeInput, 'date-time-time', inheritedFormat)
// TimePicker installs a reset owner of its own. The input connects the UI model's reset to that field.
const UITimePickerInput = /* @__PURE__ */ withTemporalEditing(TimePickerInput, 'time', { formatFromParent: true, reconnectFormReset: true })
const timeRangeEditing = { formatFromParent: true, fitPrecision: 'millisecond' } as const
export const UITimeRangeFieldStartInput = /* @__PURE__ */ withTemporalEditing(TimeRangeFieldStartInput, 'time', timeRangeEditing)
export const UITimeRangeFieldEndInput = /* @__PURE__ */ withTemporalEditing(TimeRangeFieldEndInput, 'time', timeRangeEditing)

const InlineRangeGrid = /* @__PURE__ */ withRangeGridPresentation(RangeCalendarGrid)
const InlineRangeCell = /* @__PURE__ */ withCalendarDayLabel(/* @__PURE__ */ withRangeCellPresentation(RangeCalendarCell))
const InlineRangeMonthCell = /* @__PURE__ */ withRangeCellPresentation(RangeCalendarMonthCell)
export const UIDateRangePickerGrid: typeof DateRangePickerGrid = /* @__PURE__ */ withRangeGridPresentation(DateRangePickerGrid)
export const UIDateRangePickerCell: typeof DateRangePickerCell = /* @__PURE__ */ withCalendarDayLabel(/* @__PURE__ */ withRangeCellPresentation(DateRangePickerCell))
export const UIDateRangePickerMonthCell: typeof DateRangePickerMonthCell = /* @__PURE__ */ withRangeCellPresentation(DateRangePickerMonthCell)
const UIDateTimeRangePickerGrid: typeof DateTimeRangePickerGrid = /* @__PURE__ */ withRangeGridPresentation(DateTimeRangePickerGrid)
const UIDateTimeRangePickerCell: typeof DateTimeRangePickerCell = /* @__PURE__ */ withCalendarDayLabel(/* @__PURE__ */ withRangeCellPresentation(DateTimeRangePickerCell))
const UIDateTimeRangePickerMonthCell: typeof DateTimeRangePickerMonthCell = /* @__PURE__ */ withRangeCellPresentation(DateTimeRangePickerMonthCell)
const UIMonthRangePickerGrid: typeof MonthRangePickerGrid = /* @__PURE__ */ withRangeGridPresentation(MonthRangePickerGrid)
const UIMonthRangePickerCell: typeof MonthRangePickerCell = /* @__PURE__ */ withRangeCellPresentation(MonthRangePickerCell)
const UIYearRangePickerGrid: typeof YearRangePickerGrid = /* @__PURE__ */ withRangeGridPresentation(YearRangePickerGrid)
const UIYearRangePickerCell: typeof YearRangePickerCell = /* @__PURE__ */ withRangeCellPresentation(YearRangePickerCell)

export const UIDateRangeFieldStartInput = /* @__PURE__ */ withTemporalEditing(DateRangePickerStartInput, 'date', inheritedFormat)
export const UIDateRangeFieldEndInput = /* @__PURE__ */ withTemporalEditing(DateRangePickerEndInput, 'date', inheritedFormat)
const UIDateTimeRangePickerStartDateTimeInput: typeof DateTimeRangePickerStartDateTimeInput =
  /* @__PURE__ */ withTemporalInputAppearance(DateTimeRangePickerStartDateTimeInput)
const UIDateTimeRangePickerEndDateTimeInput: typeof DateTimeRangePickerEndDateTimeInput =
  /* @__PURE__ */ withTemporalInputAppearance(DateTimeRangePickerEndDateTimeInput)
const UIMonthPickerInput = /* @__PURE__ */ withTemporalInputAppearance(MonthPickerInput, 'YYYY-MM')
const UIMonthRangePickerStartInput = /* @__PURE__ */ withTemporalInputAppearance(MonthRangePickerStartInput, 'YYYY-MM')
const UIMonthRangePickerEndInput = /* @__PURE__ */ withTemporalInputAppearance(MonthRangePickerEndInput, 'YYYY-MM')
const UIYearPickerInput = /* @__PURE__ */ withTemporalInputAppearance(YearPickerInput, 'YYYY')
const UIYearRangePickerStartInput = /* @__PURE__ */ withTemporalInputAppearance(YearRangePickerStartInput, 'YYYY')
const UIYearRangePickerEndInput = /* @__PURE__ */ withTemporalInputAppearance(YearRangePickerEndInput, 'YYYY')

export const UIDatePickerAnchor: typeof DatePickerAnchor = /* @__PURE__ */ withTemporalPickerAnchor(DatePickerAnchor)
type DateFieldGranularityProps = { granularity?: DateFieldGranularity | undefined }
type DateFieldOptions = CalendarPickerOptions & DateFieldGranularityProps
type DateRangeFieldOptions = CalendarPickerOptions & DateFieldGranularityProps & {
  inputLayout?: 'summary'; startLabel?: string; endLabel?: string
}
const DayField: CalendarFormComponent<typeof DatePickerRoot, DateFieldOptions> = /* @__PURE__ */ withCalendarDefaults(/* @__PURE__ */ withTemporalEditingFormat(DatePickerRoot), {
  anchor: UIDatePickerAnchor, inputs: [UIDatePickerInput],
})
export const UIDateRangePickerAnchor: typeof DateRangePickerAnchor = /* @__PURE__ */ withTemporalPickerAnchor(DateRangePickerAnchor)
export const UIDateRangePickerContent: typeof DateRangePickerContent = /* @__PURE__ */ withAnimatedOverlayPart(/* @__PURE__ */ withRangeContentPresentation(DateRangePickerContent), { sheet: calendarSheetParts })
const DayRangeField: CalendarFormComponent<typeof DateRangePickerRoot, DateRangeFieldOptions> = /* @__PURE__ */ withCalendarDefaults(/* @__PURE__ */ withTemporalEditingFormat(DateRangePickerRoot), {
  anchor: UIDateRangePickerAnchor, content: /* @__PURE__ */ withRangeContentPresentation(DateRangePickerContent), inputs: [UIDateRangeFieldStartInput, UIDateRangeFieldEndInput],
  grid: UIDateRangePickerGrid, cell: UIDateRangePickerCell, monthCell: UIDateRangePickerMonthCell,
})
const UIDateTimePickerAnchor: typeof DateTimePickerAnchor = /* @__PURE__ */ withTemporalPickerAnchor(DateTimePickerAnchor)
const DateTimePicker: typeof DateTimePickerRoot = /* @__PURE__ */ withTemporalEditingFormat(/* @__PURE__ */ withPickerInputPrecision(DateTimePickerRoot))
type DateTimePickerOptions<Layout extends string> = CalendarPickerOptions & CalendarPagingOption & { timeChoices?: TimeChoiceMode; inputLayout?: Layout }
type SingleDateTimePickerOptions = DateTimePickerOptions<'split' | 'combined'>
type RangeDateTimePickerOptions = DateTimePickerOptions<'summary' | 'split'> & {
  summaryLayout?: 'inline' | 'stacked'; startLabel?: string; endLabel?: string
}
const UIDateTimePickerTimeChoices: typeof DateTimePickerTimeChoices = /* @__PURE__ */ withStyledTimeChoices(DateTimePickerTimeChoices)
const UIDateTimeRangePickerTimeChoices: typeof DateTimeRangePickerTimeChoices = /* @__PURE__ */ withStyledTimeChoices(DateTimeRangePickerTimeChoices)
export const UIDateTimeField: ClearablePolicyComponent<CalendarFormComponent<typeof DateTimePicker, SingleDateTimePickerOptions>, typeof dateTimePickerPolicyProps> = /* @__PURE__ */ withClearableModel(/* @__PURE__ */ withPolicyProps(/* @__PURE__ */ withCalendarDefaults<typeof DateTimePicker, SingleDateTimePickerOptions>(DateTimePicker, {
  kind: 'date-time', anchor: UIDateTimePickerAnchor, inputs: [UIDateTimePickerDateInput, UIDateTimePickerTimeInput],
  alternateInputs: [UIDateTimePickerDateTimeInput],
  timePopup: popup => withDateTimePopup(popup, UIDateTimePickerTimeChoices),
}), dateTimePickerPolicyProps, pickerExpose), null, { expose: pickerExpose })
const DateTimeRangePicker: typeof DateTimeRangePickerRoot = /* @__PURE__ */ withTemporalEditingFormat(/* @__PURE__ */ withPickerInputPrecision(DateTimeRangePickerRoot))

const UIDateTimeRangePickerAnchor: typeof DateTimeRangePickerAnchor = /* @__PURE__ */ withTemporalPickerAnchor(DateTimeRangePickerAnchor)
const UIDateTimeRangePickerContent: typeof DateTimeRangePickerContent = /* @__PURE__ */ withRangeContentPresentation(DateTimeRangePickerContent)

function renderTimeItems(state: TimePickerColumnSlotProps) {
  return state.choices.map(choice => h(TimePickerItem, { key: choice.id, value: choice.id }, () => choice.label))
}

function renderTimeColumn(part: TimePickerColumnProps['part']) {
  return h(UITimePickerColumn, { key: part, part }, { default: renderTimeItems })
}


function withStyledTimeChoices<Part extends Component>(part: Part): Part {
  return defineComponent({
    inheritAttrs: false,
    props: { hourOnly: Boolean, format: Object as PropType<TimeFieldFormat> },
    setup(props, { attrs, slots }) {
      const messages = useMessages('temporal', temporalMessages)
      const formats = computed(() => props.format ? { time: timeChoiceFormats(props.format) } : undefined)
      const renderChoices = () => h(part, mergeProps({ class: 'opus-temporal-time-choices' }, attrs), {
        default: (state: DateTimeTimeChoicesSlotProps) => slots['default']?.(state) ?? (state.empty
          ? h('p', { role: 'status' }, messages.value.noTimes)
          : state.columns
            .filter(({ part }) => !props.hourOnly || part === 'hour' || part === 'dayPeriod')
            .map(column => renderTimeColumn(column.part))),
      })
      return () => formats.value ? h(TemporalProvider, { editingFormats: formats.value }, { default: renderChoices }) : renderChoices()
    },
  }) as unknown as Part
}

const TimeFieldTrigger = /* @__PURE__ */ withTimePickerTrigger(TimePickerTrigger)
const TimeRangeFieldTrigger = /* @__PURE__ */ withTimePickerTrigger(PopoverTrigger, true)

const TimePickerDefaultParts = /* @__PURE__ */ defineComponent({
  props: {
    id: String as PropType<string | undefined>, label: String as PropType<string | undefined>,
    picker: Boolean, portal: Boolean, readonly: Boolean, open: Boolean,
    requestClose: { type: Function as PropType<() => void>, required: true }, icon: controlEdgeIconProp, trailingIcon: controlEdgeIconProp },
  setup(props, { slots }) {
    const messages = useMessages('temporal', temporalMessages)
    // The label of a field around the control names the input.
    const inField = useFormFieldDefaults() !== undefined
    const canOpen = computed(() => props.picker && !props.readonly)
    watch(canOpen, enabled => { if (!enabled && props.open) props.requestClose() }, { flush: 'post' })
    return () => {
      const label = props.label ?? messages.value.time
      const popup = () => h(UITimePickerContent, {
        'aria-label': label, class: 'opus-time-picker__content',
      }, {
        default: (state: TimePickerContentSlotProps) => state.columns.map(column => renderTimeColumn(column.part)),
      })
      return temporalFrameParts(props, {
        ...controlEdgeSlots(slots),
        default: () => h(UITimePickerInput, definedProps({ id: props.id, label: props.label ?? (inField ? undefined : label) })),
        action: () => canOpen.value && [h(TimeFieldTrigger), props.portal ? h(TimePickerPortal, null, popup) : popup()],
      })
    }
  },
})
const InlineTimeField = /* @__PURE__ */ defineComponent({
  inheritAttrs: false,
  props: {
    name: String, form: String,
    required: { type: Boolean, default: undefined },
    readonly: { type: Boolean, default: undefined },
    disabled: { type: Boolean, default: undefined },
    value: Object as PropType<TimeValue | null>,
    precision: String as PropType<TimeFieldPrecision>,
  },
  setup(props, { slots }) {
    const formatter = useTemporalEditingFormatter()
    const messages = useMessages('temporal', temporalMessages)
    const renderField = useCompositeValueForm(props, {
      focus: '[role="listbox"]',
      get requiredMessage() { return messages.value.timeRequired },
      values() {
        if (!props.value) return []
        const precision = props.precision ?? 'minute'
        const format = formatter.timeFieldFormat(precision)
        return [formatTimeFieldValue(props.value, format ?? createTimeFieldFormat({ precision }))]
      },
    })
    return () => renderField(bindings => slots['default']?.(bindings)[0])
  },
})

type TimePickerInstance = InstanceType<typeof TimePickerRoot>
type TimePickerWithInline = new () => Omit<TimePickerInstance, '$props' | '$slots' | '$emit'> & {
  $props: Omit<TimePickerInstance['$props'], 'asChild'>
    & CalendarPickerOptions & { id?: string; inline?: boolean }
  $slots: ControlEdgeSlots
}

const TimePickerComposition = /* @__PURE__ */ defineComponent({
  inheritAttrs: false,
  __sectileFormLabelMode: (props: Readonly<Record<string, unknown>>) => controlFlag(props['inline']) === true ? 'labelledby' : 'for',
  props: {
    id: String, inline: Boolean, picker: Boolean, portal: { type: Boolean, default: true }, unmountOnExit: { type: Boolean, default: true },
    size: controlSizeProp, variant: fieldVariantProp, format: Object as PropType<TimeFieldFormat>, sheet: { type: Boolean, default: undefined },
    icon: controlEdgeIconProp, trailingIcon: controlEdgeIconProp,
  },
  setup(props, { attrs, expose, slots }) {
    const sheet = provideOverlaySheet({
      wanted: () => props.inline ? undefined : props.sheet,
      open: () => controlFlag(attrs['open']),
      defaultOpen: controlFlag(attrs['defaultOpen'] ?? attrs['default-open']),
    })
    provideTemporalEditingFormat(() => props.format, () => attrs['precision'] as TimeFieldPrecision | undefined)
    const messages = useMessages('temporal', temporalMessages)
    provideTemporalIssues(messages, 'timeRequired')
    const picker = shallowRef<TimePickerInstance>()
    const requestClose = (reason?: LayerCloseReason) => picker.value?.requestClose(reason)
    expose({
      get element() { return picker.value?.element ?? null },
      focus(options?: FocusOptions) {
        if (!props.inline) return picker.value?.focus(options)
        const root = picker.value?.$el
        if (root instanceof HTMLElement) root.querySelector<HTMLElement>('[role="listbox"]')?.focus(options)
      },
      select: () => picker.value?.select(),
      requestClose,
      selectChoice: (...args: Parameters<TimePickerExpose['selectChoice']>) => picker.value?.selectChoice(...args) ?? false,
    } satisfies TimePickerExpose)

    function renderPicker(bindings: Record<string, unknown>) {
      return h(TimePickerRoot, mergeProps(props.inline ? {} : temporalFrameStyle(props), {
        ...bindings,
        asChild: false,
        id: props.inline ? props.id : undefined,
        format: props.format,
        unmountOnExit: props.unmountOnExit,
        ref: picker,
      }, sheet.bindings()), {
        default: sheet.slot((state: TimePickerRootSlotProps) => [
          props.inline ? state.parts.map(part => renderTimeColumn(part)) : h(TimePickerDefaultParts, {
            id: props.id,
            label: attrs['label'] as string | undefined,
            picker: props.picker,
            portal: props.portal,
            readonly: state.readonly,
            open: state.open,
            requestClose,
            icon: props.icon,
            trailingIcon: props.trailingIcon,
          }, controlEdgeSlots(slots)),
        ]),
      })
    }

    return () => {
      if (!props.inline) return renderPicker(attrs)
      const { name, form, required, disabled, readonly, ...visual } = attrs
      return h(InlineTimeField, definedProps({
        // What the time says of itself goes along, so that the field around it adds to it.
        ...Object.fromEntries(Object.entries(visual).filter(([key]) => key.startsWith('aria-'))),
        name: name as string | undefined, form: form as string | undefined, required: controlFlag(required),
        disabled: controlFlag(disabled), readonly: controlFlag(readonly),
        value: attrs['modelValue'] as TimeValue | null, precision: attrs['precision'] as TimeFieldPrecision | undefined,
      }), { default: (bindings: Record<string, unknown>) => renderPicker({ ...visual, ...bindings }) })
    }
  },
}) as unknown as TimePickerWithInline

const timePickerExpose = ['element', 'focus', 'select', 'requestClose', 'selectChoice']
export const UITimeField: ClearablePolicyComponent<TimePickerWithInline, typeof timePolicyProps> = /* @__PURE__ */ withClearableModel(/* @__PURE__ */ withPolicyProps(TimePickerComposition, timePolicyProps, timePickerExpose), null, { expose: timePickerExpose })

const emptyTimeChoices: TimePickerState = { value: null, columns: [] }
const TimeRangeEndpointChoices = /* @__PURE__ */ defineComponent({
  props: {
    label: { type: String, required: true },
    value: Object as PropType<TimeValue | null>,
    model: Object as PropType<TimePicker | null>,
    choose: { type: Function as PropType<(part: TimeFieldFormatPart, choice: number) => boolean>, required: true },
  },
  setup(props) {
    const messages = useMessages('temporal', temporalMessages)
    const model = computed(() => props.model ?? null)
    const state = computed(() => {
      const result = model.value?.resolve(props.value ?? null)
      return result?.ok ? result.value : emptyTimeChoices
    })
    provideTimePickerColumns({
      model, state, disabled: computed(() => model.value === null),
      readonly: computed(() => false), composing: computed(() => false),
      selectChoice: (part, choice) => props.choose(part, choice),
    })
    return () => h('div', { class: 'opus-temporal-picker__time', role: 'group', 'aria-label': props.label }, [
      h('span', { class: 'opus-field-label', 'aria-hidden': true }, props.label),
      state.value.columns.length
        ? h('div', { class: 'opus-temporal-time-choices' }, state.value.columns.map(({ part }) => renderTimeColumn(part)))
        : h('p', { role: 'status' }, messages.value.noTimes),
    ])
  },
})

const TimeRangePickerChoices = /* @__PURE__ */ defineComponent({
  props: {
    startText: { type: String, required: true }, endText: { type: String, required: true },
    startLabel: { type: String, required: true }, endLabel: { type: String, required: true },
    format: Object as PropType<TimeFieldFormat | undefined>,
    policies: Object as PropType<TimeFieldPolicies | undefined>,
  },
  emits: { select: (_value: TimeRange) => true },
  setup(props, { emit }) {
    provideFormBoundary()
    const draft = shallowRef<TimeRangePickerDraft>()
    // An equal bound that the page writes anew leaves the half of the choice that was made.
    const bounds = computed(() => JSON.stringify([props.policies?.min, props.policies?.max]))
    watch(() => [props.startText, props.endText, props.format, bounds.value], () => { draft.value = undefined })

    function readTime(text: string) {
      const result = parseTimeFieldValue(text, props.format)
      return result.ok ? result.value : null
    }

    const committed = computed(() => ({ start: readTime(props.startText), end: readTime(props.endText) }))
    const model = computed(() => {
      const { start, end } = draft.value ?? committed.value
      const { min, max } = props.policies ?? {}
      const result = tryCreateTimeRangePicker({
        ...(min ? { min } : {}), ...(max ? { max } : {}),
        format: props.format ?? createTimeFieldFormat({ precision: timeChoicePrecision('minute', start, end, min, max) }),
      })
      return result.ok ? result.value : null
    })
    const values = computed(() => model.value?.draft(draft.value?.start ?? committed.value.start, draft.value?.end ?? committed.value.end))

    function choose(endpoint: TimeRangePickerEndpoint, part: TimeFieldFormatPart, choice: number) {
      const current = values.value
      const result = current && model.value?.select(current, endpoint, part, choice)
      if (!result?.ok) return false
      if (result.value.value) {
        draft.value = undefined
        emit('select', result.value.value)
      } else draft.value = result.value.draft
      return true
    }

    function renderEndpoint(endpoint: TimeRangePickerEndpoint, label: string) {
      const current = values.value
      const endpointModel = current && model.value?.endpoint(current, endpoint)
      return h(TimeRangeEndpointChoices, {
        label, value: current?.[endpoint] ?? null, model: endpointModel?.ok ? endpointModel.value : null,
        choose: (part: TimeFieldFormatPart, choice: number) => choose(endpoint, part, choice),
      })
    }

    return () => h('div', { class: 'opus-time-range-picker__choices' }, [
      renderEndpoint('start', props.startLabel), renderEndpoint('end', props.endLabel),
    ])
  },
})

const TimeRangeEditor = /* @__PURE__ */ withTemporalEditingFormat(TimeRangeFieldRoot)
type TimeRangePickerOptions = CalendarPickerOptions & {
  open?: boolean; defaultOpen?: boolean; 'onUpdate:open'?: (value: boolean) => void
  closeOnEscape?: boolean; closeOnInteractOutside?: boolean; closeOnFocusLeave?: boolean
} & OverlayListeners
type TimeRangeWithPicker = new () => InstanceType<CalendarFormComponent<typeof TimeRangeFieldRoot, TimeRangePickerOptions>> & {
  requestClose(reason?: LayerCloseReason): void
}

const TimeRangeFieldComposition = /* @__PURE__ */ defineComponent({
  inheritAttrs: false,
  __sectileFormLabelMode: 'labelledby',
  props: {
    picker: Boolean, portal: { type: Boolean, default: true }, unmountOnExit: { type: Boolean, default: true }, size: controlSizeProp, variant: fieldVariantProp,
    open: { type: Boolean, default: undefined }, defaultOpen: Boolean,
    closeOnEscape: { type: Boolean, default: true }, closeOnInteractOutside: { type: Boolean, default: true },
    closeOnFocusLeave: { type: Boolean, default: true }, sheet: { type: Boolean, default: undefined },
    icon: controlEdgeIconProp, trailingIcon: controlEdgeIconProp,
  },
  emits: { 'update:modelValue': (_value: TimeRange | null) => true, 'update:open': (_open: boolean) => true },
  setup(props, { attrs, emit, slots, expose }) {
    const messages = useMessages('temporal', temporalMessages)
    provideTemporalIssues(messages, 'rangeRequired')
    const formatter = useTemporalEditingFormatter()
    const clear = useFieldClear()
    const editor = shallowRef<{ $el?: unknown }>()
    const picker = forwardRequestClose(expose)
    const initialOpen = props.defaultOpen, localOpen = shallowRef(initialOpen)
    const open = () => props.open ?? localOpen.value
    provideFormControlReset(() => {
      clear?.reset?.()
      localOpen.value = initialOpen
    })
    const sheet = provideOverlaySheet({ wanted: () => props.sheet, open })
    const format = computed(() => {
      const precision = attrs['precision'] as TimeFieldPrecision | undefined
      return (attrs['format'] as TimeFieldFormat | undefined) ?? formatter.timeFieldFormat(precision ?? 'millisecond')
        ?? (precision && createTimeFieldFormat({ precision }))
    })

    function renderPicker(state: TimeRangeFieldRootSlotProps, startLabel: string, endLabel: string) {
      const element = editor.value?.$el
      const label = messages.value.chooseTimeRange
      const popup = () => h(PopoverPanel, { class: 'opus-time-picker__content' }, () => h(TimeRangePickerChoices, {
        startText: state.startText, endText: state.endText, startLabel, endLabel,
        format: format.value, policies: attrs['policies'] as TimeFieldPolicies | undefined,
        onSelect: value => emit('update:modelValue', value),
      }))

      const listeners = {
        onOpenChangeRequest: attrs['onOpenChangeRequest'], onOpenChangeRequestOnce: attrs['onOpenChangeRequestOnce'],
        onAfterClose: attrs['onAfterClose'], onAfterCloseOnce: attrs['onAfterCloseOnce'],
      } as OverlayListeners
      return h(PopoverRoot, mergeProps({
        ...listeners,
        ...(typeof HTMLElement !== 'undefined' && element instanceof HTMLElement ? { anchor: element } : {}),
        ref: picker, label, align: 'start', unmountOnExit: props.unmountOnExit,
        open: open(), disabled: state.disabled,
        closeOnEscape: props.closeOnEscape, closeOnInteractOutside: props.closeOnInteractOutside, closeOnFocusLeave: props.closeOnFocusLeave,
        'onUpdate:open': (value: boolean) => { localOpen.value = value; emit('update:open', value) },
      }, sheet.bindings()), {
        default: sheet.slot(() => [
          h(TimeRangeFieldTrigger),
          props.portal ? h(PopoverPortal, null, popup) : popup(),
        ]),
      })
    }

    return () => h(TimeRangeEditor, mergeProps(temporalFrameStyle(props), {
      class: 'opus-temporal-field--with-output',
    }, {
      ...omitComponentListeners(attrs, 'onOpenChangeRequest', 'onAfterClose'),
      format: format.value, ref: editor,
      'onUpdate:modelValue': (value: TimeRange | null) => emit('update:modelValue', value),
    }), {
      default: (state: TimeRangeFieldRootSlotProps) => {
        const custom = slots['default']?.(state)
        if (controlFlag(attrs['asChild'] ?? attrs['as-child'])) return custom
        const start = ((attrs['startLabel'] ?? attrs['start-label']) as string | undefined) ?? messages.value.start
        const end = ((attrs['endLabel'] ?? attrs['end-label']) as string | undefined) ?? messages.value.end
        return temporalFrameParts(props, {
          ...controlEdgeSlots(slots),
          default: () => custom ?? [h(UITimeRangeFieldStartInput, { 'aria-label': start }), h(UITimeRangeFieldEndInput, { 'aria-label': end })],
          action: () => props.picker && !state.readonly && renderPicker(state, start, end),
        })
      },
    })
  },
}) as unknown as TimeRangeWithPicker

export const UITimeRangeField: ClearablePolicyComponent<TimeRangeWithPicker, typeof timePolicyProps> =
  /* @__PURE__ */ withClearableModel(/* @__PURE__ */ withPolicyProps(TimeRangeFieldComposition, timePolicyProps, pickerExpose), null, { message: 'range', expose: pickerExpose })

const DayCalendar = /* @__PURE__ */ withCalendarDefaults<typeof CalendarRoot, CalendarTimeModels>(CalendarRoot, {
  content: CalendarContent, inputs: [CalendarInput], timePicker: UITimeField, inlineTime: 'single',
}) as ComposedCalendarComponent<typeof CalendarRoot, CalendarTimeModels>

export const UIDateTimeRangeField: ClearablePolicyComponent<CalendarFormComponent<typeof DateTimeRangePicker, RangeDateTimePickerOptions>, typeof dateTimeRangePickerPolicyProps> = /* @__PURE__ */ withClearableModel(/* @__PURE__ */ withPolicyProps(/* @__PURE__ */ withCalendarDefaults<typeof DateTimeRangePicker, RangeDateTimePickerOptions>(DateTimeRangePicker, {
  kind: 'date-time-range', anchor: UIDateTimeRangePickerAnchor, content: UIDateTimeRangePickerContent,
  inputs: [UIDateTimeRangePickerStartDateTimeInput, UIDateTimeRangePickerEndDateTimeInput],
  alternateInputs: [UIDateTimeRangePickerStartDateInput, UIDateTimeRangePickerStartTimeInput, UIDateTimeRangePickerEndDateInput, UIDateTimeRangePickerEndTimeInput],
  grid: UIDateTimeRangePickerGrid, cell: UIDateTimeRangePickerCell, monthCell: UIDateTimeRangePickerMonthCell,
  timePopup: popup => withDateTimePopup(popup, UIDateTimeRangePickerTimeChoices),
}), dateTimeRangePickerPolicyProps, pickerExpose), null, { message: 'range', expose: pickerExpose })
const UIMonthPickerAnchor: typeof MonthPickerAnchor = /* @__PURE__ */ withTemporalPickerAnchor(MonthPickerAnchor)
const MonthField = /* @__PURE__ */ withCalendarDefaults(MonthPickerRoot, {
  kind: 'month', anchor: UIMonthPickerAnchor, inputs: [UIMonthPickerInput],
})
const UIMonthRangePickerAnchor: typeof MonthRangePickerAnchor = /* @__PURE__ */ withTemporalPickerAnchor(MonthRangePickerAnchor)
const UIMonthRangePickerContent: typeof MonthRangePickerContent = /* @__PURE__ */ withRangeContentPresentation(MonthRangePickerContent)
const MonthRangeField = /* @__PURE__ */ withCalendarDefaults(MonthRangePickerRoot, {
  kind: 'month', anchor: UIMonthRangePickerAnchor, content: UIMonthRangePickerContent, inputs: [UIMonthRangePickerStartInput, UIMonthRangePickerEndInput],
  grid: UIMonthRangePickerGrid, monthCell: UIMonthRangePickerCell,
})
const UIYearPickerAnchor: typeof YearPickerAnchor = /* @__PURE__ */ withTemporalPickerAnchor(YearPickerAnchor)
const YearField = /* @__PURE__ */ withCalendarDefaults(YearPickerRoot, {
  kind: 'year', anchor: UIYearPickerAnchor, inputs: [UIYearPickerInput],
})
const UIYearRangePickerAnchor: typeof YearRangePickerAnchor = /* @__PURE__ */ withTemporalPickerAnchor(YearRangePickerAnchor)
const UIYearRangePickerContent: typeof YearRangePickerContent = /* @__PURE__ */ withRangeContentPresentation(YearRangePickerContent)
const YearRangeField = /* @__PURE__ */ withCalendarDefaults(YearRangePickerRoot, {
  kind: 'year', anchor: UIYearRangePickerAnchor, content: UIYearRangePickerContent, inputs: [UIYearRangePickerStartInput, UIYearRangePickerEndInput],
  grid: UIYearRangePickerGrid, yearCell: UIYearRangePickerCell,
})

function withDateGranularity<Day extends Component>(day: Day, month: Component, year: Component): Day {
  return defineComponent({
    inheritAttrs: false,
    __sectileFormLabelMode: 'labelledby',
    props: { granularity: String as PropType<DateFieldGranularity>, size: controlSizeProp },
    setup(props, { attrs, slots, expose }) {
      const fields = { day, month, year }
      const field = forwardRequestClose(expose)
      return () => h(fields[props.granularity ?? 'day'], { ...attrs, ref: field, size: props.size }, slots)
    },
  }) as unknown as Day
}

export const UIDateField: WithCalendarPaging<ClearablePolicyComponent<typeof DayField, typeof calendarPolicyProps>, DateFieldGranularityProps> = /* @__PURE__ */ withClearableModel(/* @__PURE__ */ withPolicyProps(
  /* @__PURE__ */ withDateGranularity(DayField, MonthField, YearField), calendarPolicyProps, pickerExpose,
), null, { expose: pickerExpose }) as unknown as typeof UIDateField
export const UIDateRangeField: WithCalendarPaging<ClearablePolicyComponent<typeof DayRangeField, typeof calendarPolicyProps>, DateFieldGranularityProps> = /* @__PURE__ */ withClearableModel(/* @__PURE__ */ withPolicyProps(
  /* @__PURE__ */ withDateGranularity(DayRangeField, MonthRangeField, YearRangeField), calendarPolicyProps, pickerExpose,
), null, { message: 'range', expose: pickerExpose }) as unknown as typeof UIDateRangeField

/** The unit a calendar selects: a day, a whole week, a month or a year. */
export type CalendarGranularity = 'day' | 'week' | 'month' | 'year'
export interface CalendarGranularityProps {
  /**
   * What a pick selects. A week, a month and a year are named by their first day, and a range ends at the first day of
   * its last period, which it includes whole. Read once: a calendar does not change its unit while it is mounted.
   */
  granularity?: CalendarGranularity | undefined
}
/** Only days scroll, so a longer unit goes with pages alone. */
export type CalendarPagingProps<Unit extends CalendarGranularityProps = CalendarGranularityProps> = Omit<Unit, 'granularity'> & (
  ({ granularity?: 'day' | undefined } & CalendarPagingOption) | (Unit & { paging?: 'page' | undefined })
)

// The choice stands outside every other mapped type, because those would merge its two sides.
type WithCalendarPaging<Root, Unit extends CalendarGranularityProps = CalendarGranularityProps> = Root extends abstract new (...args: never[]) => infer Instance
  ? Instance extends { $props: infer Props } ? new () => Omit<Instance, '$props'> & { $props: Omit<Props, 'granularity' | 'paging'> & CalendarPagingProps<Unit> } : Root
  : Root

// Month and year calendars are the period pickers drawn in place, so they take the `inline` option the pickers declare.
function withCalendarGranularity<Day extends Component>(day: Day, week: Component, month: Component, year: Component): Day {
  return defineComponent({
    inheritAttrs: false,
    __sectileFormLabelMode: 'labelledby',
    props: { granularity: String as PropType<CalendarGranularity> },
    setup(props, { attrs, slots }) {
      const granularity = props.granularity ?? 'day'
      const calendar = { day, week, month, year }[granularity]
      return () => h(calendar, granularity === 'month' || granularity === 'year' ? { ...attrs, inline: true } : attrs, slots)
    },
  }) as unknown as Day
}

const WeekCalendar = /* @__PURE__ */ withCalendarDefaults(WeekCalendarRoot, {
  content: WeekCalendarContent, inputs: [WeekCalendarInput], scope: 'week-calendar',
})
const MonthCalendar = /* @__PURE__ */ withCalendarDefaults(MonthPickerRoot, { kind: 'month', inputs: [UIMonthPickerInput] })
const YearCalendar = /* @__PURE__ */ withCalendarDefaults(YearPickerRoot, { kind: 'year', inputs: [UIYearPickerInput] })
export const UICalendar: WithCalendarPaging<WithPolicyProps<ComposedCalendarComponent<typeof CalendarRoot, CalendarTimeModels & CalendarGranularityProps>, typeof calendarPolicyProps>> = /* @__PURE__ */ withControlModel(/* @__PURE__ */ withPolicyProps(
  /* @__PURE__ */ withCalendarGranularity(DayCalendar, WeekCalendar, MonthCalendar, YearCalendar), calendarPolicyProps,
) as unknown as ComposedCalendarComponent<typeof CalendarRoot, CalendarTimeModels & CalendarGranularityProps>, null) as unknown as typeof UICalendar

export type { DateValue } from '@sectile/vue/temporal/calendar'
export type { TimeValue } from '@sectile/temporal/time-field'
export type { DateTimeValue, DateTimeRange } from '@sectile/temporal/date-time-field'
export {
  useTemporalReferenceDate,
  useTemporalFormatter,
} from '@sectile/vue/temporal/temporal-provider'

// The provider lives apart so an app provider does not load every temporal component.
export { UITemporalProvider, type TemporalProviderProps } from './temporal-provider'

const InlineRangeCalendarContent: typeof RangeCalendarContent = /* @__PURE__ */ withRangeContentPresentation(RangeCalendarContent)
const DayRangeCalendar = /* @__PURE__ */ withCalendarDefaults<typeof RangeCalendarRoot, RangeCalendarTimeModels>(RangeCalendarRoot, {
  content: InlineRangeCalendarContent, inputs: [RangeCalendarStartInput, RangeCalendarEndInput],
  grid: InlineRangeGrid, cell: InlineRangeCell, monthCell: InlineRangeMonthCell,
  timePicker: UITimeField, inlineTime: 'range',
}) as ComposedCalendarComponent<typeof RangeCalendarRoot, RangeCalendarTimeModels>
const WeekRangeCalendar = /* @__PURE__ */ withCalendarDefaults(WeekRangeCalendarRoot, {
  content: /* @__PURE__ */ withRangeContentPresentation(WeekRangeCalendarContent), inputs: [WeekRangeCalendarStartInput, WeekRangeCalendarEndInput],
  grid: InlineRangeGrid, cell: InlineRangeCell, monthCell: InlineRangeMonthCell, scope: 'week-range-calendar',
})
const MonthRangeCalendar = /* @__PURE__ */ withCalendarDefaults(MonthRangePickerRoot, {
  kind: 'month', content: UIMonthRangePickerContent, inputs: [UIMonthRangePickerStartInput, UIMonthRangePickerEndInput],
  grid: UIMonthRangePickerGrid, monthCell: UIMonthRangePickerCell,
})
const YearRangeCalendar = /* @__PURE__ */ withCalendarDefaults(YearRangePickerRoot, {
  kind: 'year', content: UIYearRangePickerContent, inputs: [UIYearRangePickerStartInput, UIYearRangePickerEndInput],
  grid: UIYearRangePickerGrid, yearCell: UIYearRangePickerCell,
})
export const UIRangeCalendar: WithCalendarPaging<WithPolicyProps<ComposedCalendarComponent<typeof RangeCalendarRoot, RangeCalendarTimeModels & CalendarGranularityProps>, typeof calendarPolicyProps>> = /* @__PURE__ */ withControlModel(/* @__PURE__ */ withPolicyProps(
  /* @__PURE__ */ withCalendarGranularity(DayRangeCalendar, WeekRangeCalendar, MonthRangeCalendar, YearRangeCalendar), calendarPolicyProps,
) as unknown as ComposedCalendarComponent<typeof RangeCalendarRoot, RangeCalendarTimeModels & CalendarGranularityProps>, null) as unknown as typeof UIRangeCalendar
export {
  DatePickerPortal as UIDatePickerPortal,
  DatePickerGrid as UIDatePickerGrid,
  DatePickerMonthCell as UIDatePickerMonthCell,
  DatePickerWeekViewTrigger as UIDatePickerWeekViewTrigger,
  DatePickerMonthViewTrigger as UIDatePickerMonthViewTrigger,
  DatePickerYearViewTrigger as UIDatePickerYearViewTrigger,
} from '@sectile/vue/temporal/date-picker'
export const UIDatePickerContent: typeof DatePickerContent = /* @__PURE__ */ withAnimatedOverlayPart(DatePickerContent, { sheet: calendarSheetParts })
export {
  DateRangePickerPortal as UIDateRangePickerPortal,
  DateRangePickerWeekViewTrigger as UIDateRangePickerWeekViewTrigger,
  DateRangePickerMonthViewTrigger as UIDateRangePickerMonthViewTrigger,
  DateRangePickerYearViewTrigger as UIDateRangePickerYearViewTrigger,
} from '@sectile/vue/temporal/date-range-picker'
const TimePopup = /* @__PURE__ */ withAnimatedOverlayPart(TimePickerContent, {
  sheet: /* @__PURE__ */ overlaySheetParts(TimePickerOverlay, TimePickerHandle, TimePickerClose),
})
const UITimePickerContent = /* @__PURE__ */ defineComponent({
  name: 'UITimePickerContent',
  inheritAttrs: false,
  setup(_, { attrs, slots }) {
    return () => h(TimePopup, attrs, {
      default: (state: TimePickerContentSlotProps) => slots['default']?.({
        ...state,
        columns: state.columns.map(column => ({ ...column, choices: column.choices.filter(choice => !choice.disabled) })),
      }),
    })
  },
}) as unknown as typeof TimePickerContent

type TimePickerColumnInstance = InstanceType<typeof TimePickerColumn>

const UITimePickerColumn = /* @__PURE__ */ defineComponent({
  name: 'UITimePickerColumn',
  inheritAttrs: false,
  props: {
    part: { type: String as PropType<TimePickerColumnProps['part']>, required: true },
    label: String,
  },
  setup(props, { attrs, slots }) {
    const { locale } = useTemporalDisplay()
    const messages = useMessages('temporal', temporalMessages)
    const formatter = useTemporalEditingFormatter()
    const explicitFormat = useTemporalEditingFormat()
    const listbox = shallowRef<HTMLElement>()
    const { state: scrollState, scrollToElement } = useScrollArea(listbox)
    const centerSelection = () => {
      const selected = listbox.value?.querySelector('[role="option"][aria-selected="true"]')
      if (selected) scrollToElement(selected, { axis: 'vertical', align: 'center' })
    }
    watch([() => listbox.value, () => scrollState.value.height > 0], ([column, visible]) => {
      if (column && visible) centerSelection()
    }, { flush: 'post' })
    const label = computed(() => {
      if (props.label !== undefined) return props.label
      const { part } = props
      if (part === 'dayPeriod') {
        const explicit = explicitFormat?.value
        const format = explicit && 'time' in explicit ? explicit.time
          : explicit && 'precision' in explicit ? explicit : formatter.timeFieldFormat('minute')
        return format?.dayPeriods?.join(' / ') || 'AM / PM'
      }
      const unit = new Intl.NumberFormat(locale.value, { style: 'unit', unit: part })
        .formatToParts(1).find(part => part.type === 'unit')?.value ?? part
      return messages.value.timeColumn(unit, part)
    })
    const heading = computed(() => props.label === undefined && props.part === 'dayPeriod'
      ? messages.value.dayPeriodColumn(label.value)
      : label.value)
    return () => h('div', timeColumnRecipe({ part: props.part }).root, [
      heading.value ? h('span', { class: 'opus-time-picker-column__label', 'aria-hidden': 'true' }, heading.value) : null,
      h(UIScrollFade, {
        class: 'opus-time-picker-column__viewport',
        state: scrollState.value,
        edges: ['top', 'bottom'],
      }, {
        default: () => h(TimePickerColumn, {
          ...mergeProps(attrs, {
            onVnodeMounted({ el }: { el: unknown }) {
              if (el instanceof HTMLElement) listbox.value = el
            },
            onVnodeBeforeUnmount() {
              listbox.value = undefined
            },
          }),
          part: props.part,
          label: label.value,
          // Unavailable times are left out; the column keeps the active option in view.
          hideDisabled: true,
        }, {
          default: (state: TimePickerColumnSlotProps) => slots['default']?.(state),
        }),
      }),
    ])
  },
}) as unknown as new () => Omit<TimePickerColumnInstance, '$props'> & {
  $props: Omit<TimePickerColumnInstance['$props'], 'label'> & { label?: string }
}
