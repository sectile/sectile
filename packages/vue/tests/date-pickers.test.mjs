import assert from 'node:assert/strict';
import test from 'node:test';
import { renderToString } from '@vue/server-renderer';
import { createSSRApp, h } from 'vue';
import { createDateFieldFormat } from '@sectile/temporal/date-field';
import { TemporalProvider } from '../.verification-dist/temporal/temporal-provider.js';
import { FormRoot, FormField } from '../.verification-dist/form.js';
import { CalendarCell, CalendarContent, CalendarGrid, CalendarRoot } from '../.verification-dist/temporal/calendar.js';
import { DatePickerCell, DatePickerContent, DatePickerGrid, DatePickerInput, DatePickerMonthCell, DatePickerRoot, DatePickerTrigger, DatePickerYearViewTrigger } from '../.verification-dist/temporal/date-picker.js';
import { DateRangePickerCell, DateRangePickerContent, DateRangePickerEndInput, DateRangePickerGrid, DateRangePickerRoot, DateRangePickerStartInput, DateRangePickerTrigger } from '../.verification-dist/temporal/date-range-picker.js';
import { DateTimePickerCell, DateTimePickerContent, DateTimePickerDateInput, DateTimePickerDateTimeInput, DateTimePickerGrid, DateTimePickerRoot, DateTimePickerTimeInput, DateTimePickerTrigger } from '../.verification-dist/temporal/date-time-picker.js';
import { DateTimeRangePickerCell, DateTimeRangePickerContent, DateTimeRangePickerEndDateInput, DateTimeRangePickerEndDateTimeInput, DateTimeRangePickerEndTimeInput, DateTimeRangePickerGrid, DateTimeRangePickerRoot, DateTimeRangePickerStartDateInput, DateTimeRangePickerStartDateTimeInput, DateTimeRangePickerStartTimeInput, DateTimeRangePickerTrigger } from '../.verification-dist/temporal/date-time-range-picker.js';
import { RangeCalendarCell, RangeCalendarContent, RangeCalendarGrid, RangeCalendarRoot } from '../.verification-dist/temporal/range-calendar.js';
import { MonthPickerCell, MonthPickerContent, MonthPickerGrid, MonthPickerInput, MonthPickerRoot, MonthPickerTrigger } from '../.verification-dist/temporal/month-picker.js';
import { MonthRangePickerCell, MonthRangePickerContent, MonthRangePickerEndInput, MonthRangePickerGrid, MonthRangePickerRoot, MonthRangePickerStartInput, MonthRangePickerTrigger } from '../.verification-dist/temporal/month-range-picker.js';
import { YearPickerCell, YearPickerContent, YearPickerGrid, YearPickerInput, YearPickerNextPage, YearPickerPreviousPage, YearPickerRoot, YearPickerTrigger } from '../.verification-dist/temporal/year-picker.js';
import { YearRangePickerCell, YearRangePickerContent, YearRangePickerEndInput, YearRangePickerGrid, YearRangePickerRoot, YearRangePickerStartInput, YearRangePickerTrigger } from '../.verification-dist/temporal/year-range-picker.js';

async function render(component) { return renderToString(createSSRApp({ render: component })); }
const date = Object.freeze({ year: 2026, month: 8, day: 22 });

test('day pickers use an explicit editing format under a different locale', async () => {
  const format = createDateFieldFormat({ order: ['day', 'month', 'year'], literals: ['', '/', '/', ''] });
  const html = await render(() => h(TemporalProvider, { locale: 'ko-KR' }, () => [
    h(DatePickerRoot, { defaultValue: date, format }, () => h(DatePickerInput)),
    h(DateRangePickerRoot, { defaultValue: { start: date, end: { ...date, day: 23 } }, format },
      () => [h(DateRangePickerStartInput), h(DateRangePickerEndInput)]),
  ]));
  assert.equal([...html.matchAll(/placeholder="DD\/MM\/YYYY"/gu)].length, 3);
  assert.equal([...html.matchAll(/value="22\/08\/2026"/gu)].length, 2);
  assert.match(html, /value="23\/08\/2026"/u);
});

