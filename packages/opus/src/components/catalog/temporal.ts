import { computed, defineComponent, h, inject, mergeProps, provide, shallowRef, watch, type Component, type PropType } from "vue";
import { Clock } from "@lucide/vue";
import { clearRecipe } from "../clear/clear-recipe";
import { withCalendarDayLabel } from "./calendar-day";
import { TemporalProvider, useTemporalEditingFormatter, useTemporalFormatter, type TemporalFormatterOptions } from "@sectile/vue/temporal/temporal-provider";
import { DateField } from "@sectile/vue/temporal/date-field";
import { CalendarContent, CalendarInput, CalendarRoot } from "@sectile/vue/temporal/calendar";
import { DateRangeFieldRoot, DateRangeFieldStartInput, DateRangeFieldEndInput } from "@sectile/vue/temporal/date-range-field";
import { DatePickerRoot, DatePickerAnchor, DatePickerContent, DatePickerInput } from "@sectile/vue/temporal/date-picker";
import { DateTimeField } from "@sectile/vue/temporal/date-time-field";
import { DateTimeRangeFieldRoot, DateTimeRangeFieldStartInput, DateTimeRangeFieldEndInput } from "@sectile/vue/temporal/date-time-range-field";
import {
  DateTimePickerRoot, DateTimePickerAnchor, DateTimePickerDateTimeInput, DateTimePickerDateInput, DateTimePickerTimeInput,
  DateTimePickerTimeChoices, type DateTimeTimeChoicesSlotProps,
} from "@sectile/vue/temporal/date-time-picker";
import {
  DateTimeRangePickerRoot, DateTimeRangePickerAnchor,
  DateTimeRangePickerStartDateInput, DateTimeRangePickerEndDateInput,
  DateTimeRangePickerStartTimeInput, DateTimeRangePickerEndTimeInput,
  DateTimeRangePickerStartDateTimeInput, DateTimeRangePickerEndDateTimeInput,
  DateTimeRangePickerContent, DateTimeRangePickerGrid, DateTimeRangePickerCell, DateTimeRangePickerMonthCell, DateTimeRangePickerTimeChoices,
} from "@sectile/vue/temporal/date-time-range-picker";
import { TimeField } from "@sectile/vue/temporal/time-field";
import { TimeRangeFieldRoot, TimeRangeFieldStartInput, TimeRangeFieldEndInput } from "@sectile/vue/temporal/time-range-field";
import { DateRangePickerRoot, DateRangePickerAnchor, DateRangePickerStartInput, DateRangePickerEndInput, DateRangePickerContent, DateRangePickerGrid, DateRangePickerCell, DateRangePickerMonthCell } from "@sectile/vue/temporal/date-range-picker";
import { MonthPickerRoot, MonthPickerAnchor, MonthPickerInput } from "@sectile/vue/temporal/month-picker";
import { MonthRangePickerRoot, MonthRangePickerAnchor, MonthRangePickerStartInput, MonthRangePickerEndInput, MonthRangePickerContent, MonthRangePickerGrid, MonthRangePickerCell } from "@sectile/vue/temporal/month-range-picker";
import { RangeCalendarContent, RangeCalendarRoot, RangeCalendarGrid, RangeCalendarCell, RangeCalendarMonthCell, RangeCalendarStartInput, RangeCalendarEndInput } from "@sectile/vue/temporal/range-calendar";
import {
  TimePickerRoot, TimePickerColumn, TimePickerContent, TimePickerInput,
  TimePickerItem, TimePickerPortal, TimePickerTrigger,
  type TimePickerColumnProps, type TimePickerColumnSlotProps, type TimePickerContentSlotProps, type TimePickerExpose, type TimePickerRootSlotProps,
} from "@sectile/vue/temporal/time-picker";
import { YearPickerRoot, YearPickerAnchor, YearPickerInput } from "@sectile/vue/temporal/year-picker";
import { YearRangePickerRoot, YearRangePickerAnchor, YearRangePickerStartInput, YearRangePickerEndInput, YearRangePickerContent, YearRangePickerGrid, YearRangePickerCell } from "@sectile/vue/temporal/year-range-picker";
import { withClearableControl, withClearableModel } from "../clear/with-clearable";
import { controlFlag, useFieldClear } from "../clear/clearable";
import UIFieldClear from "../clear/UIFieldClear.vue";
import { withAnimatedOverlayPart } from "./overlay-motion-part";
import { definedControlAttrs } from "../control-attrs";
import { useCompositeValueForm } from "../form/composite-value";
import { withPolicyProps, type ClearablePolicyComponent } from "../policy-props";
import { timeColumnRecipe } from "./calendar-recipe";
import UIScrollFade from "../scroll/UIScrollFade.vue";
import { useScrollArea } from "../scroll/useScrollArea";
import { provideTemporalEditingFormat, withTemporalEditing, withTemporalEditingFormat, withTemporalInputAppearance } from "./temporal-input";
import {
  withCalendarDefaults, type CalendarFormComponent, type CalendarTimeModels, type ComposedCalendarComponent, type EditableDatePickerOptions,
  type PeriodPickerComponent, type RangeCalendarTimeModels,
} from "./temporal-composition";
import {
  calendarPolicyProps, datePolicyProps, dateTimeFieldPolicyProps, dateTimePickerPolicyProps,
  dateTimeRangePickerPolicyProps, timePolicyProps,
} from "./temporal-policy-props";
import { TemporalInputFormatProvider, temporalInputFormatsKey, withPickerInputPrecision, type TemporalInputFormats } from "./temporal-input-format";
import { withRangeGridPresentation, withRangeCellPresentation, withRangeContentPresentation } from "./temporal-range-presentation";
import { defaultTemporalFormatting, temporalDisplayFormatsKey, useTemporalDisplay, type TemporalDisplayFormats } from "./temporal-display";
import type { DateValue } from "@sectile/temporal/date-field";
import { createTimeFieldFormat, formatTimeFieldValue, type TimeFieldFormat, type TimeFieldPrecision, type TimeValue } from "@sectile/temporal/time-field";

