import { computed, defineComponent, h, inject, mergeProps, provide, shallowRef, watch, type Component, type PropType } from "vue";
import { omitComponentListeners, type ComponentEventListeners, type ReplaceEventListeners } from "../../component.events";
import { forwardOverlayEvents, type OverlayRootListeners, type OverlayEvents } from "../overlay/overlay.events";
import { withCalendarDayLabel } from "./calendar.day";
import { TemporalProvider, useTemporalEditingFormatter, useTemporalFormatter, type TemporalFormatterOptions } from "@sectile/vue/temporal/temporal-provider";
import { DateField } from "@sectile/vue/temporal/date-field";
import { provideFormBoundary } from "@sectile/vue/form-boundary";
import { PopoverContent, PopoverPortal, PopoverRoot, PopoverTrigger, type PopoverRootSlotProps } from "@sectile/vue/popover";
import { CalendarContent, CalendarInput, CalendarRoot } from "@sectile/vue/temporal/calendar";
import { DatePickerRoot, DatePickerAnchor, DatePickerContent, DatePickerInput } from "@sectile/vue/temporal/date-picker";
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
import { TimeRangeFieldRoot, TimeRangeFieldStartInput, TimeRangeFieldEndInput, type TimeRangeFieldRootSlotProps } from "@sectile/vue/temporal/time-range-field";
import { DateRangePickerRoot, DateRangePickerAnchor, DateRangePickerStartInput, DateRangePickerEndInput, DateRangePickerContent, DateRangePickerGrid, DateRangePickerCell, DateRangePickerMonthCell } from "@sectile/vue/temporal/date-range-picker";
import { MonthPickerRoot, MonthPickerAnchor, MonthPickerInput } from "@sectile/vue/temporal/month-picker";
import { MonthRangePickerRoot, MonthRangePickerAnchor, MonthRangePickerStartInput, MonthRangePickerEndInput, MonthRangePickerContent, MonthRangePickerGrid, MonthRangePickerCell } from "@sectile/vue/temporal/month-range-picker";
import { RangeCalendarContent, RangeCalendarRoot, RangeCalendarGrid, RangeCalendarCell, RangeCalendarMonthCell, RangeCalendarStartInput, RangeCalendarEndInput } from "@sectile/vue/temporal/range-calendar";
import {
  TimePickerRoot, TimePickerColumn, TimePickerContent, TimePickerInput,
  TimePickerItem, TimePickerPortal, TimePickerTrigger, provideTimePickerColumns,
  type TimePickerColumnProps, type TimePickerColumnSlotProps, type TimePickerContentSlotProps, type TimePickerExpose, type TimePickerRootSlotProps,
} from "@sectile/vue/temporal/time-picker";
import { YearPickerRoot, YearPickerAnchor, YearPickerInput } from "@sectile/vue/temporal/year-picker";
import { YearRangePickerRoot, YearRangePickerAnchor, YearRangePickerStartInput, YearRangePickerEndInput, YearRangePickerContent, YearRangePickerGrid, YearRangePickerCell } from "@sectile/vue/temporal/year-range-picker";
import { withClearableControl, withClearableModel, withControlModel } from "../clear/with.clearable";
import { useFieldClear } from "../clear/clearable";
import UIFieldClear from "../clear/UIFieldClear.vue";
import { withAnimatedOverlayPart } from "../overlay/overlay.motion-part";
import { controlFlag, definedControlAttrs } from "../shared/control.attrs";
import { controlSizeProp, type WithControlSize } from "../shared/control.recipes";
import { useCompositeValueForm } from "../form/composite.value";
import { withPolicyProps, type ClearablePolicyComponent, type WithPolicyProps } from "../shared/policy.props";
import { timeColumnRecipe } from "./calendar.recipe";
import UIScrollFade from "../scroll/UIScrollFade.vue";
import { useScrollArea } from "../scroll/scroll.area-controller";
import { provideTemporalEditingFormat, useTemporalEditingFormat, withTemporalEditing, withTemporalEditingFormat, withTemporalInputAppearance } from "./temporal.input";
import { closeOnTimeChoiceEscape, withTemporalPickerAnchor, withTimePickerTrigger } from "./temporal.controls";
import { nativeTemporalStyle, temporalFrameStyle } from "./temporal.field-recipe";
import {
  datePickerUnmountOnExit, withCalendarDefaults, type CalendarFormComponent, type CalendarPickerOptions, type CalendarTimeModels,
  type ComposedCalendarComponent, type RangeCalendarTimeModels, type TimeChoiceMode,
} from "./temporal.composition";
import {
  calendarPolicyProps, dateTimePickerPolicyProps,
  dateTimeRangePickerPolicyProps, timePolicyProps,
} from "./temporal.policy-props";
import { TemporalInputFormatProvider, temporalInputFormatsKey, timeChoiceFormats, withPickerInputPrecision, type TemporalInputFormats } from "./temporal.input-format";
import { withRangeGridPresentation, withRangeCellPresentation, withRangeContentPresentation } from "./temporal.range-presentation";
import { defaultTemporalFormatting, temporalDisplayFormatsKey, useTemporalDisplay, type TemporalDisplayFormats } from "./temporal.display";
import type { DateFieldGranularity, DateValue } from "@sectile/temporal/date-field";
import { compareTimeValues, createTimeFieldFormat, formatTimeFieldValue, parseTimeFieldValue, type TimeFieldFormat, type TimeFieldPolicies, type TimeFieldPrecision, type TimeValue } from "@sectile/temporal/time-field";
import { timeChoicePrecision, tryCreateTimePicker, type TimePickerState } from "@sectile/temporal/time-picker";
import { tryCreateTimeRange, type TimeRange } from "@sectile/temporal/time-range-field";