test('readonly picker SSR projects inherited native constraints without another submitted value', async () => {
  const html = await render(() => h(FormRoot, {}, { default: () => h(FormField, { name: 'delivery', form: 'schedule', required: true }, {
    default: () => h(MonthPickerRoot, {}, { default: () => h(MonthPickerInput, { readonly: true }) }),
  }) }));
  const select = html.match(/<select\b[^>]*>/u)?.[0];
  assert.ok(select);
  assert.match(select, /\brequired(?:[\s=>])/u);
  assert.match(select, /\bform="schedule"/u);
  assert.doesNotMatch(select, /\bname=/u);
  assert.match(html, /<option value(?:="")? selected>/u);
  assert.match(html, /<input\b(?=[^>]*name="delivery")(?=[^>]*form="schedule")[^>]*>/u);
});

test('all picker SSR roots project only the requested view and honor week-start policies', async () => {
  const seed = { year: 2026, month: 10, day: 14 };
  for (const [Root, Content, wrappedDatePolicies] of [
    [CalendarRoot, CalendarContent, false], [RangeCalendarRoot, RangeCalendarContent, false], [DatePickerRoot, DatePickerContent, false], [DateRangePickerRoot, DateRangePickerContent, false],
    [DateTimePickerRoot, DateTimePickerContent, true], [DateTimeRangePickerRoot, DateTimeRangePickerContent, true], [MonthPickerRoot, MonthPickerContent, false], [MonthRangePickerRoot, MonthRangePickerContent, false],
    [YearPickerRoot, YearPickerContent, false], [YearRangePickerRoot, YearRangePickerContent, false],
  ]) for (const weekStartsOn of [1, 7]) for (const view of ['week', 'month', 'year']) {
    let projection;
    const calendar = { weekStartsOn };
    await render(() => h(Root, { referenceDate: seed, defaultHighlightedValue: seed, defaultView: view,
      policies: wrappedDatePolicies ? { date: calendar } : calendar,
    }, { default: state => { projection = state; return h(Content, {}, { default: content => {
      assert.equal(content.presentation, undefined); assert.equal(Object.isFrozen(content), true);
      assert.deepEqual(content.value, state.value); assert.equal(content.dates, state.dates); assert.equal(content.months, state.months);
      return h('output', content.viewMode);
    } }); } }));
    assert.equal(projection.viewMode, view);
    assert.equal(projection.dates.flat().length, view === 'week' ? 7 : view === 'month' ? 42 : 0, Root.name + ':' + view);
    assert.equal(projection.months.flat().length, view === 'year' ? 12 : 0, Root.name + ':' + view);
    if (view === 'week') assert.deepEqual(projection.dates[0][0], { year: 2026, month: 10, day: weekStartsOn === 1 ? 12 : 11 });
    if (view === 'month') assert.deepEqual(projection.dates[0][0], { year: 2026, month: 9, day: weekStartsOn === 1 ? 28 : 27 });
  }
});

test('Vue calendar exposes a persistent native grid', async () => {
  const html = await render(() => h(CalendarRoot, { defaultValue: date }, {
    default: ({ dates }) => h(CalendarContent, null, {
      default: () => h(CalendarGrid, null, {
        default: () => dates.flat().map((value) => h(CalendarCell, { value }, { default: () => String(value.day) })),
      }),
    }),
  }));
  assert.match(html, /role="grid"/);
  assert.match(html, /data-part="cell"/);
});

