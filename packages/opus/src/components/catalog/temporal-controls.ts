import { CalendarDays, ChevronLeft, ChevronRight, Clock } from "@lucide/vue";
import {
  CalendarPreviousWeek, CalendarNextWeek, CalendarPreviousMonth,
  CalendarNextMonth, CalendarPreviousYear, CalendarNextYear,
} from "@sectile/vue/temporal/calendar";
import {
  RangeCalendarPreviousWeek, RangeCalendarNextWeek, RangeCalendarPreviousMonth,
  RangeCalendarNextMonth, RangeCalendarPreviousYear, RangeCalendarNextYear,
} from "@sectile/vue/temporal/range-calendar";
import {
  DatePickerTrigger, DatePickerPreviousWeek, DatePickerNextWeek,
  DatePickerPreviousMonth, DatePickerNextMonth, DatePickerPreviousYear,
  DatePickerNextYear,
} from "@sectile/vue/temporal/date-picker";
import {
  DateRangePickerTrigger, DateRangePickerPreviousWeek, DateRangePickerNextWeek,
  DateRangePickerPreviousMonth, DateRangePickerNextMonth, DateRangePickerPreviousYear,
  DateRangePickerNextYear,
} from "@sectile/vue/temporal/date-range-picker";
import {
  MonthPickerTrigger, MonthPickerPreviousYear, MonthPickerNextYear,
} from "@sectile/vue/temporal/month-picker";
import {
  MonthRangePickerTrigger, MonthRangePickerPreviousYear, MonthRangePickerNextYear,
} from "@sectile/vue/temporal/month-range-picker";
import {
  YearPickerTrigger, YearPickerPreviousPage, YearPickerNextPage,
} from "@sectile/vue/temporal/year-picker";
import {
  YearRangePickerTrigger, YearRangePickerPreviousPage, YearRangePickerNextPage,
} from "@sectile/vue/temporal/year-range-picker";
import { TimePickerTrigger } from "@sectile/vue/temporal/time-picker";
import { defineComponent, h, type Component } from "vue";
import { controlFlag } from "../clear/clearable";
import { useTemporalDisplay } from "./temporal-display";

type Labels = readonly [korean: string, english: string];
type WithLabel<Part> = Part extends abstract new (...args: never[]) => infer Instance
  ? Instance extends { $props: infer Props }
    ? new () => Instance & { $props: Props & { label?: string } }
    : Part
  : Part;

function temporalButton<Part extends Component>(part: Part, icon: Component, labels: Labels): WithLabel<Part> {
  return defineComponent({
    inheritAttrs: false,
    props: { label: String },
    setup(props, { attrs, slots }) {
      const { locale } = useTemporalDisplay();
      return () => {
        const custom = slots.default || controlFlag(attrs.asChild ?? attrs["as-child"]);
        const label = props.label ?? (custom ? undefined : labels[locale.value.startsWith("ko") ? 0 : 1]);
        return h(part, { ...(label === undefined ? {} : { "aria-label": label }), ...attrs },
          custom ? slots : () => h(icon, { "aria-hidden": true, focusable: false }));
      };
    },
  }) as unknown as WithLabel<Part>;
}

const moveLabels = {
  week: { previous: ["이전 주", "Previous week"], next: ["다음 주", "Next week"] },
  month: { previous: ["이전 달", "Previous month"], next: ["다음 달", "Next month"] },
  year: { previous: ["이전 연도", "Previous year"], next: ["다음 연도", "Next year"] },
  page: { previous: ["이전 연도 목록", "Previous years"], next: ["다음 연도 목록", "Next years"] },
} as const;

function moveButton<Part extends Component>(part: Part, direction: "previous" | "next", period: keyof typeof moveLabels) {
  return temporalButton(part, direction === "previous" ? ChevronLeft : ChevronRight, moveLabels[period][direction]);
}