export { useTemporalDisplay, type TemporalDisplayFormats } from "./temporal-display";
export * from "./temporal-controls";
export type { TemporalInputFormats } from "./temporal-input-format";
export { createDateFieldFormat as createUIDateFieldFormat } from "@sectile/temporal/date-field";
export { createDateTimeFieldFormat as createUIDateTimeFieldFormat, type DateTimeFieldFormat } from "@sectile/temporal/date-time-field";
export { createTimeFieldFormat as createUITimeFieldFormat, type TimeFieldFormat } from "@sectile/temporal/time-field";
export { default as UIDatePickerValue } from "./UIDatePickerValue.vue";
export { default as UIDateRangePickerValue } from "./UIDateRangePickerValue.vue";
export { UIDatePickerCell } from "./temporal-composition";

const fieldOptions = { placement: "inset", expose: ["element", "focus", "select"] } as const;
const rangeOptions = { placement: "end", label: "범위 지우기" } as const;

export const UIDateField: ClearablePolicyComponent<typeof DateField, typeof datePolicyProps> = withClearableModel(withPolicyProps(withTemporalEditing(DateField, "date"), datePolicyProps, fieldOptions.expose), null, fieldOptions);
const inheritedFormat = { formatFromParent: true } as const;
export const UIDateRangeFieldStartInput = withTemporalEditing(DateRangeFieldStartInput, "date", inheritedFormat);
export const UIDateRangeFieldEndInput = withTemporalEditing(DateRangeFieldEndInput, "date", inheritedFormat);
export const UIDatePickerInput = withTemporalEditing(DatePickerInput, "date", inheritedFormat);
export const UIDateTimeField: ClearablePolicyComponent<typeof DateTimeField, typeof dateTimeFieldPolicyProps> = withClearableModel(withPolicyProps(withTemporalEditing(DateTimeField, "date-time", { precision: "minute" }), dateTimeFieldPolicyProps, fieldOptions.expose), null, fieldOptions);
export const UIDateTimeRangeFieldStartInput = withTemporalEditing(DateTimeRangeFieldStartInput, "date-time", inheritedFormat);
export const UIDateTimeRangeFieldEndInput = withTemporalEditing(DateTimeRangeFieldEndInput, "date-time", inheritedFormat);
const UIDateTimePickerDateTimeInput = withTemporalEditing(DateTimePickerDateTimeInput, "date-time", inheritedFormat);
const UIDateTimePickerDateInput = withTemporalEditing(DateTimePickerDateInput, "date-time-date", inheritedFormat);
const UIDateTimePickerTimeInput = withTemporalEditing(DateTimePickerTimeInput, "date-time-time", inheritedFormat);
const UIDateTimeRangePickerStartDateInput = withTemporalEditing(DateTimeRangePickerStartDateInput, "date-time-date", inheritedFormat);
const UIDateTimeRangePickerEndDateInput = withTemporalEditing(DateTimeRangePickerEndDateInput, "date-time-date", inheritedFormat);
const UIDateTimeRangePickerStartTimeInput = withTemporalEditing(DateTimeRangePickerStartTimeInput, "date-time-time", inheritedFormat);
const UIDateTimeRangePickerEndTimeInput = withTemporalEditing(DateTimeRangePickerEndTimeInput, "date-time-time", inheritedFormat);
export const UITimeField: ClearablePolicyComponent<typeof TimeField, typeof timePolicyProps> = withClearableModel(withPolicyProps(withTemporalEditing(TimeField, "time", { precision: "minute" }), timePolicyProps, fieldOptions.expose), null, fieldOptions);
// TimePicker installs a reset owner of its own. The input connects the UI model's reset to that field.
const UITimePickerInput = withTemporalEditing(TimePickerInput, "time", { ...inheritedFormat, reconnectFormReset: true });
export const UITimeRangeFieldStartInput = withTemporalEditing(TimeRangeFieldStartInput, "time", inheritedFormat);
export const UITimeRangeFieldEndInput = withTemporalEditing(TimeRangeFieldEndInput, "time", inheritedFormat);

