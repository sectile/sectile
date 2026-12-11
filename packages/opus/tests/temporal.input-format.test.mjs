import assert from 'node:assert/strict'
import test from 'node:test'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import {
  Calendar as UICalendar, RangeCalendar as UIRangeCalendar,
  createDateFieldFormat as createUIDateFieldFormat, createDateTimeFieldFormat as createUIDateTimeFieldFormat, createTimeFieldFormat as createUITimeFieldFormat, DateField as UIDateField, DateRangeField as UIDateRangeField, DateRangeFieldStartInput as UIDateRangeFieldStartInput, DateRangeFieldEndInput as UIDateRangeFieldEndInput,
  DateTimeField as UIDateTimeField, DateTimeRangeField as UIDateTimeRangeField,
  TemporalProvider as UITemporalProvider, TimeField as UITimeField,
  TimeRangeField as UITimeRangeField, TimeRangeFieldStartInput as UITimeRangeFieldStartInput, TimeRangeFieldEndInput as UITimeRangeFieldEndInput,
} from '@sectile/opus'

const date = { year: 2026, month: 8, day: 22 }
const time = { hour: 17, minute: 30, second: 12, millisecond: 345 }
const seconds = { ...time, millisecond: 0 }
const minutes = { ...seconds, second: 0 }
const inputFormats = {
  date: { order: ['day', 'month', 'year'], separator: '/' },
  time: { hourCycle: 'h12', separator: '.', fractionSeparator: ',', dayPeriods: ['AM', 'PM'] },
  dateTime: { order: ['time', 'date'], separator: ', ' },
}

function assertInput(html, id, value, placeholder) {
  const input = html.match(new RegExp(`<input\\b[^>]*\\bid="${id}"[^>]*>`))?.[0]
  assertInputMarkup(input, value, placeholder)
}

function assertInputMarkup(input, value, placeholder) {
  assert.ok(input, `SSR should render an input with ${value}`)
  assert.ok(input.includes(`value="${value}"`), input)
  if (placeholder) assert.ok(input.includes(`placeholder="${placeholder}"`), input)
}

function pickerExample(id, component, props) {
  return h('section', { id }, [h(component, props)])
}

function assertPickerInput(html, id, part, value, placeholder) {
  const example = html.match(new RegExp(`<section id="${id}">([\\s\\S]*?)</section>`))?.[1]
  const input = example?.match(new RegExp(`<input\\b[^>]*\\bdata-part="${part}"[^>]*>`))?.[0]
  assertInputMarkup(input, value, placeholder)
}

test('explicit date formats take precedence over Provider formats', async () => {
  const format = createUIDateFieldFormat({ order: ['month', 'day', 'year'], literals: ['', '-', '-', ''] })
  const html = await renderToString(createSSRApp({
    render: () => h(UITemporalProvider, { inputFormats }, () => [
      h(UIDateField, { id: 'field-format', defaultValue: date, format }),
      h(UIDateRangeField, { defaultValue: { start: date, end: date }, format }, () =>
        h(UIDateRangeFieldStartInput, { id: 'range-format' })),
    ]),
  }))
  for (const id of ['field-format', 'range-format']) assertInput(html, id, '08-22-2026', 'MM-DD-YYYY')
})

test('custom formats reach the SSR input values and placeholders of fields and pickers', async () => {
  const html = await renderToString(createSSRApp({
    render: () => h(UITemporalProvider, { inputFormats }, () => [
      h(UIDateField, { id: 'date', defaultValue: date }),
      h(UIDateField, { id: 'native-date', defaultValue: date, native: true }),
      h(UITimeField, { id: 'time', defaultValue: time, precision: 'millisecond' }),
      h(UIDateTimeField, { id: 'appointment', defaultValue: { date, time: seconds }, precision: 'second' }),
      h(UIDateRangeField, { defaultValue: { start: date, end: { ...date, day: 25 } } }, () => [
        h(UIDateRangeFieldStartInput, { id: 'range-start' }),
        h(UIDateRangeFieldEndInput, { id: 'range-end' }),
      ]),
      pickerExample('precise-picker', UIDateTimeField, { defaultValue: { date, time }, inputLayout: 'split' }),
      pickerExample('minute-picker', UIDateTimeField, { defaultValue: { date, time: minutes }, inputLayout: 'split', precision: 'minute' }),
      h(UITimeRangeField, { defaultValue: { start: { ...minutes, hour: 9 }, end: minutes }, precision: 'minute' }, () => [
        h(UITimeRangeFieldStartInput, { id: 'time-range-start' }),
        h(UITimeRangeFieldEndInput, { id: 'time-range-end' }),
      ]),
      h(UITimeRangeField, { defaultValue: { start: { ...seconds, hour: 9 }, end: seconds }, precision: 'second' }, () =>
        h(UITimeRangeFieldEndInput, { id: 'time-range-end-seconds' })),
      h(UITimeField, { id: 'time-picker', defaultValue: seconds, precision: 'second' }),
      h(UITemporalProvider, { inputFormats: { date: { separator: '-' } } }, () =>
        h(UIDateField, { id: 'nested-date', defaultValue: date })),
    ]),
  }))

  assertInput(html, 'date', '22/08/2026', 'DD/MM/YYYY')
  assertInput(html, 'native-date', '2026-08-22')
  assertInput(html, 'time', '05.30.12,345 PM', 'hh.mm.ss,SSS AM/PM')
  assertInput(html, 'appointment', '05.30.12 PM, 22/08/2026', 'hh.mm.ss AM/PM, DD/MM/YYYY')
  assertInput(html, 'range-start', '22/08/2026', 'DD/MM/YYYY')
  assertInput(html, 'range-end', '25/08/2026', 'DD/MM/YYYY')
  assertPickerInput(html, 'precise-picker', 'date-input', '22/08/2026', 'DD/MM/YYYY')
  assertPickerInput(html, 'precise-picker', 'time-input', '05.30.12,345 PM', 'hh.mm.ss,SSS AM/PM')
  assertPickerInput(html, 'minute-picker', 'time-input', '05.30 PM', 'hh.mm AM/PM')
  assertInput(html, 'time-range-start', '09.30 AM', 'hh.mm AM/PM')
  assertInput(html, 'time-range-end', '05.30 PM', 'hh.mm AM/PM')
  assertInput(html, 'time-range-end-seconds', '05.30.12 PM', 'hh.mm.ss AM/PM')
  assertInput(html, 'time-picker', '05.30.12 PM', 'hh.mm.ss AM/PM')
  assertInput(html, 'nested-date', '22-08-2026', 'DD-MM-YYYY')
})

