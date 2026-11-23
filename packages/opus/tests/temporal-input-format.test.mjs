import assert from "node:assert/strict";
import test from "node:test";
import { createSSRApp, h } from "vue";
import { renderToString } from "vue/server-renderer";
import {
  createUIDateFieldFormat, createUIDateTimeFieldFormat, createUITimeFieldFormat, UIDateField, UIDatePicker, UIDatePickerInput, UIDateRangeField, UIDateRangeFieldStartInput, UIDateRangeFieldEndInput,
  UIDateTimeField, UIDateTimePicker, UIDateTimePickerDateInput, UIDateTimePickerDateTimeInput, UIDateTimePickerTimeInput,
  UIDateTimeRangePicker, UIDateTimeRangePickerStartTimeInput, UIDateTimeRangePickerEndTimeInput,
  UITemporalProvider, UITimeField, UITimePicker, UITimePickerInput,
  UITimeRangeField, UITimeRangeFieldStartInput, UITimeRangeFieldEndInput,
} from "@connextable/ui";

const date = { year: 2026, month: 8, day: 22 };
const time = { hour: 17, minute: 30, second: 12, millisecond: 345 };
const seconds = { ...time, millisecond: 0 };
const minutes = { ...seconds, second: 0 };
const inputFormats = {
  date: { order: ["day", "month", "year"], separator: "/" },
  time: { hourCycle: "h12", separator: ".", fractionSeparator: ",", dayPeriods: ["AM", "PM"] },
  dateTime: { order: ["time", "date"], separator: ", " },
};

function assertInput(html, id, value, placeholder) {
  const input = html.match(new RegExp(`<input\\b[^>]*\\bid="${id}"[^>]*>`))?.[0];
  assert.ok(input, `SSR should render the ${id} input`);
  assert.ok(input.includes(`value="${value}"`), input);
  if (placeholder) assert.ok(input.includes(`placeholder="${placeholder}"`), input);
}

test("explicit date formats take precedence over Provider formats", async () => {
  const format = createUIDateFieldFormat({ order: ["month", "day", "year"], literals: ["", "-", "-", ""] });
  const html = await renderToString(createSSRApp({
    render: () => h(UITemporalProvider, { inputFormats }, () => [
      h(UIDateField, { id: "field-format", defaultValue: date, format }),
      h(UIDateRangeField, { defaultValue: { start: date, end: date }, format }, () =>
        h(UIDateRangeFieldStartInput, { id: "range-format" })),
      h(UIDatePicker, { defaultValue: date, format }, () => h(UIDatePickerInput, { id: "picker-format" })),
    ]),
  }));
  for (const id of ["field-format", "range-format", "picker-format"]) assertInput(html, id, "08-22-2026", "MM-DD-YYYY");
});

test("custom formats reach the SSR input values and placeholders of fields and pickers", async () => {
  const html = await renderToString(createSSRApp({
    render: () => h(UITemporalProvider, { inputFormats }, () => [
      h(UIDateField, { id: "date", defaultValue: date }),
      h(UIDateField, { id: "native-date", defaultValue: date, native: true }),
      h(UITimeField, { id: "time", defaultValue: time, precision: "millisecond" }),
      h(UIDateTimeField, { id: "appointment", defaultValue: { date, time: seconds }, precision: "second" }),
      h(UIDateRangeField, { defaultValue: { start: date, end: { ...date, day: 25 } } }, () => [
        h(UIDateRangeFieldStartInput, { id: "range-start" }),
        h(UIDateRangeFieldEndInput, { id: "range-end" }),
      ]),
      h(UIDateTimePicker, { defaultValue: { date, time } }, () => [
        h(UIDateTimePickerDateInput, { id: "picker-date" }),
        h(UIDateTimePickerTimeInput, { id: "picker-time" }),
      ]),
      h(UIDateTimePicker, { defaultValue: { date, time: minutes }, precision: "minute" }, () =>
        h(UIDateTimePickerTimeInput, { id: "picker-time-minutes" })),
      h(UITimeRangeField, { defaultValue: { start: { ...minutes, hour: 9 }, end: minutes }, precision: "minute" }, () => [
        h(UITimeRangeFieldStartInput, { id: "time-range-start" }),
        h(UITimeRangeFieldEndInput, { id: "time-range-end" }),
      ]),
      h(UITimeRangeField, { defaultValue: { start: { ...seconds, hour: 9 }, end: seconds }, precision: "second" }, () =>
        h(UITimeRangeFieldEndInput, { id: "time-range-end-seconds" })),
      h(UITimePicker, { defaultValue: seconds, precision: "second" }, () => [
        h(UITimePickerInput, { id: "time-picker" }),
      ]),
      h(UITemporalProvider, { inputFormats: { date: { separator: "-" } } }, () =>
        h(UIDateField, { id: "nested-date", defaultValue: date })),
    ]),
  }));

  assertInput(html, "date", "22/08/2026", "DD/MM/YYYY");
  assertInput(html, "native-date", "2026-08-22");
  assertInput(html, "time", "05.30.12,345 PM", "hh.mm.ss,SSS AM/PM");
  assertInput(html, "appointment", "05.30.12 PM, 22/08/2026", "hh.mm.ss AM/PM, DD/MM/YYYY");
  assertInput(html, "range-start", "22/08/2026", "DD/MM/YYYY");
  assertInput(html, "range-end", "25/08/2026", "DD/MM/YYYY");
  assertInput(html, "picker-date", "22/08/2026", "DD/MM/YYYY");
  assertInput(html, "picker-time", "05.30.12,345 PM", "hh.mm.ss,SSS AM/PM");
  assertInput(html, "picker-time-minutes", "05.30 PM", "hh.mm AM/PM");
  assertInput(html, "time-range-start", "09.30 AM", "hh.mm AM/PM");
  assertInput(html, "time-range-end", "05.30 PM", "hh.mm AM/PM");
  assertInput(html, "time-range-end-seconds", "05.30.12 PM", "hh.mm.ss AM/PM");
  assertInput(html, "time-picker", "05.30.12 PM", "hh.mm.ss AM/PM");
  assertInput(html, "nested-date", "22-08-2026", "DD-MM-YYYY");
});