const InlineRangeGrid = withRangeGridPresentation(RangeCalendarGrid);
const InlineRangeCell = withCalendarDayLabel(withRangeCellPresentation(RangeCalendarCell));
const InlineRangeMonthCell = withRangeCellPresentation(RangeCalendarMonthCell);
export const UIDateRangePickerGrid: typeof DateRangePickerGrid = withRangeGridPresentation(DateRangePickerGrid);
export const UIDateRangePickerCell: typeof DateRangePickerCell = withCalendarDayLabel(withRangeCellPresentation(DateRangePickerCell));
export const UIDateRangePickerMonthCell: typeof DateRangePickerMonthCell = withRangeCellPresentation(DateRangePickerMonthCell);
const UIDateTimeRangePickerGrid: typeof DateTimeRangePickerGrid = withRangeGridPresentation(DateTimeRangePickerGrid);
const UIDateTimeRangePickerCell: typeof DateTimeRangePickerCell = withCalendarDayLabel(withRangeCellPresentation(DateTimeRangePickerCell));
const UIDateTimeRangePickerMonthCell: typeof DateTimeRangePickerMonthCell = withRangeCellPresentation(DateTimeRangePickerMonthCell);
const UIMonthRangePickerGrid: typeof MonthRangePickerGrid = withRangeGridPresentation(MonthRangePickerGrid);
const UIMonthRangePickerCell: typeof MonthRangePickerCell = withRangeCellPresentation(MonthRangePickerCell);
const UIYearRangePickerGrid: typeof YearRangePickerGrid = withRangeGridPresentation(YearRangePickerGrid);
const UIYearRangePickerCell: typeof YearRangePickerCell = withRangeCellPresentation(YearRangePickerCell);

export const UIDateRangePickerStartInput = withTemporalEditing(DateRangePickerStartInput, "date", inheritedFormat);
export const UIDateRangePickerEndInput = withTemporalEditing(DateRangePickerEndInput, "date", inheritedFormat);
const UIDateTimeRangePickerStartDateTimeInput: typeof DateTimeRangePickerStartDateTimeInput =
  withTemporalInputAppearance(DateTimeRangePickerStartDateTimeInput);
const UIDateTimeRangePickerEndDateTimeInput: typeof DateTimeRangePickerEndDateTimeInput =
  withTemporalInputAppearance(DateTimeRangePickerEndDateTimeInput);
const UIMonthPickerInput = withTemporalInputAppearance(MonthPickerInput, "YYYY-MM");
const UIMonthRangePickerStartInput = withTemporalInputAppearance(MonthRangePickerStartInput, "YYYY-MM");
const UIMonthRangePickerEndInput = withTemporalInputAppearance(MonthRangePickerEndInput, "YYYY-MM");
const UIYearPickerInput = withTemporalInputAppearance(YearPickerInput, "YYYY");
const UIYearRangePickerStartInput = withTemporalInputAppearance(YearRangePickerStartInput, "YYYY");
const UIYearRangePickerEndInput = withTemporalInputAppearance(YearRangePickerEndInput, "YYYY");

const RangeFieldDefaultParts = defineComponent({
  props: {
    start: { type: [Object, Function] as PropType<Component>, required: true },
    end: { type: [Object, Function] as PropType<Component>, required: true },
    startLabel: String,
    endLabel: String,
  },
  setup(props) {
    const { locale } = useTemporalDisplay();
    return () => {
      const korean = locale.value.startsWith("ko");
      return [
        h(props.start, { "aria-label": props.startLabel ?? (korean ? "시작" : "Start") }),
        h(props.end, { "aria-label": props.endLabel ?? (korean ? "종료" : "End") }),
      ];
    };
  },
});

function rangeFieldParts(start: Component, end: Component) {
  return (attrs: Record<string, unknown>) => [h(RangeFieldDefaultParts, {
    start, end,
    startLabel: (attrs.startLabel ?? attrs["start-label"]) as string | undefined,
    endLabel: (attrs.endLabel ?? attrs["end-label"]) as string | undefined,
  })];
}