export { useTemporalDisplay, type TemporalDisplayFormats } from "./temporal.display";
export * from "./temporal.controls";
export type { TemporalInputFormats } from "./temporal.input-format";
export { createDateFieldFormat as createUIDateFieldFormat } from "@sectile/temporal/date-field";
export { createDateTimeFieldFormat as createUIDateTimeFieldFormat, type DateTimeFieldFormat } from "@sectile/temporal/date-time-field";
export { createTimeFieldFormat as createUITimeFieldFormat, type TimeFieldFormat } from "@sectile/temporal/time-field";
export { default as UIDatePickerValue } from "./UIDatePickerValue.vue";
export { default as UIDateRangePickerValue } from "./UIDateRangePickerValue.vue";
export { UIDatePickerCell } from "./temporal.composition";

const inheritedFormat = { formatFromParent: true } as const;
export const UIDatePickerInput = withTemporalEditing(DatePickerInput, "date", inheritedFormat);
const UIDateTimePickerDateTimeInput = withTemporalEditing(DateTimePickerDateTimeInput, "date-time", inheritedFormat);
const UIDateTimePickerDateInput = withTemporalEditing(DateTimePickerDateInput, "date-time-date", inheritedFormat);
const UIDateTimePickerTimeInput = withTemporalEditing(DateTimePickerTimeInput, "date-time-time", inheritedFormat);
const UIDateTimeRangePickerStartDateInput = withTemporalEditing(DateTimeRangePickerStartDateInput, "date-time-date", inheritedFormat);
const UIDateTimeRangePickerEndDateInput = withTemporalEditing(DateTimeRangePickerEndDateInput, "date-time-date", inheritedFormat);
const UIDateTimeRangePickerStartTimeInput = withTemporalEditing(DateTimeRangePickerStartTimeInput, "date-time-time", inheritedFormat);
const UIDateTimeRangePickerEndTimeInput = withTemporalEditing(DateTimeRangePickerEndTimeInput, "date-time-time", inheritedFormat);
// TimePicker installs a reset owner of its own. The input connects the UI model's reset to that field.
const UITimePickerInput = withTemporalEditing(TimePickerInput, "time", { ...inheritedFormat, reconnectFormReset: true });
const timeRangeEditing = { ...inheritedFormat, fitPrecision: "millisecond" } as const;
export const UITimeRangeFieldStartInput = withTemporalEditing(TimeRangeFieldStartInput, "time", timeRangeEditing);
export const UITimeRangeFieldEndInput = withTemporalEditing(TimeRangeFieldEndInput, "time", timeRangeEditing);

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

export const UIDateRangeFieldStartInput = withTemporalEditing(DateRangePickerStartInput, "date", inheritedFormat);
export const UIDateRangeFieldEndInput = withTemporalEditing(DateRangePickerEndInput, "date", inheritedFormat);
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

