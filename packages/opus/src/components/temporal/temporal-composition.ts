import { appendFormFieldPath, encodeFormFieldPath } from "@sectile/form/path";
import { provideFormBoundary } from "@sectile/vue/form-boundary";
import { useTemporalReferenceDate } from "@sectile/vue/temporal/temporal-provider";
import {
  DatePickerCell, DatePickerContent, DatePickerGrid, DatePickerMonthCell,
  DatePickerPortal,
  DatePickerYearViewTrigger, type DatePickerRootSlotProps,
} from "@sectile/vue/temporal/date-picker";
import { MonthPickerCell } from "@sectile/vue/temporal/month-picker";
import { YearPickerCell } from "@sectile/vue/temporal/year-picker";
import type { CalendarPolicies } from "@sectile/temporal/calendar";
import { compareDateValues, type DateRange, type DateValue } from "@sectile/temporal/date-field";
import { formatDateTimeFieldValue, type DateTimeFieldFormat, type DateTimeRange, type DateTimeValue } from "@sectile/temporal/date-time-field";
import type { DateTimePickerPolicies } from "@sectile/temporal/date-time-picker";
import type { DateTimeRangePickerPolicies } from "@sectile/temporal/date-time-range-picker";
import type { TimeFieldPrecision, TimeValue } from "@sectile/temporal/time-field";
import { computed, defineComponent, h, nextTick, provide, shallowRef, Transition, watch, type Component, type InjectionKey, type PropType } from "vue";
import { controlFlag, definedControlAttrs, hasCustomControlContent, inputStateAttrs } from "../shared/control-attrs";
import { controlSizeProp, type ControlSize } from "../shared/control-recipes";
import UIOpeningIcon from "../shared/UIOpeningIcon.vue";
import { provideCalendarDayLabel, withCalendarDayLabel } from "./calendar-day";
import { calendarStyles, calendarTimeRecipe } from "./calendar-recipe";
import { calendarNavigationTarget } from "./calendar-navigation";
import UICalendarNavigationButton from "./UICalendarNavigationButton.vue";
import UICalendarPeriodHeader from "./UICalendarPeriodHeader.vue";
import UIInlineCalendarPeriod from "./UIInlineCalendarPeriod.vue";
import UIDateRangePickerValue from "./UIDateRangePickerValue.vue";
import UIDateTimeRangePickerValue from "./UIDateTimeRangePickerValue.vue";
import { closeOnTimeChoiceEscape, UIDatePickerTrigger } from "./temporal-controls";
import { useTemporalDisplay } from "./temporal-display";
import { withAnimatedOverlayPart } from "../overlay/overlay-motion-part";

type Value = DateValue | DateRange | DateTimeValue | DateTimeRange | null;
type State = Omit<DatePickerRootSlotProps, "value"> & { value: Value };
type Kind = "day" | "month" | "year" | "date-time" | "date-time-range";
type DateTimePolicies = DateTimePickerPolicies | DateTimeRangePickerPolicies;

interface CalendarComposition {
  kind?: Kind;
  anchor?: Component;
  content?: Component;
  inputs?: readonly Component[];
  alternateInputs?: readonly [Component] | readonly [Component, Component, Component, Component];
  grid?: Component;
  cell?: Component;
  monthCell?: Component;
  yearCell?: Component;
  timePicker?: Component;
  timeChoices?: Component;
  inlineTime?: "single" | "range";
}

type CalendarTimeProps = {
  timePrecision?: TimeFieldPrecision;
  minTime?: TimeValue;
  maxTime?: TimeValue;
  hourStep?: number;
  minuteStep?: number;
  secondStep?: number;
  millisecondStep?: number;
};

export type CalendarTimeModels = CalendarTimeProps & {
  time?: TimeValue | null;
  "onUpdate:time"?: (time: TimeValue | null) => void;
};

export type RangeCalendarTimeModels = CalendarTimeProps & {
  startTime?: TimeValue | null;
  endTime?: TimeValue | null;
  "onUpdate:startTime"?: (time: TimeValue | null) => void;
  "onUpdate:endTime"?: (time: TimeValue | null) => void;
};