export const UIDateRangeField: ClearablePolicyComponent<typeof DateRangeFieldRoot, typeof datePolicyProps> = withClearableModel(withPolicyProps(withTemporalEditingFormat(DateRangeFieldRoot), datePolicyProps), null, {
  ...rangeOptions,
  defaultParts: rangeFieldParts(UIDateRangeFieldStartInput, UIDateRangeFieldEndInput),
});
export const UITimeRangeField: ClearablePolicyComponent<typeof TimeRangeFieldRoot, typeof timePolicyProps> = withClearableModel(withPolicyProps(withTemporalEditingFormat(TimeRangeFieldRoot), timePolicyProps), null, {
  ...rangeOptions,
  defaultParts: rangeFieldParts(UITimeRangeFieldStartInput, UITimeRangeFieldEndInput),
});
export const UIDateTimeRangeField: ClearablePolicyComponent<typeof DateTimeRangeFieldRoot, typeof dateTimeFieldPolicyProps> = withClearableModel(withPolicyProps(withTemporalEditingFormat(DateTimeRangeFieldRoot), dateTimeFieldPolicyProps), null, {
  ...rangeOptions,
  defaultParts: rangeFieldParts(UIDateTimeRangeFieldStartInput, UIDateTimeRangeFieldEndInput),
});
export const UIDatePickerAnchor: typeof DatePickerAnchor = withClearableControl(DatePickerAnchor, "anchor");
export const UIDatePicker: ClearablePolicyComponent<CalendarFormComponent<typeof DatePickerRoot>, typeof calendarPolicyProps> = withClearableModel(withPolicyProps(withCalendarDefaults(withTemporalEditingFormat(DatePickerRoot), {
  anchor: UIDatePickerAnchor, inputs: [UIDatePickerInput],
}), calendarPolicyProps), null);
export const UIDateRangePickerAnchor: typeof DateRangePickerAnchor = withClearableControl(DateRangePickerAnchor, "anchor");
export const UIDateRangePickerContent: typeof DateRangePickerContent = withAnimatedOverlayPart(withRangeContentPresentation(DateRangePickerContent));
export const UIDateRangePicker: ClearablePolicyComponent<CalendarFormComponent<typeof DateRangePickerRoot, EditableDatePickerOptions>, typeof calendarPolicyProps> = withClearableModel(withPolicyProps(withCalendarDefaults<typeof DateRangePickerRoot, EditableDatePickerOptions>(withTemporalEditingFormat(DateRangePickerRoot), {
  anchor: UIDateRangePickerAnchor, content: withRangeContentPresentation(DateRangePickerContent), inputs: [UIDateRangePickerStartInput, UIDateRangePickerEndInput], summary: true,
  grid: UIDateRangePickerGrid, cell: UIDateRangePickerCell, monthCell: UIDateRangePickerMonthCell,
}), calendarPolicyProps), null, { label: "범위 지우기" });
const UIDateTimePickerAnchor: typeof DateTimePickerAnchor = withClearableControl(DateTimePickerAnchor, "anchor");
const DateTimePicker: typeof DateTimePickerRoot = withTemporalEditingFormat(withPickerInputPrecision(DateTimePickerRoot));
type DateTimePickerOptions<Layout extends string> = { timeChoices?: boolean; inputLayout?: Layout; portal?: boolean };
type SingleDateTimePickerOptions = DateTimePickerOptions<"split" | "combined">;
type RangeDateTimePickerOptions = DateTimePickerOptions<"summary" | "split"> & { summaryLayout?: "inline" | "stacked" };
const UIDateTimePickerTimeChoices: typeof DateTimePickerTimeChoices = withStyledTimeChoices(DateTimePickerTimeChoices);
const UIDateTimeRangePickerTimeChoices: typeof DateTimeRangePickerTimeChoices = withStyledTimeChoices(DateTimeRangePickerTimeChoices);
export const UIDateTimePicker: ClearablePolicyComponent<CalendarFormComponent<typeof DateTimePicker, SingleDateTimePickerOptions>, typeof dateTimePickerPolicyProps> = withClearableModel(withPolicyProps(withCalendarDefaults<typeof DateTimePicker, SingleDateTimePickerOptions>(DateTimePicker, {
  kind: "date-time", anchor: UIDateTimePickerAnchor, inputs: [UIDateTimePickerDateInput, UIDateTimePickerTimeInput],
  alternateInputs: [UIDateTimePickerDateTimeInput],
  timeChoices: UIDateTimePickerTimeChoices,
}), dateTimePickerPolicyProps), null);
const DateTimeRangePicker: typeof DateTimeRangePickerRoot = withTemporalEditingFormat(withPickerInputPrecision(DateTimeRangePickerRoot));

const UIDateTimeRangePickerAnchor: typeof DateTimeRangePickerAnchor = withClearableControl(DateTimeRangePickerAnchor, "anchor");
const UIDateTimeRangePickerContent: typeof DateTimeRangePickerContent = withRangeContentPresentation(DateTimeRangePickerContent);

function renderTimeItems(state: TimePickerColumnSlotProps) {
  return state.choices.map(choice => h(TimePickerItem, { key: choice.id, value: choice.id }, () => choice.label));
}