export const UIDatePickerAnchor: typeof DatePickerAnchor = withTemporalPickerAnchor(DatePickerAnchor);
type DateFieldOptions = CalendarPickerOptions & { granularity?: DateFieldGranularity; native?: boolean };
type DateRangeFieldOptions = CalendarPickerOptions & {
  granularity?: DateFieldGranularity; inputLayout?: "summary"; startLabel?: string; endLabel?: string;
};
const DayField: CalendarFormComponent<typeof DatePickerRoot, DateFieldOptions> = withCalendarDefaults(withTemporalEditingFormat(DatePickerRoot), {
  anchor: UIDatePickerAnchor, inputs: [UIDatePickerInput],
});
export const UIDateRangePickerAnchor: typeof DateRangePickerAnchor = withTemporalPickerAnchor(DateRangePickerAnchor);
export const UIDateRangePickerContent: typeof DateRangePickerContent = withAnimatedOverlayPart(withRangeContentPresentation(DateRangePickerContent));
const DayRangeField: CalendarFormComponent<typeof DateRangePickerRoot, DateRangeFieldOptions> = withCalendarDefaults(withTemporalEditingFormat(DateRangePickerRoot), {
  anchor: UIDateRangePickerAnchor, content: withRangeContentPresentation(DateRangePickerContent), inputs: [UIDateRangeFieldStartInput, UIDateRangeFieldEndInput],
  grid: UIDateRangePickerGrid, cell: UIDateRangePickerCell, monthCell: UIDateRangePickerMonthCell,
});
const UIDateTimePickerAnchor: typeof DateTimePickerAnchor = withTemporalPickerAnchor(DateTimePickerAnchor);
const DateTimePicker: typeof DateTimePickerRoot = withTemporalEditingFormat(withPickerInputPrecision(DateTimePickerRoot));
type DateTimePickerOptions<Layout extends string> = CalendarPickerOptions & { timeChoices?: TimeChoiceMode; inputLayout?: Layout };
type SingleDateTimePickerOptions = DateTimePickerOptions<"split" | "combined">;
type RangeDateTimePickerOptions = DateTimePickerOptions<"summary" | "split"> & {
  summaryLayout?: "inline" | "stacked"; startLabel?: string; endLabel?: string;
};
const UIDateTimePickerTimeChoices: typeof DateTimePickerTimeChoices = withStyledTimeChoices(DateTimePickerTimeChoices);
const UIDateTimeRangePickerTimeChoices: typeof DateTimeRangePickerTimeChoices = withStyledTimeChoices(DateTimeRangePickerTimeChoices);
export const UIDateTimeField: ClearablePolicyComponent<CalendarFormComponent<typeof DateTimePicker, SingleDateTimePickerOptions>, typeof dateTimePickerPolicyProps> = withClearableModel(withPolicyProps(withCalendarDefaults<typeof DateTimePicker, SingleDateTimePickerOptions>(DateTimePicker, {
  kind: "date-time", anchor: UIDateTimePickerAnchor, inputs: [UIDateTimePickerDateInput, UIDateTimePickerTimeInput],
  alternateInputs: [UIDateTimePickerDateTimeInput],
  timeChoices: UIDateTimePickerTimeChoices,
}), dateTimePickerPolicyProps), null);
const DateTimeRangePicker: typeof DateTimeRangePickerRoot = withTemporalEditingFormat(withPickerInputPrecision(DateTimeRangePickerRoot));

const UIDateTimeRangePickerAnchor: typeof DateTimeRangePickerAnchor = withTemporalPickerAnchor(DateTimeRangePickerAnchor);
const UIDateTimeRangePickerContent: typeof DateTimeRangePickerContent = withRangeContentPresentation(DateTimeRangePickerContent);

function renderTimeItems(state: TimePickerColumnSlotProps) {
  return state.choices.map(choice => h(TimePickerItem, { key: choice.id, value: choice.id }, () => choice.label));
}

function renderTimeColumn(part: TimePickerColumnProps["part"], { disabled, readonly }: { disabled?: boolean; readonly?: boolean } = {}) {
  return h(UITimePickerColumn, {
    key: part, part,
    "aria-disabled": disabled || undefined,
    "aria-readonly": readonly && !disabled || undefined,
  }, { default: renderTimeItems });
}

function timePickerOverlayEvents(requestClose: () => void) {
  let closingFromEscape = false;
  return {
    forward: forwardOverlayEvents(reason => closingFromEscape ? "escape" : reason),
    closeFromTimeChoice(event: KeyboardEvent) {
      closeOnTimeChoiceEscape(event, () => {
        closingFromEscape = true;
        try { requestClose(); } finally { closingFromEscape = false; }
      });
    },
  };
}

