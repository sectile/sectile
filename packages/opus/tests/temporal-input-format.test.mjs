import assert from "node:assert/strict";
import test from "node:test";
import { createSSRApp, h } from "vue";
import { renderToString } from "vue/server-renderer";
import {
  createDateFieldFormat as createUIDateFieldFormat, createDateTimeFieldFormat as createUIDateTimeFieldFormat, createTimeFieldFormat as createUITimeFieldFormat, DateField as UIDateField, DatePicker as UIDatePicker, DatePickerInput as UIDatePickerInput, DateRangeField as UIDateRangeField, DateRangeFieldStartInput as UIDateRangeFieldStartInput, DateRangeFieldEndInput as UIDateRangeFieldEndInput,
  DateTimeField as UIDateTimeField, DateTimePicker as UIDateTimePicker, DateTimeRangePicker as UIDateTimeRangePicker,
  TemporalProvider as UITemporalProvider, TimeField as UITimeField, TimePicker as UITimePicker,
  TimeRangeField as UITimeRangeField, TimeRangeFieldStartInput as UITimeRangeFieldStartInput, TimeRangeFieldEndInput as UITimeRangeFieldEndInput,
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
  assertInputMarkup(input, value, placeholder);
}

function assertInputMarkup(input, value, placeholder) {
  assert.ok(input, `SSR should render an input with ${value}`);
  assert.ok(input.includes(`value="${value}"`), input);
  if (placeholder) assert.ok(input.includes(`placeholder="${placeholder}"`), input);
}

function pickerExample(id, component, props) {
  return h("section", { id }, [h(component, props)]);
}

function assertPickerInput(html, id, part, value, placeholder) {
  const example = html.match(new RegExp(`<section id="${id}">([\\s\\S]*?)</section>`))?.[1];
  const input = example?.match(new RegExp(`<input\\b[^>]*\\bdata-part="${part}"[^>]*>`))?.[0];
  assertInputMarkup(input, value, placeholder);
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
      pickerExample("precise-picker", UIDateTimePicker, { defaultValue: { date, time } }),
      pickerExample("minute-picker", UIDateTimePicker, { defaultValue: { date, time: minutes }, precision: "minute" }),
      h(UITimeRangeField, { defaultValue: { start: { ...minutes, hour: 9 }, end: minutes }, precision: "minute" }, () => [
        h(UITimeRangeFieldStartInput, { id: "time-range-start" }),
        h(UITimeRangeFieldEndInput, { id: "time-range-end" }),
      ]),
      h(UITimeRangeField, { defaultValue: { start: { ...seconds, hour: 9 }, end: seconds }, precision: "second" }, () =>
        h(UITimeRangeFieldEndInput, { id: "time-range-end-seconds" })),
      h(UITimePicker, { id: "time-picker", defaultValue: seconds, precision: "second" }),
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
  assertPickerInput(html, "precise-picker", "date-input", "22/08/2026", "DD/MM/YYYY");
  assertPickerInput(html, "precise-picker", "time-input", "05.30.12,345 PM", "hh.mm.ss,SSS AM/PM");
  assertPickerInput(html, "minute-picker", "time-input", "05.30 PM", "hh.mm AM/PM");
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
      pickerExample("minute-range", UIDateTimeRangePicker, { defaultValue: { start, end }, inputLayout: "split", precision: "minute" }),
      h(UIDateTimeRangePicker, { defaultValue: { start, end }, precision: "minute" }, () =>
        h(UITimeField, { id: "nested-time", defaultValue: time, precision: "millisecond" }),
      ),
      pickerExample("precise-range", UIDateTimeRangePicker, { defaultValue: { start, end: { date, time } }, inputLayout: "split" }),
    ]),
  }));

  assertPickerInput(html, "minute-range", "start-time-input", "09.30 AM", "hh.mm AM/PM");
  assertPickerInput(html, "minute-range", "end-time-input", "05.30 PM", "hh.mm AM/PM");
  assertInput(html, "nested-time", "05.30.12,345 PM", "hh.mm.ss,SSS AM/PM");
  assertPickerInput(html, "precise-range", "end-time-input", "05.30.12,345 PM", "hh.mm.ss,SSS AM/PM");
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
      pickerExample("explicit-combined", UIDateTimePicker, { defaultValue: value, format, precision: "second", inputLayout: "combined" }),
      pickerExample("explicit-time", UIDateTimePicker, { defaultValue: value, format, precision: "second" }),
      pickerExample("explicit-range", UIDateTimeRangePicker, { defaultValue: { start: value, end: value }, format, inputLayout: "split" }),
      h(UIDateTimeRangePicker, { defaultValue: { start: value, end: value }, format }),
    ]),
  }));

  assertPickerInput(html, "explicit-combined", "date-time-input", "08-22-2026 @ 17-30", "MM-DD-YYYY @ HH-mm");
  assertPickerInput(html, "explicit-time", "time-input", "17-30", "HH-mm");
  assertPickerInput(html, "explicit-range", "start-time-input", "17-30", "HH-mm");
  assert.match(html, /<time\b[^>]*>08-22-2026 @ 17-30<\/time>/);
});