function withStyledTimeChoices<Part extends Component>(part: Part): Part {
  return defineComponent({
    inheritAttrs: false,
    setup(_, { attrs, slots }) {
      const { locale } = useTemporalDisplay();
      return () => h(part, attrs, {
        default: (state: DateTimeTimeChoicesSlotProps) => slots.default?.(state) ?? (state.empty
          ? h("p", { role: "status" }, locale.value.startsWith("ko") ? "선택할 수 있는 시간이 없습니다." : "No available times.")
          : state.columns.map(column => h(UITimePickerColumn, { key: column.part, part: column.part }, { default: renderTimeItems }))),
      });
    },
  }) as unknown as Part;
}

const TimePickerDefaultParts = defineComponent({
  props: { id: String, label: String, portal: Boolean, readonly: Boolean, requestClose: Function as PropType<() => void> },
  setup(props) {
    const { locale } = useTemporalDisplay();
    watch(() => props.readonly, readonly => { if (readonly) props.requestClose?.(); }, { flush: "post" });
    return () => {
      const korean = locale.value.startsWith("ko");
      const label = props.label ?? (korean ? "시간" : "Time");
      const popup = () => h(UITimePickerContent, { "aria-label": label }, {
        default: (state: TimePickerContentSlotProps) => state.columns.map(column =>
          h(UITimePickerColumn, { key: column.part, part: column.part }, { default: renderTimeItems })),
      });
      return [
        h(UITimePickerInput, { id: props.id, label }),
        !props.readonly && h(TimePickerTrigger, { "aria-label": korean ? "시간 선택 열기" : "Open time picker" }, () =>
          h(Clock, { "aria-hidden": true })),
        !props.readonly && (props.portal ? h(TimePickerPortal, null, popup) : popup()),
      ];
    };
  },
});
const InlineTimeField = defineComponent({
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
    const formatter = useTemporalEditingFormatter();
    const { locale } = useTemporalDisplay();
    const renderField = useCompositeValueForm(props, {
      focus: '[role="listbox"]',
      get requiredMessage() { return locale.value.startsWith("ko") ? "시간을 선택하세요." : "Choose a time."; },
      values() {
        if (!props.value) return [];
        const precision = props.precision ?? "minute";
        const format = formatter.timeFieldFormat(precision);
        return [formatTimeFieldValue(props.value, format ?? createTimeFieldFormat({ precision }))];
      },
    });
    return () => renderField(bindings => slots.default?.(bindings)[0]);
  },
});

type TimePickerInstance = InstanceType<typeof TimePickerRoot>;
type TimePickerWithInline = new () => Omit<TimePickerInstance, "$props" | "$slots"> & {
  $props: Omit<TimePickerInstance["$props"], "asChild"> & { id?: string; inline?: boolean; portal?: boolean };
};

const TimePickerComposition = defineComponent({
  inheritAttrs: false,
  props: { id: String, inline: Boolean, portal: Boolean, format: Object as PropType<TimeFieldFormat> },
  setup(props, { attrs, expose }) {
    provideTemporalEditingFormat(() => props.format);
    const clear = useFieldClear();
    const picker = shallowRef<TimePickerInstance>();
    expose({
      get element() { return picker.value?.element ?? null; },
      focus(options?: FocusOptions) {
        if (!props.inline) return picker.value?.focus(options);
        const root = picker.value?.$el;
        if (root instanceof HTMLElement) root.querySelector<HTMLElement>('[role="listbox"]')?.focus(options);
      },
      select: () => picker.value?.select(),
      requestClose: () => picker.value?.requestClose(),
      selectChoice: (...args: Parameters<TimePickerExpose["selectChoice"]>) => picker.value?.selectChoice(...args) ?? false,
    } satisfies TimePickerExpose);

    function renderPicker(bindings: Record<string, unknown>) {
      const framed = props.inline && clear?.enabled.value;
      return h(TimePickerRoot, mergeProps(bindings, {
        asChild: false,
        id: props.inline ? props.id : undefined,
        format: props.format,
        ref: picker,
        ...clearRecipe({ placement: framed ? "inline" : undefined }).frame,
      }), {
        default: (state: TimePickerRootSlotProps) => [
          props.inline ? state.parts.map(part => h(UITimePickerColumn, { part, key: part }, {
            default: renderTimeItems,
          })) : h(TimePickerDefaultParts, {
            id: props.id,
            label: attrs.label as string | undefined,
            portal: props.portal,
            readonly: state.readonly,
            requestClose: () => picker.value?.requestClose(),
          }),
          clear?.enabled.value ? h(UIFieldClear) : null,
        ],
      });
    }

    return () => {
      if (!props.inline) return renderPicker(attrs);
      const { name, form, required, disabled, readonly, ...visual } = attrs;
      return h(InlineTimeField, definedControlAttrs({
        name: name as string | undefined, form: form as string | undefined, required: controlFlag(required),
        disabled: controlFlag(disabled), readonly: controlFlag(readonly),
        value: attrs.modelValue as TimeValue | null, precision: attrs.precision as TimeFieldPrecision | undefined,
      }), { default: (bindings: Record<string, unknown>) => renderPicker({ ...visual, ...bindings }) });
    };
  },
}) as unknown as TimePickerWithInline;