function withStyledTimeChoices<Part extends Component>(part: Part): Part {
  return defineComponent({
    inheritAttrs: false,
    props: { hourOnly: Boolean, format: Object as PropType<TimeFieldFormat> },
    setup(props, { attrs, slots }) {
      const { locale } = useTemporalDisplay();
      const formats = computed(() => props.format ? { time: timeChoiceFormats(props.format) } : undefined);
      const renderChoices = () => h(part, mergeProps({ class: "ui-temporal-time-choices" }, attrs), {
        default: (state: DateTimeTimeChoicesSlotProps) => slots.default?.(state) ?? (state.empty
          ? h("p", { role: "status" }, locale.value.startsWith("ko") ? "선택할 수 있는 시간이 없습니다." : "No available times.")
          : state.columns
            .filter(({ part }) => !props.hourOnly || part === "hour" || part === "dayPeriod")
            .map(column => renderTimeColumn(column.part, state))),
      });
      return () => formats.value ? h(TemporalProvider, { editingFormats: formats.value }, { default: renderChoices }) : renderChoices();
    },
  }) as unknown as Part;
}

const TimeFieldTrigger = withTimePickerTrigger(TimePickerTrigger);
const TimeRangeFieldTrigger = withTimePickerTrigger(PopoverTrigger, true);