export type CalendarPickerOptions = { picker?: boolean; portal?: boolean; size?: ControlSize; unmountOnExit?: boolean };
export const datePickerUnmountOnExit: InjectionKey<() => boolean> = Symbol("DatePickerUnmountOnExit");

export type TimeChoiceMode = boolean | "hour";

export type ComposedCalendarComponent<Root, Extra> = Root extends abstract new (...args: never[]) => infer Instance
  ? Instance extends { $props: infer Props }
    ? new () => Omit<Instance, "$props" | "$slots"> & {
      $props: Omit<Props, "asChild"> & { name?: string; form?: string } & Extra;
    }
    : Root
  : Root;

export type CalendarFormComponent<Root, Extra = object> = Root extends abstract new (...args: never[]) => infer Instance
  ? Instance extends { $props: infer Props }
    ? new () => Instance & { $props: Props & { name?: string; form?: string } & Extra }
    : Root
  : Root;

function selectedDate(value: Value | undefined): DateValue | undefined {
  if (!value) return;
  if ("start" in value) return "date" in value.start ? value.start.date : value.start;
  return "date" in value ? value.date : value;
}

function withDateTimeCalendarBounds(policies?: DateTimePolicies) {
  if (!policies?.min && !policies?.max) return policies;
  const { min, max, date } = policies;
  const start = min && (!date?.min || compareDateValues(min.date, date.min) > 0) ? min.date : date?.min;
  const end = max && (!date?.max || compareDateValues(max.date, date.max) < 0) ? max.date : date?.max;
  if (start && end && compareDateValues(start, end) > 0) {
    return { ...policies, date: { ...date, unavailable: () => true } };
  }
  return { ...policies, date: { ...date, min: start, max: end } };
}

async function retainTimePane(element: Element, done: () => void) {
  element.setAttribute("inert", "");
  await nextTick();
  const popup = element.closest('[data-ui-overlay-positioner][data-state="closed"]:not([hidden])');
  const exitAnimations = popup?.getAnimations?.().filter(animation => animation.effect?.getComputedTiming().endTime !== Infinity) ?? [];
  await Promise.allSettled(exitAnimations.map(animation => animation.finished));
  done();
}

const translations = {
  ko: {
    day: "날짜", month: "월", year: "연도", range: "기간", rangeUnit: "범위", dateTime: "일시",
    dateTimeRange: "날짜와 시간 범위", start: "시작", end: "종료", time: "시간",
    open: "선택 창 열기", monthYear: "연도와 월 선택",
    previousWeek: "이전 주", nextWeek: "다음 주", previousMonth: "이전 달", nextMonth: "다음 달",
    previousYear: "이전 연도", nextYear: "다음 연도", previousPage: "이전 연도 목록", nextPage: "다음 연도 목록",
  },
  en: {
    day: "Date", month: "Month", year: "Year", range: "Date range", rangeUnit: "range", dateTime: "Date and time",
    dateTimeRange: "Date and time range", start: "Start", end: "End", time: "Time",
    open: "picker", monthYear: "Choose year and month",
    previousWeek: "Previous week", nextWeek: "Next week", previousMonth: "Previous month", nextMonth: "Next month",
    previousYear: "Previous year", nextYear: "Next year", previousPage: "Previous years", nextPage: "Next years",
  },
};

const CalendarTimeControl = defineComponent({
  inheritAttrs: false,
  props: { picker: { type: [Object, Function] as PropType<Component>, required: true } },
  setup(props, { attrs }) {
    provideFormBoundary();
    return () => h(props.picker, { ...attrs, inline: true });
  },
});

export const UIDatePickerCell = withCalendarDayLabel(DatePickerCell);