test('split date-time ranges use the requested time precision and inherit the input format', async () => {
  const start = { date, time: { ...time, hour: 9, second: 0, millisecond: 0 } }
  const end = { date, time: { ...start.time, hour: 17 } }
  const html = await renderToString(createSSRApp({
    render: () => h(UITemporalProvider, { inputFormats }, () => [
      pickerExample('minute-range', UIDateTimeRangeField, { defaultValue: { start, end }, inputLayout: 'split', precision: 'minute' }),
      h(UIDateTimeRangeField, { defaultValue: { start, end }, precision: 'minute' }, () =>
        h(UITimeField, { id: 'nested-time', defaultValue: time, precision: 'millisecond' }),
      ),
      pickerExample('precise-range', UIDateTimeRangeField, { defaultValue: { start, end: { date, time } }, inputLayout: 'split' }),
    ]),
  }))

  assertPickerInput(html, 'minute-range', 'start-time-input', '09.30 AM', 'hh.mm AM/PM')
  assertPickerInput(html, 'minute-range', 'end-time-input', '05.30 PM', 'hh.mm AM/PM')
  assertInput(html, 'nested-time', '05.30.12,345 PM', 'hh.mm.ss,SSS AM/PM')
  assertPickerInput(html, 'precise-range', 'end-time-input', '05.30.12,345 PM', 'hh.mm.ss,SSS AM/PM')
})

test('picker fields own their open state from the first render', async () => {
  // An `open` that starts undefined makes the root uncontrolled, and opening later switches its ownership.
  const opens = []
  const app = createSSRApp({ render: () => [h(UIDateField, { picker: true }), h(UIDateTimeField, { picker: true })] })
  app.mixin({ beforeCreate() { if (/^Sectile.*PickerRoot$/.test(this.$options.name ?? '')) opens.push(this.$props.open) } })
  await renderToString(app)
  assert.deepEqual(opens, [false, false])
})

test('a time range picker renders both formatted lists when open', async () => {
  const start = { ...minutes, hour: 9 }
  const html = await renderToString(createSSRApp({
    render: () => h(UITemporalProvider, { inputFormats }, () => [
      pickerExample('time-range-picker', UITimeRangeField, {
        defaultValue: { start, end: minutes }, precision: 'minute', picker: true, defaultOpen: true,
        startLabel: 'Opening', endLabel: 'Closing',
      }),
      pickerExample('closed-time-range-picker', UITimeRangeField, { picker: true }),
    ]),
  }))

  assertPickerInput(html, 'time-range-picker', 'start-input', '09.30 AM', 'hh.mm AM/PM')
  assertPickerInput(html, 'time-range-picker', 'end-input', '05.30 PM', 'hh.mm AM/PM')
  assert.match(html, /aria-expanded="true"/)
  assert.equal((html.match(/<[^>]+(?=[^>]*role="listbox")(?=[^>]*aria-label="AM \/ PM")[^>]*>/g) ?? []).length, 2)
  const closedPicker = html.match(/<section id="closed-time-range-picker">([\s\S]*?)<\/section>/)?.[1]
  assert.ok(closedPicker)
  assert.match(closedPicker, /aria-expanded="false"/)
  assert.doesNotMatch(closedPicker, /role="listbox"/)
})