const TimePickerDefaultParts = defineComponent({
  props: { id: String, label: String, picker: Boolean, portal: Boolean, readonly: Boolean, open: Boolean, unmountOnExit: Boolean,
    closeFromTimeChoice: Function as PropType<(event: KeyboardEvent) => void>, requestClose: { type: Function as PropType<() => void>, required: true } },
  setup(props) {
    const { locale } = useTemporalDisplay();
    const canOpen = computed(() => props.picker && !props.readonly);
    watch(canOpen, enabled => { if (!enabled && props.open) props.requestClose(); }, { flush: "post" });
    return () => {
      const korean = locale.value.startsWith("ko");
      const label = props.label ?? (korean ? "시간" : "Time");
      const popup = () => h(UITimePickerContent, {
        "aria-label": label, unmountOnExit: props.unmountOnExit, contentOpen: props.open,
        class: "ui-time-picker__content",
        onKeydownCapture: props.closeFromTimeChoice,
      }, {
        default: (state: TimePickerContentSlotProps) => state.columns.map(column => renderTimeColumn(column.part, state)),
      });
      return [
        h(UITimePickerInput, { id: props.id, label }),
        canOpen.value && h(TimeFieldTrigger),
        canOpen.value && (props.portal ? h(TimePickerPortal, null, popup) : popup()),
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
type TimePickerWithInline = new () => Omit<TimePickerInstance, "$props" | "$slots" | "$emit"> & {
  $props: ReplaceEventListeners<TimePickerInstance["$props"], "asChild" | OverlayRootListeners, OverlayEvents>
    & CalendarPickerOptions & { id?: string; inline?: boolean };
};

const TimePickerComposition = defineComponent({
  inheritAttrs: false,
  props: { id: String, inline: Boolean, picker: Boolean, portal: Boolean, unmountOnExit: Boolean, size: controlSizeProp, format: Object as PropType<TimeFieldFormat> },
  setup(props, { attrs, expose }) {
    provideTemporalEditingFormat(() => props.format, () => attrs.precision as TimeFieldPrecision | undefined);
    const clear = useFieldClear();
    const picker = shallowRef<TimePickerInstance>();
    const requestClose = () => picker.value?.requestClose();
    const { forward, closeFromTimeChoice } = timePickerOverlayEvents(requestClose);
    expose({
      get element() { return picker.value?.element ?? null; },
      focus(options?: FocusOptions) {
        if (!props.inline) return picker.value?.focus(options);
        const root = picker.value?.$el;
        if (root instanceof HTMLElement) root.querySelector<HTMLElement>('[role="listbox"]')?.focus(options);
      },
      select: () => picker.value?.select(),
      requestClose,
      selectChoice: (...args: Parameters<TimePickerExpose["selectChoice"]>) => picker.value?.selectChoice(...args) ?? false,
    } satisfies TimePickerExpose);

    function renderPicker(bindings: Record<string, unknown>) {
      return h(TimePickerRoot, mergeProps(props.inline ? {} : temporalFrameStyle(props.size), {
        ...forward(bindings),
        asChild: false,
        id: props.inline ? props.id : undefined,
        format: props.format,
        ref: picker,
      }), {
        default: (state: TimePickerRootSlotProps) => [
          props.inline ? state.parts.map(part => renderTimeColumn(part, state)) : h(TimePickerDefaultParts, {
            id: props.id,
            label: attrs.label as string | undefined,
            picker: props.picker,
            portal: props.portal,
            readonly: state.readonly,
            open: state.open,
            unmountOnExit: props.unmountOnExit,
            closeFromTimeChoice: controlFlag(attrs.closeOnEscape ?? attrs["close-on-escape"]) === false ? undefined : closeFromTimeChoice,
            requestClose,
          }),
          !props.inline && clear?.enabled.value ? h(UIFieldClear) : null,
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
export const UITimeField: ClearablePolicyComponent<TimePickerWithInline, typeof timePolicyProps> = withClearableModel(withPolicyProps(TimePickerComposition, timePolicyProps, timePickerExpose), null, { expose: timePickerExpose });

type TimeRangeEndpoint = "start" | "end";
type TimeRangeDraft = Record<TimeRangeEndpoint, TimeValue | null>;

function timeInBounds(value: TimeValue | null, { min, max }: TimeFieldPolicies): TimeValue | null {
  if (value && (!min || compareTimeValues(value, min) >= 0) && (!max || compareTimeValues(value, max) <= 0)) return value;
  return null;
}

const emptyTimeChoices: TimePickerState = { value: null, columns: [] };
const TimeRangeEndpointChoices = defineComponent({
  props: {
    label: { type: String, required: true },
    value: Object as PropType<TimeValue | null>,
    format: { type: Object as PropType<TimeFieldFormat>, required: true },
    bounds: { type: Object as PropType<Pick<TimeFieldPolicies, "min" | "max">>, required: true },
  },
  emits: { select: (_value: TimeValue) => true },
  setup(props, { emit }) {
    const { locale } = useTemporalDisplay();
    const model = computed(() => {
      const result = tryCreateTimePicker({ ...props.bounds, format: props.format });
      return result.ok ? result.value : null;
    });
    const value = computed(() => timeInBounds(props.value ?? null, props.bounds));
    const state = computed(() => {
      const result = model.value?.resolve(value.value);
      return result?.ok ? result.value : emptyTimeChoices;
    });
    provideTimePickerColumns({
      model, state, disabled: computed(() => model.value === null),
      readonly: computed(() => false), composing: computed(() => false),
      selectChoice(part, choice) {
        const result = model.value?.select(value.value, part, choice);
        if (!result?.ok) return false;
        emit("select", result.value);
        return true;
      },
    });
    return () => h("div", { class: "ui-temporal-picker__time", role: "group", "aria-label": props.label }, [
      h("span", { class: "ui-field-label", "aria-hidden": true }, props.label),
      state.value.columns.length
        ? h("div", { class: "ui-temporal-time-choices" }, state.value.columns.map(({ part }) => renderTimeColumn(part)))
        : h("p", { role: "status" }, locale.value.startsWith("ko") ? "선택할 수 있는 시간이 없습니다." : "No available times."),
    ]);
  },
});

const TimeRangePickerChoices = defineComponent({
  props: {
    startText: { type: String, required: true }, endText: { type: String, required: true },
    startLabel: { type: String, required: true }, endLabel: { type: String, required: true },
    format: Object as PropType<TimeFieldFormat>,
    policies: Object as PropType<TimeFieldPolicies>,
  },
  emits: { select: (_value: TimeRange) => true },
  setup(props, { emit }) {
    provideFormBoundary();
    const draft = shallowRef<TimeRangeDraft>();
    watch(() => [props.startText, props.endText, props.format, props.policies], () => { draft.value = undefined; });

    function readTime(text: string) {
      const result = parseTimeFieldValue(text, props.format);
      return result.ok ? timeInBounds(result.value, props.policies ?? {}) : null;
    }

    const values = computed(() => draft.value ?? { start: readTime(props.startText), end: readTime(props.endText) });
    const choiceFormat = computed(() => props.format ?? createTimeFieldFormat({
      precision: timeChoicePrecision("minute", values.value.start, values.value.end, props.policies?.min, props.policies?.max),
    }));
    function select(endpoint: TimeRangeEndpoint, value: TimeValue | null) {
      if (!value) return;
      const next = { ...values.value, [endpoint]: value };
      if (next.start && next.end) {
        const result = tryCreateTimeRange(next.start, next.end);
        if (result.ok) {
          draft.value = undefined;
          emit("select", result.value);
        }
      } else draft.value = next;
    }

    function renderEndpoint(endpoint: TimeRangeEndpoint, label: string) {
      const { start, end } = values.value;
      return h(TimeRangeEndpointChoices, {
        label, value: values.value[endpoint], format: choiceFormat.value,
        bounds: { min: endpoint === "end" && start ? start : props.policies?.min, max: endpoint === "start" && end ? end : props.policies?.max },
        onSelect: value => select(endpoint, value),
      });
    }

    return () => h("div", { class: "ui-time-range-picker__choices" }, [
      renderEndpoint("start", props.startLabel), renderEndpoint("end", props.endLabel),
    ]);
  },
});

const TimeRangeEditor = withTemporalEditingFormat(TimeRangeFieldRoot);
const TimeRangePickerContent = withAnimatedOverlayPart(PopoverContent);
type TimeRangePickerOptions = CalendarPickerOptions & {
  open?: boolean; defaultOpen?: boolean; "onUpdate:open"?: (value: boolean) => void; closeOnEscape?: boolean;
} & ComponentEventListeners<OverlayEvents>;
type TimeRangeWithPicker = CalendarFormComponent<typeof TimeRangeFieldRoot, TimeRangePickerOptions>;

const TimeRangeFieldComposition = defineComponent({
  inheritAttrs: false,
  __sectileFormLabelMode: "labelledby",
  props: {
    picker: Boolean, portal: Boolean, unmountOnExit: { type: Boolean, default: true }, size: controlSizeProp,
    open: { type: Boolean, default: undefined }, defaultOpen: Boolean,
    closeOnEscape: { type: Boolean, default: true },
  },
  emits: { "update:modelValue": (_value: TimeRange | null) => true, "update:open": (_open: boolean) => true },
  setup(props, { attrs, emit, slots }) {
    const { locale } = useTemporalDisplay();
    const formatter = useTemporalEditingFormatter();
    const clear = useFieldClear();
    const editor = shallowRef<{ $el?: unknown }>();
    const picker = shallowRef<InstanceType<typeof PopoverRoot>>();
    const { forward, closeFromTimeChoice } = timePickerOverlayEvents(() => picker.value?.requestClose());
    const format = computed(() => {
      const precision = attrs.precision as TimeFieldPrecision | undefined;
      return (attrs.format as TimeFieldFormat | undefined) ?? formatter.timeFieldFormat(precision ?? "millisecond")
        ?? (precision && createTimeFieldFormat({ precision }));
    });

    function renderPicker(state: TimeRangeFieldRootSlotProps, startLabel: string, endLabel: string) {
      const element = editor.value?.$el;
      const label = locale.value.startsWith("ko") ? "시간 범위 선택" : "Choose a time range";
      const popup = (open: boolean) => h(TimeRangePickerContent, {
        class: "ui-time-picker__content",
        contentOpen: open, unmountOnExit: props.unmountOnExit,
        onKeydownCapture: props.closeOnEscape ? closeFromTimeChoice : undefined,
      }, () => h(TimeRangePickerChoices, {
        startText: state.startText, endText: state.endText, startLabel, endLabel,
        format: format.value, policies: attrs.policies as TimeFieldPolicies | undefined,
        onSelect: value => emit("update:modelValue", value),
      }));

      return h(PopoverRoot, {
        ...forward({ onCloseRequest: attrs.onCloseRequest, onCloseRequestOnce: attrs.onCloseRequestOnce,
          onAfterClose: attrs.onAfterClose, onAfterCloseOnce: attrs.onAfterCloseOnce,
          onInteractOutside: attrs.onInteractOutside, onInteractOutsideOnce: attrs.onInteractOutsideOnce }),
        anchor: typeof HTMLElement !== "undefined" && element instanceof HTMLElement ? element : undefined,
        ref: picker, label, describedBy: null,
        open: props.open, defaultOpen: props.defaultOpen, disabled: state.disabled,
        closeOnEscape: props.closeOnEscape,
        "onUpdate:open": value => emit("update:open", value),
      }, {
        default: ({ open }: PopoverRootSlotProps) => [
          h(TimeRangeFieldTrigger),
          props.portal ? h(PopoverPortal, null, () => popup(open)) : popup(open),
        ],
      });
    }

    return () => h(TimeRangeEditor, mergeProps(temporalFrameStyle(props.size), {
      class: "ui-temporal-field--with-output",
    }, {
      ...omitComponentListeners(attrs, "onCloseRequest", "onAfterClose", "onInteractOutside"),
      format: format.value, ref: editor,
      "onUpdate:modelValue": (value: TimeRange | null) => emit("update:modelValue", value),
    }), {
      default: (state: TimeRangeFieldRootSlotProps) => {
        const custom = slots.default?.(state);
        if (controlFlag(attrs.asChild ?? attrs["as-child"])) return custom;
        const korean = locale.value.startsWith("ko");
        const start = ((attrs.startLabel ?? attrs["start-label"]) as string | undefined) ?? (korean ? "시작" : "Start");
        const end = ((attrs.endLabel ?? attrs["end-label"]) as string | undefined) ?? (korean ? "종료" : "End");
        return [
          custom ?? [h(UITimeRangeFieldStartInput, { "aria-label": start }), h(UITimeRangeFieldEndInput, { "aria-label": end })],
          props.picker && !state.readonly && renderPicker(state, start, end),
          clear?.enabled.value && h(UIFieldClear),
        ];
      },
    });
  },
}) as unknown as TimeRangeWithPicker;

export const UITimeRangeField: ClearablePolicyComponent<TimeRangeWithPicker, typeof timePolicyProps> =
  withClearableModel(withPolicyProps(TimeRangeFieldComposition, timePolicyProps), null, { label: "범위 지우기" });

export const UICalendar: WithPolicyProps<ComposedCalendarComponent<typeof CalendarRoot, CalendarTimeModels>, typeof calendarPolicyProps> = withControlModel(withPolicyProps(withCalendarDefaults<typeof CalendarRoot, CalendarTimeModels>(CalendarRoot, {
  content: CalendarContent, inputs: [CalendarInput], timePicker: UITimeField, inlineTime: "single",
}) as ComposedCalendarComponent<typeof CalendarRoot, CalendarTimeModels>, calendarPolicyProps), null);

export const UIDateTimeRangeField: ClearablePolicyComponent<CalendarFormComponent<typeof DateTimeRangePicker, RangeDateTimePickerOptions>, typeof dateTimeRangePickerPolicyProps> = withClearableModel(withPolicyProps(withCalendarDefaults<typeof DateTimeRangePicker, RangeDateTimePickerOptions>(DateTimeRangePicker, {
  kind: "date-time-range", anchor: UIDateTimeRangePickerAnchor, content: UIDateTimeRangePickerContent,
  inputs: [UIDateTimeRangePickerStartDateTimeInput, UIDateTimeRangePickerEndDateTimeInput],
  alternateInputs: [UIDateTimeRangePickerStartDateInput, UIDateTimeRangePickerStartTimeInput, UIDateTimeRangePickerEndDateInput, UIDateTimeRangePickerEndTimeInput],
  grid: UIDateTimeRangePickerGrid, cell: UIDateTimeRangePickerCell, monthCell: UIDateTimeRangePickerMonthCell,
  timeChoices: UIDateTimeRangePickerTimeChoices,
}), dateTimeRangePickerPolicyProps), null, { label: "범위 지우기" });
const UIMonthPickerAnchor: typeof MonthPickerAnchor = withTemporalPickerAnchor(MonthPickerAnchor);
const MonthField = withCalendarDefaults(MonthPickerRoot, {
  kind: "month", anchor: UIMonthPickerAnchor, inputs: [UIMonthPickerInput],
});
const UIMonthRangePickerAnchor: typeof MonthRangePickerAnchor = withTemporalPickerAnchor(MonthRangePickerAnchor);
const UIMonthRangePickerContent: typeof MonthRangePickerContent = withRangeContentPresentation(MonthRangePickerContent);
const MonthRangeField = withCalendarDefaults(MonthRangePickerRoot, {
  kind: "month", anchor: UIMonthRangePickerAnchor, content: UIMonthRangePickerContent, inputs: [UIMonthRangePickerStartInput, UIMonthRangePickerEndInput],
  grid: UIMonthRangePickerGrid, monthCell: UIMonthRangePickerCell,
});
const UIYearPickerAnchor: typeof YearPickerAnchor = withTemporalPickerAnchor(YearPickerAnchor);
const YearField = withCalendarDefaults(YearPickerRoot, {
  kind: "year", anchor: UIYearPickerAnchor, inputs: [UIYearPickerInput],
});
const UIYearRangePickerAnchor: typeof YearRangePickerAnchor = withTemporalPickerAnchor(YearRangePickerAnchor);
const UIYearRangePickerContent: typeof YearRangePickerContent = withRangeContentPresentation(YearRangePickerContent);
const YearRangeField = withCalendarDefaults(YearRangePickerRoot, {
  kind: "year", anchor: UIYearRangePickerAnchor, content: UIYearRangePickerContent, inputs: [UIYearRangePickerStartInput, UIYearRangePickerEndInput],
  grid: UIYearRangePickerGrid, yearCell: UIYearRangePickerCell,
});

function withDateGranularity<Day extends Component>(
  day: Day, month: Component, year: Component, native?: Component,
): Day {
  return defineComponent({
    inheritAttrs: false,
    __sectileFormLabelMode: "labelledby",
    props: { granularity: String as PropType<DateFieldGranularity>, native: Boolean, size: controlSizeProp },
    setup(props, { attrs, slots }) {
      const fields = { day, month, year };
      return () => props.native && native
        ? h(native, mergeProps(nativeTemporalStyle(props.size), attrs, { native: true, granularity: props.granularity }), slots)
        : h(fields[props.granularity ?? "day"], { ...attrs, size: props.size }, slots);
    },
  }) as unknown as Day;
}

const NativeDateField = withClearableControl(withTemporalEditing(DateField, "date"), "input");
export const UIDateField: ClearablePolicyComponent<typeof DayField, typeof calendarPolicyProps> = withClearableModel(withPolicyProps(
  withDateGranularity(DayField, MonthField, YearField, NativeDateField), calendarPolicyProps,
), null);
export const UIDateRangeField: ClearablePolicyComponent<typeof DayRangeField, typeof calendarPolicyProps> = withClearableModel(withPolicyProps(
  withDateGranularity(DayRangeField, MonthRangeField, YearRangeField), calendarPolicyProps,
), null, { label: "범위 지우기" });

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
export const UIRangeCalendar: WithPolicyProps<ComposedCalendarComponent<typeof RangeCalendarRoot, RangeCalendarTimeModels>, typeof calendarPolicyProps> = withControlModel(withPolicyProps(withCalendarDefaults<typeof RangeCalendarRoot, RangeCalendarTimeModels>(InlineRangeCalendar, {
  content: InlineRangeCalendarContent, inputs: [RangeCalendarStartInput, RangeCalendarEndInput],
  grid: InlineRangeGrid, cell: InlineRangeCell, monthCell: InlineRangeMonthCell,
  timePicker: UITimeField, inlineTime: "range",
}) as ComposedCalendarComponent<typeof RangeCalendarRoot, RangeCalendarTimeModels>, calendarPolicyProps), null);
export {
  DatePickerPortal as UIDatePickerPortal,
  DatePickerGrid as UIDatePickerGrid,
  DatePickerMonthCell as UIDatePickerMonthCell,
  DatePickerWeekViewTrigger as UIDatePickerWeekViewTrigger,
  DatePickerMonthViewTrigger as UIDatePickerMonthViewTrigger,
  DatePickerYearViewTrigger as UIDatePickerYearViewTrigger,
} from "@sectile/vue/temporal/date-picker";
export const UIDatePickerContent: typeof DatePickerContent = withAnimatedOverlayPart(DatePickerContent, { unmountKey: datePickerUnmountOnExit });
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
    const explicitFormat = useTemporalEditingFormat();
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
        const explicit = explicitFormat?.value;
        const format = explicit && "time" in explicit ? explicit.time
          : explicit && "precision" in explicit ? explicit : formatter.timeFieldFormat("minute");
        return format?.dayPeriods?.join(" / ") || "AM / PM";
      }
      const korean = { hour: "시", minute: "분", second: "초", millisecond: "밀리초" };
      if (locale.value.startsWith("ko")) return korean[part];
      return new Intl.NumberFormat(locale.value, { style: "unit", unit: part })
        .formatToParts(1).find(part => part.type === "unit")?.value ?? part;
    });
    const heading = computed(() => props.label === undefined && props.part === "dayPeriod" && locale.value.startsWith("ko")
      ? "구분"
      : label.value);
    return () => h("div", timeColumnRecipe({ part: props.part }).root, [
      heading.value ? h("span", { class: "ui-time-picker-column__label", "aria-hidden": "true" }, heading.value) : null,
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