export const UICalendarPreviousWeek: WithLabel<typeof CalendarPreviousWeek> = moveButton(CalendarPreviousWeek, "previous", "week");
export const UICalendarNextWeek: WithLabel<typeof CalendarNextWeek> = moveButton(CalendarNextWeek, "next", "week");
export const UICalendarPreviousMonth: WithLabel<typeof CalendarPreviousMonth> = moveButton(CalendarPreviousMonth, "previous", "month");
export const UICalendarNextMonth: WithLabel<typeof CalendarNextMonth> = moveButton(CalendarNextMonth, "next", "month");
export const UICalendarPreviousYear: WithLabel<typeof CalendarPreviousYear> = moveButton(CalendarPreviousYear, "previous", "year");
export const UICalendarNextYear: WithLabel<typeof CalendarNextYear> = moveButton(CalendarNextYear, "next", "year");
export const UIRangeCalendarPreviousWeek: WithLabel<typeof RangeCalendarPreviousWeek> = moveButton(RangeCalendarPreviousWeek, "previous", "week");
export const UIRangeCalendarNextWeek: WithLabel<typeof RangeCalendarNextWeek> = moveButton(RangeCalendarNextWeek, "next", "week");
export const UIRangeCalendarPreviousMonth: WithLabel<typeof RangeCalendarPreviousMonth> = moveButton(RangeCalendarPreviousMonth, "previous", "month");
export const UIRangeCalendarNextMonth: WithLabel<typeof RangeCalendarNextMonth> = moveButton(RangeCalendarNextMonth, "next", "month");
export const UIRangeCalendarPreviousYear: WithLabel<typeof RangeCalendarPreviousYear> = moveButton(RangeCalendarPreviousYear, "previous", "year");
export const UIRangeCalendarNextYear: WithLabel<typeof RangeCalendarNextYear> = moveButton(RangeCalendarNextYear, "next", "year");
export const UIDatePickerTrigger: WithLabel<typeof DatePickerTrigger> = temporalButton(DatePickerTrigger, CalendarDays, ["날짜 선택 열기", "Open date picker"]);
export const UIDatePickerPreviousWeek: WithLabel<typeof DatePickerPreviousWeek> = moveButton(DatePickerPreviousWeek, "previous", "week");
export const UIDatePickerNextWeek: WithLabel<typeof DatePickerNextWeek> = moveButton(DatePickerNextWeek, "next", "week");
export const UIDatePickerPreviousMonth: WithLabel<typeof DatePickerPreviousMonth> = moveButton(DatePickerPreviousMonth, "previous", "month");
export const UIDatePickerNextMonth: WithLabel<typeof DatePickerNextMonth> = moveButton(DatePickerNextMonth, "next", "month");
export const UIDatePickerPreviousYear: WithLabel<typeof DatePickerPreviousYear> = moveButton(DatePickerPreviousYear, "previous", "year");
export const UIDatePickerNextYear: WithLabel<typeof DatePickerNextYear> = moveButton(DatePickerNextYear, "next", "year");
export const UIDateRangePickerTrigger: WithLabel<typeof DateRangePickerTrigger> = temporalButton(DateRangePickerTrigger, CalendarDays, ["날짜 범위 선택 열기", "Open date range picker"]);
export const UIDateRangePickerPreviousWeek: WithLabel<typeof DateRangePickerPreviousWeek> = moveButton(DateRangePickerPreviousWeek, "previous", "week");
export const UIDateRangePickerNextWeek: WithLabel<typeof DateRangePickerNextWeek> = moveButton(DateRangePickerNextWeek, "next", "week");
export const UIDateRangePickerPreviousMonth: WithLabel<typeof DateRangePickerPreviousMonth> = moveButton(DateRangePickerPreviousMonth, "previous", "month");
export const UIDateRangePickerNextMonth: WithLabel<typeof DateRangePickerNextMonth> = moveButton(DateRangePickerNextMonth, "next", "month");
export const UIDateRangePickerPreviousYear: WithLabel<typeof DateRangePickerPreviousYear> = moveButton(DateRangePickerPreviousYear, "previous", "year");
export const UIDateRangePickerNextYear: WithLabel<typeof DateRangePickerNextYear> = moveButton(DateRangePickerNextYear, "next", "year");
export const UITimePickerTrigger: WithLabel<typeof TimePickerTrigger> = temporalButton(TimePickerTrigger, Clock, ["시간 선택 열기", "Open time picker"]);
export const UIMonthPickerTrigger: WithLabel<typeof MonthPickerTrigger> = temporalButton(MonthPickerTrigger, CalendarDays, ["월 선택 열기", "Open month picker"]);
export const UIMonthPickerPreviousYear: WithLabel<typeof MonthPickerPreviousYear> = moveButton(MonthPickerPreviousYear, "previous", "year");
export const UIMonthPickerNextYear: WithLabel<typeof MonthPickerNextYear> = moveButton(MonthPickerNextYear, "next", "year");
export const UIMonthRangePickerTrigger: WithLabel<typeof MonthRangePickerTrigger> = temporalButton(MonthRangePickerTrigger, CalendarDays, ["월 범위 선택 열기", "Open month range picker"]);
export const UIMonthRangePickerPreviousYear: WithLabel<typeof MonthRangePickerPreviousYear> = moveButton(MonthRangePickerPreviousYear, "previous", "year");
export const UIMonthRangePickerNextYear: WithLabel<typeof MonthRangePickerNextYear> = moveButton(MonthRangePickerNextYear, "next", "year");
export const UIYearPickerTrigger: WithLabel<typeof YearPickerTrigger> = temporalButton(YearPickerTrigger, CalendarDays, ["연도 선택 열기", "Open year picker"]);
export const UIYearPickerPreviousPage: WithLabel<typeof YearPickerPreviousPage> = moveButton(YearPickerPreviousPage, "previous", "page");
export const UIYearPickerNextPage: WithLabel<typeof YearPickerNextPage> = moveButton(YearPickerNextPage, "next", "page");
export const UIYearRangePickerTrigger: WithLabel<typeof YearRangePickerTrigger> = temporalButton(YearRangePickerTrigger, CalendarDays, ["연도 범위 선택 열기", "Open year range picker"]);
export const UIYearRangePickerPreviousPage: WithLabel<typeof YearRangePickerPreviousPage> = moveButton(YearRangePickerPreviousPage, "previous", "page");
export const UIYearRangePickerNextPage: WithLabel<typeof YearRangePickerNextPage> = moveButton(YearRangePickerNextPage, "next", "page");