test('inline calendar SSR renders the hydrated grid name, inline surface, and single Tab entry', async () => {
  const highlighted = Object.freeze({ year: 2026, month: 10, day: 3 });
  for (const [Root, Content, Grid, Cell] of [[CalendarRoot, CalendarContent, CalendarGrid, CalendarCell], [RangeCalendarRoot, RangeCalendarContent, RangeCalendarGrid, RangeCalendarCell]]) {
    for (const label of [undefined, 'Delivery date']) {
      const html = await render(() => h(Root, { defaultHighlightedValue: highlighted, ...(label === undefined ? {} : { label }) }, {
        default: ({ dates }) => h(Content, null, {
          default: () => h(Grid, { 'aria-label': 'Author grid' }, {
            default: () => dates.flat().map((value) => h(Cell, { value }, { default: () => String(value.day) })),
          }),
        }),
      }));
      const name = `${Root.name} ${label ?? 'author label'}`;
      assert.match(html, /<div(?=[^>]*data-part="content")(?=[^>]*role="group")(?![^>]*aria-modal)[^>]*>/u, name);
      assert.match(html, new RegExp(`<div(?=[^>]*role="grid")(?=[^>]*aria-label="${label ?? 'Author grid'}")(?=[^>]*tabindex="-1")[^>]*>`, 'u'), name);
      assert.deepEqual([...html.matchAll(/<[^>]*\stabindex="0"[^>]*>/gu)].map(([tag]) => tag.match(/data-sectile-picker-date="([^"]+)"/u)?.[1]), ['2026-10-03'], name);
    }
  }
});

test('ISSUE-139: day-picker SSR exposes policy availability through slot and native semantics', async () => {
  const blocked = Object.freeze({ year: 2026, month: 9, day: 15 });
  const available = Object.freeze({ year: 2026, month: 9, day: 16 });
  const unavailable = (value) => value.year === blocked.year && value.month === blocked.month && value.day === blocked.day;
  const directPolicies = { unavailable };
  const dateTimePolicies = { date: { unavailable } };
  const cases = [
    ['calendar', CalendarRoot, CalendarContent, CalendarGrid, CalendarCell, null, { defaultHighlightedValue: blocked, policies: directPolicies }],
    ['range-calendar', RangeCalendarRoot, RangeCalendarContent, RangeCalendarGrid, RangeCalendarCell, null, { defaultHighlightedValue: blocked, policies: directPolicies }],
    ['date', DatePickerRoot, DatePickerContent, DatePickerGrid, DatePickerCell, DatePickerTrigger, { defaultHighlightedValue: blocked, defaultOpen: true, policies: directPolicies }],
    ['date-range', DateRangePickerRoot, DateRangePickerContent, DateRangePickerGrid, DateRangePickerCell, DateRangePickerTrigger, { defaultHighlightedValue: blocked, defaultOpen: true, policies: directPolicies }],
    ['date-time', DateTimePickerRoot, DateTimePickerContent, DateTimePickerGrid, DateTimePickerCell, DateTimePickerTrigger, { defaultHighlightedValue: blocked, defaultOpen: true, policies: dateTimePolicies }],
    ['date-time-range', DateTimeRangePickerRoot, DateTimeRangePickerContent, DateTimeRangePickerGrid, DateTimeRangePickerCell, DateTimeRangePickerTrigger, { defaultHighlightedValue: blocked, defaultOpen: true, policies: dateTimePolicies }],
  ];

  for (const [name, Root, Content, Grid, Cell, Trigger, props] of cases) {
    const html = await render(() => h(Root, props, {
      default: () => [
        ...(Trigger === null ? [] : [h(Trigger)]),
        h(Content, null, {
          default: () => h(Grid, null, {
            default: () => [
              h(Cell, { value: blocked }, { default: ({ disabled }) => disabled ? 'slot-disabled' : 'slot-enabled' }),
              h(Cell, { value: available }, { default: ({ disabled }) => disabled ? 'available-disabled' : 'available-enabled' }),
            ],
          }),
        }),
      ],
    }));
    assert.match(
      html,
      /<button(?=[^>]*data-sectile-picker-date="2026-09-15")(?=[^>]*aria-disabled="true")(?=[^>]*\sdisabled(?:\s|>))[^>]*>slot-disabled<\/button>/u,
      name,
    );
    assert.match(
      html,
      /<button(?=[^>]*data-sectile-picker-date="2026-09-16")(?=[^>]*aria-disabled="false")(?![^>]*\sdisabled(?:\s|>))[^>]*>available-enabled<\/button>/u,
      name,
    );
  }

  const rootDisabled = await render(() => h(DatePickerRoot, {
    defaultHighlightedValue: available,
    defaultOpen: true,
    disabled: true,
  }, {
    default: () => [h(DatePickerTrigger), h(DatePickerContent, null, {
      default: () => h(DatePickerGrid, null, {
        default: () => h(DatePickerCell, { value: available }, { default: ({ disabled }) => disabled ? 'root-disabled' : 'root-enabled' }),
      }),
    })],
  }));
  assert.match(rootDisabled, /aria-disabled="true"/u);
  assert.match(rootDisabled, /root-disabled/u);
});

test('Vue date picker keeps trigger, text input, content, grid, and cells composable', async () => {
  const html = await render(() => h(DatePickerRoot, { defaultValue: date, defaultOpen: true }, {
    default: ({ dates }) => [h(DatePickerTrigger), h(DatePickerInput), h(DatePickerContent, null, {
      default: () => h(DatePickerGrid, null, { default: () => dates.flat().map((value) => h(DatePickerCell, { value })) }),
    })],
  }));
  assert.match(html, /aria-haspopup="dialog"/);
  assert.match(html, /data-part="input"/);
  assert.match(html, /role="dialog"/);
  assert.match(html, /role="grid"/);
});

test('Vue range and date-time pickers expose canonical text endpoint inputs', async () => {
  const range = { start: date, end: { year: 2026, month: 8, day: 24 } };
  const time = { hour: 10, minute: 30, second: 0, millisecond: 0 };
  const dateRange = await render(() => h(DateRangePickerRoot, { defaultValue: range }, { default: () => [h(DateRangePickerStartInput), h(DateRangePickerEndInput)] }));
  const dateTime = await render(() => h(DateTimePickerRoot, { defaultValue: { date, time } }, { default: () => [h(DateTimePickerDateTimeInput), h(DateTimePickerDateInput), h(DateTimePickerTimeInput)] }));
  const dateTimeRange = await render(() => h(DateTimeRangePickerRoot, { defaultValue: { start: { date, time }, end: { date, time: { ...time, hour: 11 } } } }, { default: () => [h(DateTimeRangePickerStartDateTimeInput), h(DateTimeRangePickerStartDateInput), h(DateTimeRangePickerStartTimeInput), h(DateTimeRangePickerEndDateTimeInput), h(DateTimeRangePickerEndDateInput), h(DateTimeRangePickerEndTimeInput)] }));
  assert.match(dateRange, /data-part="start-input"/);
  assert.match(dateRange, /data-part="end-input"/);
  assert.match(dateTime, /data-part="date-time-input"/);
  assert.match(dateTime, /type="text" value="2026-08-22T10:30"/);
  assert.match(dateTime, /data-part="date-input"/);
  assert.match(dateTime, /data-part="time-input"/);
  assert.match(dateTimeRange, /data-part="start-date-time-input"/);
  assert.equal((dateTimeRange.match(/type="text"/g) ?? []).length, 6);
  assert.match(dateTimeRange, /data-part="start-date-input"/);
  assert.match(dateTimeRange, /data-part="start-time-input"/);
  assert.match(dateTimeRange, /data-part="end-date-time-input"/);
  assert.match(dateTimeRange, /data-part="end-date-input"/);
  assert.match(dateTimeRange, /data-part="end-time-input"/);
});

test('Vue date picker exposes explicit view controls and a year projection', async () => {
  const html = await render(() => h(DatePickerRoot, { defaultValue: date, defaultOpen: true, defaultView: 'year' }, {
    default: ({ months }) => [h(DatePickerYearViewTrigger, null, { default: () => 'Year' }), h(DatePickerContent, null, {
      default: () => h(DatePickerGrid, null, { default: () => months.flat().map((value) => h(DatePickerMonthCell, { value }, { default: () => String(value.month) })) }),
    })],
  }));
  assert.match(html, /data-part="year-view-trigger"/);
  assert.match(html, /aria-pressed="true"/);
  assert.equal((html.match(/data-part="month-cell"/g) ?? []).length, 12);
});

test('Vue date-time pickers keep their calendar composition available', async () => {
  const time = { hour: 10, minute: 30 };
  const end = { year: 2026, month: 8, day: 24 };
  const dateTime = await render(() => h(DateTimePickerRoot, { defaultValue: { date, time }, defaultOpen: true }, {
    default: ({ dates }) => [h(DateTimePickerTrigger), h(DateTimePickerContent, null, {
      default: () => h(DateTimePickerGrid, null, { default: () => dates.flat().map((value) => h(DateTimePickerCell, { value })) }),
    })],
  }));
  const dateTimeRange = await render(() => h(DateTimeRangePickerRoot, { defaultValue: { start: { date, time }, end: { date: end, time } }, defaultOpen: true }, {
    default: ({ dates }) => [h(DateTimeRangePickerTrigger), h(DateTimeRangePickerContent, null, {
      default: () => h(DateTimeRangePickerGrid, null, { default: () => dates.flat().map((value) => h(DateTimeRangePickerCell, { value })) }),
    })],
  }));
  assert.match(dateTime, /aria-haspopup="dialog"/);
  assert.match(dateTime, /role="grid"/);
  assert.match(dateTimeRange, /aria-haspopup="dialog"/);
  assert.match(dateTimeRange, /role="grid"/);
});

test('Vue period pickers expose distinct scopes and projections', async () => {
  const range = { start: { year: 2026, month: 8, day: 20 }, end: { year: 2026, month: 8, day: 24 } };
  const rangeCalendar = await render(() => h(RangeCalendarRoot, { defaultValue: range }, {
    default: ({ dates }) => h(RangeCalendarContent, null, {
      default: () => h(RangeCalendarGrid, null, {
        default: () => dates.flat().map((value) => h(RangeCalendarCell, { value }, { default: () => String(value.day) })),
      }),
    }),
  }));
  const monthPicker = await render(() => h(MonthPickerRoot, { defaultValue: date, defaultOpen: true }, {
    default: ({ months }) => [h(MonthPickerInput), h(MonthPickerTrigger), h(MonthPickerContent, null, {
      default: () => h(MonthPickerGrid, null, {
        default: () => months.flat().map((value) => h(MonthPickerCell, { value }, { default: () => String(value.month) })),
      }),
    })],
  }));
  const monthRange = await render(() => h(MonthRangePickerRoot, { defaultValue: range, defaultOpen: true }, {
    default: ({ months }) => [h(MonthRangePickerStartInput), h(MonthRangePickerEndInput), h(MonthRangePickerTrigger), h(MonthRangePickerContent, null, {
      default: () => h(MonthRangePickerGrid, null, {
        default: () => months.flat().map((value) => h(MonthRangePickerCell, { value }, { default: () => String(value.month) })),
      }),
    })],
  }));
  const yearPicker = await render(() => h(YearPickerRoot, { defaultValue: date, defaultOpen: true }, {
    default: ({ years }) => [h(YearPickerInput), h(YearPickerTrigger), h(YearPickerPreviousPage), h(YearPickerNextPage), h(YearPickerContent, null, {
      default: () => h(YearPickerGrid, null, {
        default: () => years.flat().map((value) => h(YearPickerCell, { value }, { default: () => String(value.year) })),
      }),
    })],
  }));
  const yearRange = await render(() => h(YearRangePickerRoot, { defaultValue: range, defaultOpen: true }, {
    default: ({ years }) => [h(YearRangePickerStartInput), h(YearRangePickerEndInput), h(YearRangePickerTrigger), h(YearRangePickerContent, null, {
      default: () => h(YearRangePickerGrid, null, {
        default: () => years.flat().map((value) => h(YearRangePickerCell, { value }, { default: () => String(value.year) })),
      }),
    })],
  }));
  const boundedMonthPicker = await render(() => h(MonthPickerRoot, {
    defaultValue: { year: 2026, month: 9, day: 1 },
    defaultOpen: true,
    policies: { min: { year: 2026, month: 9, day: 1 } },
  }, {
    default: ({ months }) => [h(MonthPickerTrigger), h(MonthPickerContent, null, {
      default: () => h(MonthPickerGrid, null, {
        default: () => months.flat().map((value) => h(MonthPickerCell, { value }, { default: () => String(value.month) })),
      }),
    })],
  }));

  assert.match(rangeCalendar, /data-scope="range-calendar"/);
  assert.match(rangeCalendar, /data-in-range(?:[ >])/);
  assert.equal((monthPicker.match(/data-part="cell"/g) ?? []).length, 12);
  assert.match(monthPicker, /data-scope="month-picker"/);
  assert.match(monthPicker, /value="2026-08"/);
  assert.match(monthPicker, /data-sectile-picker-month="2026-08"[^>]*data-selected/u);
  assert.match(monthRange, /data-scope="month-range-picker"/);
  assert.match(monthRange, /data-part="start-input"/);
  assert.match(monthRange, /value="2026-08"/);
  assert.match(yearPicker, /data-part="previous-page"/);
  assert.match(yearPicker, /value="2026"/);
  assert.match(yearPicker, /data-sectile-picker-year="2026"[^>]*data-selected/u);
  assert.match(yearPicker, /<button(?=[^>]*data-sectile-picker-year="2026")(?=[^>]*data-current)(?=[^>]*aria-current="date")[^>]*>/u);
  assert.match(yearPicker, /data-part="next-page"/);
  assert.equal((yearPicker.match(/data-part="cell"/g) ?? []).length, 12);
  assert.match(yearRange, /data-scope="year-range-picker"/);
  assert.match(yearRange, /data-part="end-input"/);
  assert.match(boundedMonthPicker, /<button(?=[^>]*data-sectile-picker-month="2026-08")(?=[^>]*disabled)[^>]*>/u);
  assert.match(boundedMonthPicker, /<button(?=[^>]*data-sectile-picker-month="2026-09")(?=[^>]*aria-disabled="false")[^>]*>/u);
});