test("split date-time ranges use the requested time precision and inherit the input format", async () => {
  const start = { date, time: { ...time, hour: 9, second: 0, millisecond: 0 } };
  const end = { date, time: { ...start.time, hour: 17 } };
  const html = await renderToString(createSSRApp({
    render: () => h(UITemporalProvider, { inputFormats }, () => [
      h(UIDateTimeRangePicker, { defaultValue: { start, end }, precision: "minute" }, () => [
        h(UIDateTimeRangePickerStartTimeInput, { id: "start-time" }),
        h(UIDateTimeRangePickerEndTimeInput, { id: "end-time" }),
        h(UITimeField, { id: "nested-time", defaultValue: time, precision: "millisecond" }),
      ]),
      h(UIDateTimeRangePicker, { defaultValue: { start, end: { date, time } } }, () =>
        h(UIDateTimeRangePickerEndTimeInput, { id: "precise-end-time" })),
    ]),
  }));

  assertInput(html, "start-time", "09.30 AM", "hh.mm AM/PM");
  assertInput(html, "end-time", "05.30 PM", "hh.mm AM/PM");
  assertInput(html, "nested-time", "05.30.12,345 PM", "hh.mm.ss,SSS AM/PM");
  assertInput(html, "precise-end-time", "05.30.12,345 PM", "hh.mm.ss,SSS AM/PM");
});

test("explicit picker formats override provider settings and the precision prop", async () => {
  const format = createUIDateTimeFieldFormat({
    date: createUIDateFieldFormat({ order: ["month", "day", "year"], literals: ["", "-", "-", ""] }),
    time: createUITimeFieldFormat({ precision: "minute", literals: ["", "-", ""] }),
    separator: " @ ",
  });
  const value = { date, time: minutes };
  const html = await renderToString(createSSRApp({
    render: () => h(UITemporalProvider, { inputFormats }, () => [
      h(UIDateTimePicker, { defaultValue: value, format, precision: "second" }, () => [
        h(UIDateTimePickerDateTimeInput, { id: "explicit-combined" }),
        h(UIDateTimePickerTimeInput, { id: "explicit-time" }),
      ]),
      h(UIDateTimeRangePicker, { defaultValue: { start: value, end: value }, format }, () =>
        h(UIDateTimeRangePickerStartTimeInput, { id: "explicit-range-start" })),
      h(UIDateTimeRangePicker, { defaultValue: { start: value, end: value }, format }),
    ]),
  }));

  assertInput(html, "explicit-combined", "08-22-2026 @ 17-30", "MM-DD-YYYY @ HH-mm");
  assertInput(html, "explicit-time", "17-30", "HH-mm");
  assertInput(html, "explicit-range-start", "17-30", "HH-mm");
  assert.match(html, /<time\b[^>]*>08-22-2026 @ 17-30<\/time>/);
});