const timePickerExpose = ["element", "focus", "select", "requestClose", "selectChoice"];
export const UITimePicker: ClearablePolicyComponent<TimePickerWithInline, typeof timePolicyProps> = withClearableModel(withPolicyProps(TimePickerComposition, timePolicyProps, timePickerExpose), null, { expose: timePickerExpose });

export const UICalendar: ClearablePolicyComponent<ComposedCalendarComponent<typeof CalendarRoot, CalendarTimeModels>, typeof calendarPolicyProps> = withClearableModel(withPolicyProps(withCalendarDefaults<typeof CalendarRoot, CalendarTimeModels>(CalendarRoot, {
  content: CalendarContent, inputs: [CalendarInput], timePicker: UITimePicker, inlineTime: "single",
}) as ComposedCalendarComponent<typeof CalendarRoot, CalendarTimeModels>, calendarPolicyProps), null, { label: "날짜 지우기" });

export const UIDateTimeRangePicker: ClearablePolicyComponent<CalendarFormComponent<typeof DateTimeRangePicker, RangeDateTimePickerOptions>, typeof dateTimeRangePickerPolicyProps> = withClearableModel(withPolicyProps(withCalendarDefaults<typeof DateTimeRangePicker, RangeDateTimePickerOptions>(DateTimeRangePicker, {
  kind: "date-time-range", anchor: UIDateTimeRangePickerAnchor, content: UIDateTimeRangePickerContent,
  inputs: [UIDateTimeRangePickerStartDateTimeInput, UIDateTimeRangePickerEndDateTimeInput], summary: true,
  alternateInputs: [UIDateTimeRangePickerStartDateInput, UIDateTimeRangePickerStartTimeInput, UIDateTimeRangePickerEndDateInput, UIDateTimeRangePickerEndTimeInput],
  grid: UIDateTimeRangePickerGrid, cell: UIDateTimeRangePickerCell, monthCell: UIDateTimeRangePickerMonthCell,
  timeChoices: UIDateTimeRangePickerTimeChoices,
}), dateTimeRangePickerPolicyProps), null, { label: "범위 지우기" });
const UIMonthPickerAnchor: typeof MonthPickerAnchor = withClearableControl(MonthPickerAnchor, "anchor");
export const UIMonthPicker: ClearablePolicyComponent<PeriodPickerComponent<typeof MonthPickerRoot>, typeof calendarPolicyProps> = withClearableModel(withPolicyProps(withCalendarDefaults<typeof MonthPickerRoot, EditableDatePickerOptions>(MonthPickerRoot, {
  kind: "month", anchor: UIMonthPickerAnchor, inputs: [UIMonthPickerInput], summary: true,
}) as PeriodPickerComponent<typeof MonthPickerRoot>, calendarPolicyProps), null);
const UIMonthRangePickerAnchor: typeof MonthRangePickerAnchor = withClearableControl(MonthRangePickerAnchor, "anchor");
const UIMonthRangePickerContent: typeof MonthRangePickerContent = withRangeContentPresentation(MonthRangePickerContent);
export const UIMonthRangePicker: ClearablePolicyComponent<PeriodPickerComponent<typeof MonthRangePickerRoot>, typeof calendarPolicyProps> = withClearableModel(withPolicyProps(withCalendarDefaults<typeof MonthRangePickerRoot, EditableDatePickerOptions>(MonthRangePickerRoot, {
  kind: "month", anchor: UIMonthRangePickerAnchor, content: UIMonthRangePickerContent, inputs: [UIMonthRangePickerStartInput, UIMonthRangePickerEndInput], summary: true,
  grid: UIMonthRangePickerGrid, monthCell: UIMonthRangePickerCell,
}) as PeriodPickerComponent<typeof MonthRangePickerRoot>, calendarPolicyProps), null, { label: "범위 지우기" });
const UIYearPickerAnchor: typeof YearPickerAnchor = withClearableControl(YearPickerAnchor, "anchor");
export const UIYearPicker: ClearablePolicyComponent<PeriodPickerComponent<typeof YearPickerRoot>, typeof calendarPolicyProps> = withClearableModel(withPolicyProps(withCalendarDefaults<typeof YearPickerRoot, EditableDatePickerOptions>(YearPickerRoot, {
  kind: "year", anchor: UIYearPickerAnchor, inputs: [UIYearPickerInput], summary: true,
}) as PeriodPickerComponent<typeof YearPickerRoot>, calendarPolicyProps), null);
const UIYearRangePickerAnchor: typeof YearRangePickerAnchor = withClearableControl(YearRangePickerAnchor, "anchor");
const UIYearRangePickerContent: typeof YearRangePickerContent = withRangeContentPresentation(YearRangePickerContent);
export const UIYearRangePicker: ClearablePolicyComponent<PeriodPickerComponent<typeof YearRangePickerRoot>, typeof calendarPolicyProps> = withClearableModel(withPolicyProps(withCalendarDefaults<typeof YearRangePickerRoot, EditableDatePickerOptions>(YearRangePickerRoot, {
  kind: "year", anchor: UIYearRangePickerAnchor, content: UIYearRangePickerContent, inputs: [UIYearRangePickerStartInput, UIYearRangePickerEndInput], summary: true,
  grid: UIYearRangePickerGrid, yearCell: UIYearRangePickerCell,
}) as PeriodPickerComponent<typeof YearRangePickerRoot>, calendarPolicyProps), null, { label: "범위 지우기" });