test('explicit picker formats override provider settings and the precision prop', async () => {
  const format = createUIDateTimeFieldFormat({
    date: createUIDateFieldFormat({ order: ['month', 'day', 'year'], literals: ['', '-', '-', ''] }),
    time: createUITimeFieldFormat({ precision: 'minute', literals: ['', '-', ''] }),
    separator: ' @ ',
  })
  const value = { date, time: minutes }
  const html = await renderToString(createSSRApp({
    render: () => h(UITemporalProvider, { inputFormats }, () => [
      pickerExample('explicit-combined', UIDateTimeField, { defaultValue: value, format, precision: 'second', inputLayout: 'combined' }),
      pickerExample('explicit-time', UIDateTimeField, { defaultValue: value, format, precision: 'second', inputLayout: 'split' }),
      pickerExample('explicit-range', UIDateTimeRangeField, { defaultValue: { start: value, end: value }, format, inputLayout: 'split' }),
      h(UIDateTimeRangeField, { defaultValue: { start: value, end: value }, format, inputLayout: 'summary' }),
    ]),
  }))

  assertPickerInput(html, 'explicit-combined', 'date-time-input', '08-22-2026 @ 17-30', 'MM-DD-YYYY @ HH-mm')
  assertPickerInput(html, 'explicit-time', 'time-input', '17-30', 'HH-mm')
  assertPickerInput(html, 'explicit-range', 'start-time-input', '17-30', 'HH-mm')
  assert.match(html, /<time\b[^>]*>08-22-2026 @ 17-30<\/time>/)
})

test('temporal fields bind the same frame, editor and picker action roles', async () => {
  const fields = [
    [UIDateField, {}, 1], [UIDateField, { granularity: 'month' }, 1], [UIDateField, { granularity: 'year' }, 1],
    [UIDateRangeField, {}, 2], [UIDateRangeField, { granularity: 'month' }, 2], [UIDateRangeField, { granularity: 'year' }, 2],
    [UITimeField, {}, 1], [UITimeRangeField, { precision: 'minute' }, 2],
    [UIDateTimeField, {}, 1], [UIDateTimeField, { inputLayout: 'split' }, 2], [UIDateTimeRangeField, {}, 4],
  ]
  for (const [component, props, editors] of fields) {
    const html = await renderToString(createSSRApp({ render: () => h(component, { ...props, picker: true, size: 'sm' }) }))
    assert.match(html, /<[^>]+data-opus-field-layout="temporal"[^>]+data-opus-control-size="sm"[^>]+data-opus-style-role="field"[^>]+data-opus-style-slot="root"/)
    assert.equal((html.match(/<input[^>]+data-opus-style-role="field"[^>]+data-opus-style-slot="editor"/g) ?? []).length, editors)
    assert.match(html, /<button[^>]+data-opus-button-layout="field-action"[^>]+data-opus-style-role="button"[^>]+data-part="trigger"/)
  }
})

test('explicit date-time formats reach both date-time pickers even with a 24-hour provider', async () => {
  const format = createUIDateTimeFieldFormat({
    date: createUIDateFieldFormat({ order: ['year', 'month', 'day'] }),
    time: createUITimeFieldFormat({ precision: 'minute', hourCycle: 'h12', dayPeriods: ['오전', '오후'] }),
    separator: ' ',
  })
  const start = { date, time: { ...minutes, hour: 9 } }
  const end = { date, time: minutes }
  const html = await renderToString(createSSRApp({
    render: () => h(UITemporalProvider, {
      formatting: { locale: 'ko-KR', timeZone: 'Asia/Seoul' }, inputFormats: { time: { hourCycle: 'h23' } }, referenceDate: date,
    }, () => [
      pickerExample('explicit-open-date-time', UIDateTimeField, { defaultValue: end, format, picker: true, defaultOpen: true }),
      pickerExample('explicit-open-date-time-range', UIDateTimeRangeField, { defaultValue: { start, end }, format, picker: true, defaultOpen: true }),
    ]),
  }))
  assert.equal((html.match(/<[^>]+(?=[^>]*role="listbox")(?=[^>]*aria-label="오전 \/ 오후")[^>]*>/g) ?? []).length, 3)
  assert.equal((html.match(/<span[^>]+class="opus-time-picker-column__label"[^>]*>오전 \/ 오후<\/span>/g) ?? []).length, 3)
})

test('inline time columns expose the field and calendar interaction states', async () => {
  for (const [component, props] of [
    [UITimeField, { inline: true, modelValue: minutes }],
    [UICalendar, { defaultValue: date, time: minutes }],
    [UIRangeCalendar, { defaultValue: { start: date, end: date }, startTime: minutes, endTime: minutes }],
  ]) {
    const render = state => renderToString(createSSRApp({ render: () => h(component, { ...props, ...state }) }))
    assert.match(await render({ readonly: true }), /<[^>]+(?=[^>]*role="listbox")(?=[^>]*aria-readonly="true")[^>]*>/)
    assert.match(await render({ disabled: true }), /<[^>]+(?=[^>]*role="listbox")(?=[^>]*aria-disabled="true")(?=[^>]*tabindex="-1")[^>]*>/)
  }
})