export function withCalendarDefaults<Root extends Component, Extra = object>(root: Root, options: CalendarComposition): CalendarFormComponent<Root, Extra> {
  const { kind = "day", anchor, content = DatePickerContent, inputs = [], alternateInputs, grid = DatePickerGrid, cell = UIDatePickerCell, monthCell, yearCell, timePicker, timeChoices, inlineTime } = options;
  const range = inputs.length === 2 && kind !== "date-time";
  const periodPicker = kind === "month" || kind === "year";
  const dateTimePicker = kind === "date-time" || kind === "date-time-range";
  const PickerPopup = withAnimatedOverlayPart(content);
  const metadata = root as Root & { __sectileFormLabelMode?: "for" | "labelledby" };
  return defineComponent({
    inheritAttrs: false,
    __sectileFormLabelMode: metadata.__sectileFormLabelMode,
    props: {
      name: String,
      form: String,
      id: String,
      startLabel: String,
      endLabel: String,
      time: Object as PropType<TimeValue | null>,
      startTime: Object as PropType<TimeValue | null>,
      endTime: Object as PropType<TimeValue | null>,
      minTime: Object as PropType<TimeValue>,
      maxTime: Object as PropType<TimeValue>,
      hourStep: Number,
      minuteStep: Number,
      secondStep: Number,
      millisecondStep: Number,
      timeChoices: { type: [Boolean, String] as PropType<TimeChoiceMode>, default: true },
      inputLayout: String as PropType<"split" | "combined" | "summary">,
      summaryLayout: String as PropType<"inline" | "stacked">,
      portal: Boolean,
      picker: Boolean,
      unmountOnExit: Boolean,
      size: controlSizeProp,
      policies: Object as PropType<CalendarPolicies | DateTimePolicies>,
    },
    emits: ["update:open", "update:highlightedValue", "update:time", "update:startTime", "update:endTime"],
    setup(props, { attrs, slots, emit }) {
      if (anchor) provide(datePickerUnmountOnExit, () => props.unmountOnExit);
      const reference = useTemporalReferenceDate();
      const display = useTemporalDisplay();
      const policies = computed(() => dateTimePicker
        ? withDateTimeCalendarBounds(props.policies as DateTimePolicies | undefined) : props.policies);
      const datePolicies = computed(() => dateTimePicker
        ? (policies.value as DateTimePolicies | undefined)?.date : policies.value as CalendarPolicies | undefined);
      provideCalendarDayLabel(display.locale);
      const trigger = shallowRef<{ $el?: HTMLElement }>();
      const highlight = shallowRef<DateValue>();
      const localOpen = shallowRef(props.picker && controlFlag(attrs.defaultOpen ?? attrs["default-open"]));
      const isOpen = () => attrs.open === undefined ? localOpen.value : controlFlag(attrs.open);
      function updateOpen(open: boolean) {
        localOpen.value = open;
        emit("update:open", open);
      }

      function closeFromTimeChoice() {
        updateOpen(false);
        void nextTick(() => {
          if (!isOpen()) trigger.value?.$el?.focus({ preventScroll: true });
        });
      }

      watch(() => props.picker, enabled => {
        if (anchor && !slots.default && !enabled && isOpen()) updateOpen(false);
      });

      function selectHighlight(value: DateValue) {
        highlight.value = value;
        emit("update:highlightedValue", value);
      }

      function calendar(state: State, labels: typeof translations.en) {
        const choosingYear = kind === "year";
        const choosingMonth = kind === "month" || state.viewMode === "year" && !choosingYear;
        const week = !choosingYear && !choosingMonth && state.viewMode === "week";
        const readonlyRange = inlineTime === "range" && state.readonly;
        const granularity = kind === "month" || kind === "year" ? kind : "day";
        const scope = periodPicker ? `${kind}${range ? "-range" : ""}-picker` : inlineTime === "range" ? "range-calendar"
          : inlineTime ? "calendar" : kind === "day" ? range ? "date-range" : "date" : kind;
        const { min, max } = datePolicies.value ?? {};
        const unit = choosingYear ? "page" : choosingMonth ? "year" : week ? "week" : "month";
        const [previous, next] = choosingYear ? [labels.previousPage, labels.nextPage]
          : choosingMonth ? [labels.previousYear, labels.nextYear]
          : week ? [labels.previousWeek, labels.nextWeek] : [labels.previousMonth, labels.nextMonth];
        const arrow = (direction: -1 | 1, label: string) => h(UICalendarNavigationButton, {
          direction, label, scope, unit,
          target: calendarNavigationTarget(state, granularity, direction, datePolicies.value),
          onNavigate: selectHighlight,
        });
        const row = (key: number, children: ReturnType<typeof h>[]) => h("div", { key, role: "row" }, children);
        const cells = () => h(grid, {
          ...calendarStyles(state, { view: choosingYear || kind === "month" ? undefined : state.viewMode }).grid,
          "aria-readonly": state.readonly && !state.disabled || undefined,
          "aria-disabled": state.disabled || undefined,
          ...inputStateAttrs(state.disabled, state.readonly),
        }, () =>
          choosingYear ? state.years.map((values, index) => row(index, values.map(value =>
            h(yearCell ?? YearPickerCell, { key: value.year, value }, () => display.year(value)))))
            : choosingMonth ? state.months.map((values, index) => row(index, values.map(value =>
              h(monthCell ?? (kind === "month" ? MonthPickerCell : DatePickerMonthCell),
                { key: value.month, value, "aria-label": display.yearMonth(value) }, () => display.month(value)))))
            : state.dates.map((values, index) => row(index, values.map(value =>
              h(cell, { key: `${value.year}-${value.month}-${value.day}`, value }, () => display.day(value))))));

        if (choosingYear) {
          const title = display.yearRange(state.years[0]?.[0], state.years.at(-1)?.at(-1));
          return [h("header", { class: "ui-calendar-navigation" }, [
            arrow(-1, previous),
            h("strong", { class: "ui-control-text", "data-ui-control-size": "sm" }, title),
            arrow(1, next),
          ]), cells()];
        }

        function navigate(target: DateValue) {
          selectHighlight(min && compareDateValues(target, min) < 0 ? min : max && compareDateValues(target, max) > 0 ? max : target);
        }
        const slots = {
          previous: () => arrow(-1, previous),
          next: () => arrow(1, next),
          grid: cells,
        };
        if (week || readonlyRange) {
          return h(UIInlineCalendarPeriod, {
            class: "ui-temporal-picker__calendar",
            highlighted: state.highlightedValue, disabled: state.disabled, min, max, labels, week, onNavigate: navigate,
            scope: inlineTime === "range" ? "range-calendar" : "calendar",
          }, slots);
        }
        return h(UICalendarPeriodHeader, {
          class: "ui-temporal-picker__calendar",
          view: state.view, choosingMonth, yearFirst: kind !== "month", disabled: state.disabled, min, max,
          onSelectYear(year: number) {
            navigate({ year, month: state.view.month, day: 1 });
          },
        }, {
          ...slots,
          default: () => h(DatePickerYearViewTrigger, { class: "ui-opening-trigger", "aria-label": `${display.yearMonth(state.view)}, ${labels.monthYear}` }, () => [
            display.yearMonth(state.view), h(UIOpeningIcon),
          ]),
        });
      }

      function inlineClock(state: State, label: string, value: TimeValue | null, update: (value: TimeValue | null) => void, endpoint?: "start" | "end") {
        if (!timePicker) return;
        return h("div", calendarTimeRecipe({ endpoint }).root, [
          h("span", { class: "ui-field-label", "aria-hidden": true }, label),
          h(CalendarTimeControl, {
            picker: timePicker, label, modelValue: value, disabled: state.disabled, readonly: state.readonly,
            precision: attrs.timePrecision ?? attrs["time-precision"] ?? "minute",
            min: props.minTime, max: props.maxTime,
            hourStep: props.hourStep, minuteStep: props.minuteStep,
            secondStep: props.secondStep, millisecondStep: props.millisecondStep,
            "onUpdate:modelValue": update,
          }),
        ]);
      }

      function renderDefault(state: State) {
        const labels = display.locale.value.startsWith("ko") ? translations.ko : translations.en;
        const groupLabel = kind === "date-time" ? labels.dateTime : kind === "date-time-range" ? labels.dateTimeRange
          : range ? (kind === "day" ? labels.range : `${labels[kind]} ${labels.rangeUnit}`) : labels[kind];
        const triggerLabel = `${String(attrs.label ?? groupLabel)} ${labels.open}`;
        const granularity = kind === "month" || kind === "year" ? kind : "day";
        const combinedDateTime = kind === "date-time" && props.inputLayout !== "split";
        const summary = range && props.inputLayout === "summary";
        const splitDateTimeRange = kind === "date-time-range" && !summary;
        const canOpen = props.picker && !state.readonly;
        const startLabel = props.startLabel ?? `${labels.start} ${kind === "date-time-range" ? labels.dateTime : labels[granularity]}`;
        const endLabel = props.endLabel ?? `${labels.end} ${kind === "date-time-range" ? labels.dateTime : labels[granularity]}`;
        function renderInput(input: Component, label: string, path: string[] = [], id?: string, date?: DateValue) {
          const name = props.name && path.length ? encodeFormFieldPath(appendFormFieldPath(props.name, path)) : props.name;
          const control = h(input, {
            ...definedControlAttrs({ name, form: props.form }),
            id,
            hidden: summary || !anchor || undefined,
            "aria-label": label,
          });
          if (!periodPicker || summary) return control;
          return h("span", { class: "ui-temporal-period-input" }, [
            control,
            date && h("span", { class: "ui-temporal-period-input__value", "aria-hidden": true },
              kind === "year" ? display.year(date) : display.yearMonth(date)),
          ]);
        }
        function renderPickerInputs() {
          if (combinedDateTime && alternateInputs?.[0]) return renderInput(alternateInputs[0], String(attrs.label ?? groupLabel), [], props.id);
          if (splitDateTimeRange && alternateInputs?.length === 4) {
            const [startDate, startTime, endDate, endTime] = alternateInputs;
            const group = (endpoint: "start" | "end", label: string, date: Component, time: Component) =>
              h("div", { role: "group", "aria-label": label }, [
                renderInput(date, `${labels[endpoint]} ${labels.day}`, [endpoint, "date"], endpoint === "start" ? props.id : undefined),
                renderInput(time, `${labels[endpoint]} ${labels.time}`, [endpoint, "time"]),
              ]);
            return [group("start", startLabel, startDate, startTime), group("end", endLabel, endDate, endTime)];
          }
          return renderInputs();
        }
        const renderInputs = () => inputs.map((input, index) => {
          const segment = kind === "date-time" ? (index ? "time" : "date") : range ? (index ? "end" : "start") : undefined;
          const label = kind === "date-time" ? (index ? labels.time : labels.day)
            : range ? (index ? endLabel : startLabel) : String(attrs.label ?? groupLabel);
          const date = periodPicker ? state.value as DateValue | DateRange | null : null;
          const endpoint = date && "start" in date ? index ? date.end : date.start : date;
          return renderInput(input, label, segment ? [segment] : [], index === 0 ? props.id : undefined, endpoint ?? undefined);
        });
        if (!anchor) {
          const clock = inlineTime === "single" && props.time !== undefined
            ? inlineClock(state, labels.time, props.time, time => emit("update:time", time)) : undefined;
          const start = inlineTime === "range" && props.startTime !== undefined
            ? inlineClock(state, `${labels.start} ${labels.time}`, props.startTime, time => emit("update:startTime", time), "start") : undefined;
          const end = inlineTime === "range" && props.endTime !== undefined
            ? inlineClock(state, `${labels.end} ${labels.time}`, props.endTime, time => emit("update:endTime", time), "end") : undefined;
          const hasTime = Boolean(clock || start || end);
          return h(content, calendarStyles(state, { layout: hasTime ? "inlineTime" : "date" }).surface, () => [
            ...renderInputs(), calendar(state, labels),
            hasTime ? h("div", { class: "ui-calendar-with-time__clocks" }, [clock, start, end]) : undefined,
          ]);
        }
        const dateTimeFormat = attrs.format as DateTimeFieldFormat | undefined;
        const value = !summary ? undefined : kind === "date-time-range"
          ? h(UIDateTimeRangePickerValue, {
            value: state.value as DateTimeRange | null,
            layout: props.summaryLayout,
            format: dateTimeFormat ? (value: DateTimeValue) => formatDateTimeFieldValue(value, dateTimeFormat) : undefined,
            startPlaceholder: `${labels.start} ${labels.dateTime}`, endPlaceholder: `${labels.end} ${labels.dateTime}`,
          })
          : h(UIDateRangePickerValue, {
            value: state.value as DateRange | null, granularity,
            startPlaceholder: startLabel, endPlaceholder: endLabel,
          });

        const hasTimePanes = Boolean(timeChoices && props.timeChoices);
        function renderTime(endpoint?: "start" | "end") {
          if (!hasTimePanes || !timeChoices) return;
          const label = endpoint ? `${labels[endpoint]} ${labels.time}` : labels.time;
          // The picker stops producing live time choices as soon as it closes.
          return h(Transition, { css: false, onLeave: retainTimePane }, () => state.open
            ? h("div", calendarTimeRecipe({ endpoint: endpoint ?? "end" }).root, [
              h("span", { class: "ui-field-label", "aria-hidden": true }, label),
              h(timeChoices, {
                label, endpoint, format: dateTimeFormat?.time, precision: dateTimeFormat?.time.precision ?? attrs.precision ?? "minute",
                hourOnly: props.timeChoices === "hour",
              }),
            ])
            : null);
        }
        const popup = () => h(PickerPopup, {
          ...calendarStyles(state, { layout: hasTimePanes ? range ? "pickerRangeTime" : "pickerTime" : "date" }).surface,
          "aria-label": groupLabel,
          unmountOnExit: props.unmountOnExit,
          contentOpen: state.open,
          onKeydownCapture: hasTimePanes ? (event: KeyboardEvent) => closeOnTimeChoiceEscape(event, closeFromTimeChoice) : undefined,
        }, () => [range ? renderTime("start") : undefined, calendar(state, labels), renderTime(range ? "end" : undefined)]);
        return [
          h(anchor, { size: props.size, ...inputStateAttrs(state.disabled, state.readonly) }, () => [
            renderPickerInputs(),
            value,
            canOpen && h(UIDatePickerTrigger, { ref: trigger, label: triggerLabel }),
          ]),
          canOpen && (props.portal ? h(DatePickerPortal, null, popup) : popup()),
        ];
      }

      return () => {
        if (!periodPicker && !inlineTime && hasCustomControlContent(attrs, slots)) {
          return h(root, {
            ...attrs, ...definedControlAttrs({ name: props.name, form: props.form }), id: props.id, policies: policies.value,
            "onUpdate:open": updateOpen, "onUpdate:highlightedValue": selectHighlight,
          }, slots);
        }
        const { "highlighted-value": highlighted, ...bindings } = attrs;
        if (inlineTime) {
          delete bindings.timePrecision;
          delete bindings["time-precision"];
          delete bindings.timePolicies;
          delete bindings["time-policies"];
        }
        return h(root, {
          ...bindings,
          policies: policies.value,
          ...(anchor ? { open: props.picker && isOpen(), "onUpdate:open": updateOpen } : {}),
          asChild: false,
          highlightedValue: bindings.highlightedValue ?? highlighted ?? highlight.value ??
            bindings.defaultHighlightedValue ?? bindings["default-highlighted-value"] ??
            selectedDate(bindings.modelValue as Value | undefined) ?? bindings.referenceDate ?? bindings["reference-date"] ?? reference.value,
          "onUpdate:highlightedValue": selectHighlight,
        }, { default: renderDefault });
      };
    },
  }) as unknown as CalendarFormComponent<Root, Extra>;
}