export type { DateValue } from "@sectile/vue/temporal/calendar";
export type { TimeValue } from "@sectile/temporal/time-field";
export type { DateTimeValue, DateTimeRange } from "@sectile/temporal/date-time-field";
export {
  useTemporalReferenceDate,
  useTemporalFormatter,
} from "@sectile/vue/temporal/temporal-provider";

export interface TemporalProviderProps {
  formatting?: Partial<TemporalFormatterOptions>;
  formats?: TemporalDisplayFormats;
  inputFormats?: TemporalInputFormats;
  referenceDate?: DateValue;
  referenceInstant?: number;
}

export const UITemporalProvider = defineComponent({
  name: "UITemporalProvider",
  inheritAttrs: false,
  props: {
    formatting: Object as PropType<TemporalProviderProps["formatting"]>,
    formats: Object as PropType<TemporalProviderProps["formats"]>,
    inputFormats: Object as PropType<TemporalProviderProps["inputFormats"]>,
    referenceDate: Object as PropType<TemporalProviderProps["referenceDate"]>,
    referenceInstant: Number,
  },
  setup(props, { slots }) {
    const inherited = useTemporalFormatter();
    const inheritedFormats = inject(temporalDisplayFormatsKey, undefined);
    const inheritedInputFormats = inject(temporalInputFormatsKey, undefined);
    const inputFormats = computed(() => {
      const parent = inheritedInputFormats?.value;
      const local = props.inputFormats;
      if (!local) return parent;
      return {
        date: local.date ? { ...parent?.date, ...local.date } : parent?.date,
        time: local.time ? { ...parent?.time, ...local.time } : parent?.time,
        dateTime: local.dateTime ? { ...parent?.dateTime, ...local.dateTime } : parent?.dateTime,
      };
    });
    provide(temporalInputFormatsKey, inputFormats);
    provide(temporalDisplayFormatsKey, computed(() => props.formats
      ? { ...inheritedFormats?.value, ...props.formats }
      : inheritedFormats?.value));

    return () => h(TemporalProvider, {
      referenceDate: props.referenceDate,
      referenceInstant: props.referenceInstant,
      formatting: props.formatting || !inherited.value || inputFormats.value ? {
        locale: props.formatting?.locale ?? inherited.value?.locale ?? defaultTemporalFormatting.locale,
        timeZone: props.formatting?.timeZone ?? inherited.value?.timeZone ?? defaultTemporalFormatting.timeZone,
      } : undefined,
    }, {
      default: () => h(TemporalInputFormatProvider, null, slots),
    });
  },
});

// Sectile's range calendar shares the date range picker's positioning options.
// Keep inline content in flow by default, including after hydration.
const InlineRangeCalendar = defineComponent({
  name: "UIRangeCalendar",
  inheritAttrs: false,
  __sectileFormLabelMode: "labelledby",
  setup(_, { attrs, slots }) {
    return () => h(RangeCalendarRoot, { position: false, ...attrs }, slots);
  },
}) as typeof RangeCalendarRoot;
const InlineRangeCalendarContent: typeof RangeCalendarContent = withRangeContentPresentation(RangeCalendarContent);
export const UIRangeCalendar: ClearablePolicyComponent<ComposedCalendarComponent<typeof RangeCalendarRoot, RangeCalendarTimeModels>, typeof calendarPolicyProps> = withClearableModel(withPolicyProps(withCalendarDefaults<typeof RangeCalendarRoot, RangeCalendarTimeModels>(InlineRangeCalendar, {
  content: InlineRangeCalendarContent, inputs: [RangeCalendarStartInput, RangeCalendarEndInput],
  grid: InlineRangeGrid, cell: InlineRangeCell, monthCell: InlineRangeMonthCell,
  timePicker: UITimePicker, inlineTime: "range",
}) as ComposedCalendarComponent<typeof RangeCalendarRoot, RangeCalendarTimeModels>, calendarPolicyProps), null, { label: "범위 지우기" });
export {
  DatePickerPortal as UIDatePickerPortal,
  DatePickerGrid as UIDatePickerGrid,
  DatePickerMonthCell as UIDatePickerMonthCell,
  DatePickerWeekViewTrigger as UIDatePickerWeekViewTrigger,
  DatePickerMonthViewTrigger as UIDatePickerMonthViewTrigger,
  DatePickerYearViewTrigger as UIDatePickerYearViewTrigger,
} from "@sectile/vue/temporal/date-picker";
export const UIDatePickerContent: typeof DatePickerContent = withAnimatedOverlayPart(DatePickerContent);
export {
  DateRangePickerPortal as UIDateRangePickerPortal,
  DateRangePickerWeekViewTrigger as UIDateRangePickerWeekViewTrigger,
  DateRangePickerMonthViewTrigger as UIDateRangePickerMonthViewTrigger,
  DateRangePickerYearViewTrigger as UIDateRangePickerYearViewTrigger,
} from "@sectile/vue/temporal/date-range-picker";
const TimePopup = withAnimatedOverlayPart(TimePickerContent);
const UITimePickerContent = defineComponent({
  name: "UITimePickerContent",
  inheritAttrs: false,
  setup(_, { attrs, slots }) {
    return () => h(TimePopup, attrs, {
      default: (state: TimePickerContentSlotProps) => slots.default?.({
        ...state,
        columns: state.columns.map(column => ({ ...column, choices: column.choices.filter(choice => !choice.disabled) })),
      }),
    });
  },
}) as unknown as typeof TimePickerContent;

type TimePickerColumnInstance = InstanceType<typeof TimePickerColumn>;

const UITimePickerColumn = defineComponent({
  name: "UITimePickerColumn",
  inheritAttrs: false,
  props: {
    part: { type: String as PropType<TimePickerColumnProps["part"]>, required: true },
    label: String,
  },
  setup(props, { attrs, slots }) {
    const { locale } = useTemporalDisplay();
    const formatter = useTemporalEditingFormatter();
    const listbox = shallowRef<HTMLElement>();
    const { state: scrollState, scrollToElement } = useScrollArea(listbox);
    const centerSelection = () => {
      const selected = listbox.value?.querySelector('[role="option"][aria-selected="true"]');
      if (selected) scrollToElement(selected, { axis: "vertical", align: "center" });
    };
    watch([() => listbox.value, () => scrollState.value.height > 0], ([column, visible]) => {
      if (column && visible) centerSelection();
    }, { flush: "post" });
    watch(listbox, (column, _, onCleanup) => {
      if (!column) return;
      const activeChoice = new MutationObserver(() => {
        if (!column.matches(":focus")) return;
        const active = column.getAttribute("aria-activedescendant");
        if (active) scrollToElement(column.ownerDocument.getElementById(active), { axis: "vertical" });
      });
      activeChoice.observe(column, { attributeFilter: ["aria-activedescendant"] });
      onCleanup(() => activeChoice.disconnect());
    }, { flush: "post" });
    const label = computed(() => {
      if (props.label !== undefined) return props.label;
      const { part } = props;
      if (part === "dayPeriod") {
        const format = formatter.timeFieldFormat("minute");
        return format?.dayPeriods?.join(" / ") || "AM / PM";
      }
      const korean = { hour: "시", minute: "분", second: "초", millisecond: "밀리초" };
      if (locale.value.startsWith("ko")) return korean[part];
      return new Intl.NumberFormat(locale.value, { style: "unit", unit: part })
        .formatToParts(1).find(part => part.type === "unit")?.value ?? part;
    });
    return () => h("div", timeColumnRecipe({ part: props.part }).root, [
      label.value ? h("span", { class: "ui-time-picker-column__label", "aria-hidden": "true" }, label.value) : null,
      h(UIScrollFade, {
        class: "ui-time-picker-column__viewport",
        state: scrollState.value,
        edges: ["top", "bottom"],
      }, {
        default: () => h(TimePickerColumn, {
          ...mergeProps(attrs, {
            onVnodeMounted({ el }: { el: unknown }) {
              if (el instanceof HTMLElement) listbox.value = el;
            },
            onVnodeBeforeUnmount() {
              listbox.value = undefined;
            },
          }),
          part: props.part,
          label: label.value,
        }, {
          default: (state: TimePickerColumnSlotProps) => slots.default?.({
            ...state,
            choices: state.choices.filter(choice => !choice.disabled),
          }),
        }),
      }),
    ]);
  },
}) as unknown as new () => Omit<TimePickerColumnInstance, "$props"> & {
  $props: Omit<TimePickerColumnInstance["$props"], "label"> & { label?: string };
};
