/* Law evidence: TMP-01 TMP-02 TMP-03 TMP-04 TMP-05 TMP-06 TMP-07 TMP-08 */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addDateDays,
  addDateMonths,
  addDateYears,
  compareDateValues,
  createDateValue,
  differenceInDateDays,
  formatDateValue,
  parseDateValue,
  tryCreateDateValue,
} from '../../.verification-dist/fields/date-field.js';
import {
  applyCalendarEvent,
  createCalendarMonth,
  createCalendarState,
  createCalendarWeek,
  isCalendarValueAvailable,
  tryCreateCalendarState,
} from '../../.verification-dist/calendar.js';

const date = (year, month, day) => createDateValue(year, month, day);

test('ISSUE-137: Calendar view and selected month retain validated getter captures', () => {
  let yearReads = 0;
  let monthReads = 0;
  const result = tryCreateCalendarState({ referenceDate: date(2024, 1, 31), view: {
    get year() { yearReads += 1; return yearReads === 1 ? 2024 : 0; },
    get month() { monthReads += 1; return monthReads === 1 ? 2 : 99; },
  } });
  assert.equal(result.ok, true);
  assert.deepEqual(result.value.view, { year: 2024, month: 2 });
  assert.equal(tryCreateCalendarState(result.value).ok, true);
  assert.equal(yearReads, 1);
  assert.equal(monthReads, 1);
  yearReads = 0;
  monthReads = 0;
  const selected = applyCalendarEvent(result.value, { type: 'select-month', value: {
    get year() { yearReads += 1; return yearReads === 1 ? 2024 : 0; },
    get month() { monthReads += 1; return monthReads === 1 ? 2 : 99; },
  } });
  assert.equal(selected.ok, true);
  assert.deepEqual(selected.value.state.highlighted, date(2024, 2, 29));
  assert.equal(yearReads, 1);
  assert.equal(monthReads, 1);
});

test('TMP-01: canonical ISO date formatting and parsing are inverse', () => {
  for (let year = 1; year <= 9_999; year += 137) {
    for (let month = 1; month <= 12; month += 1) {
      const value = date(year, month, 1 + ((year + month) % 27));
      assert.deepEqual(parseDateValue(formatDateValue(value)).value, value);
    }
  }
});

test('TMP-02: day addition and signed difference are inverse inside the domain', () => {
  const starts = [date(1, 1, 1), date(1900, 2, 28), date(2000, 2, 29), date(9998, 12, 31)];
  for (const start of starts) {
    for (const delta of [-365, -31, -1, 0, 1, 31, 365]) {
      const moved = addDateDays(start, delta);
      if (!moved.ok) continue;
      assert.equal(differenceInDateDays(moved.value, start), delta);
      assert.deepEqual(addDateDays(moved.value, -delta).value, start);
    }
  }
});

test('TMP-03: month and year changes use explicit end-of-month clamping', () => {
  assert.deepEqual(addDateMonths(date(2024, 1, 31), 1).value, date(2024, 2, 29));
  assert.deepEqual(addDateMonths(date(2023, 1, 31), 1).value, date(2023, 2, 28));
  assert.deepEqual(addDateYears(date(2024, 2, 29), 1).value, date(2025, 2, 28));
});

test('TMP-04: Gregorian century leap rules are exact', () => {
  assert.equal(tryCreateDateValue(1900, 2, 29).ok, false);
  assert.equal(tryCreateDateValue(2000, 2, 29).ok, true);
  assert.equal(tryCreateDateValue(2100, 2, 29).ok, false);
  assert.equal(tryCreateDateValue(2400, 2, 29).ok, true);
});

test('TMP-05: week and month projections have fixed contiguous cardinality', () => {
  const highlight = date(2026, 8, 26);
  const week = createCalendarWeek(highlight, 1);
  const month = createCalendarMonth({ year: 2026, month: 8 }, 1).flat();
  assert.equal(week.length, 7);
  assert.equal(month.length, 42);
  for (const values of [week, month]) {
    for (let index = 1; index < values.length; index += 1) {
      assert.equal(differenceInDateDays(values[index], values[index - 1]), 1);
    }
  }
});

test('calendar boundary projections preserve fixed grids with non-selectable padding dates', () => {
  const lowerMonth = createCalendarMonth({ year: 1, month: 1 }, 7).flat();
  const upperMonth = createCalendarMonth({ year: 9_999, month: 12 }, 1).flat();
  const lowerWeek = createCalendarWeek(date(1, 1, 1), 7);
  const upperWeek = createCalendarWeek(date(9_999, 12, 31), 1);

  for (const values of [lowerMonth, upperMonth]) assert.equal(values.length, 42);
  for (const values of [lowerWeek, upperWeek]) assert.equal(values.length, 7);

  const lowerPadding = lowerMonth.find((value) => value.year === 0);
  const upperPadding = upperMonth.find((value) => value.year === 10_000);
  assert.equal(lowerPadding?.outsideSupportedRange, true);
  assert.equal(upperPadding?.outsideSupportedRange, true);
  assert.equal(isCalendarValueAvailable(lowerPadding), false);
  assert.equal(isCalendarValueAvailable(upperPadding), false);
  assert.equal(lowerMonth.some((value) => value.year === 1 && value.month === 1 && value.day === 1), true);
  assert.equal(upperMonth.some((value) => value.year === 9_999 && value.month === 12 && value.day === 31), true);
});

test('TMP-06: empty calendars require an injected reference date', () => {
  const missing = tryCreateCalendarState();
  assert.equal(missing.ok, false);
  assert.equal(missing.error.code, 'calendar-reference-date-required');
  const referenceDate = date(2026, 8, 26);
  const state = createCalendarState({ referenceDate });
  assert.equal(compareDateValues(state.highlighted, referenceDate), 0);
  assert.deepEqual(state.view, { year: 2026, month: 8 });
});

test('calendar canonicalizes mutable value inputs before storing them', () => {
  const input = { year: 2024, month: 2, day: 29 };
  const state = createCalendarState({ value: input });
  input.year = 2023;

  assert.deepEqual(state.value, { year: 2024, month: 2, day: 29 });
  assert.deepEqual(state.highlighted, state.value);
  assert.equal(Object.isFrozen(state.value), true);
  assert.equal(Object.isFrozen(state.highlighted), true);
  assert.notEqual(state.value, input);
});

test('TMP-07: unavailable scans perform exactly the declared candidate work', () => {
  const state = createCalendarState({ referenceDate: date(5000, 1, 1) });
  const before = structuredClone(state);
  for (const event of ['previous-day', 'next-day']) {
    for (const maxScan of [1, 3, 16, 42, 366, 1000, 10_000]) {
      let calls = 0;
      const moved = applyCalendarEvent(state, event, {
        unavailable: () => { calls += 1; return true; }, maxScan,
      });
      assert.equal(moved.ok, false);
      assert.equal(moved.error.class, 'resource-rejection');
      assert.equal(moved.error.code, 'calendar-scan-exhausted');
      assert.equal(calls, maxScan);
      assert.deepEqual(state, before);
    }
  }
  let calls = 0;
  const accepted = applyCalendarEvent(state, 'next-day', {
    unavailable: () => ++calls < 3, maxScan: 10_000,
  });
  assert.equal(accepted.ok, true);
  assert.equal(calls, 3);
  assert.equal(accepted.value.commands.length, 1);
});

test('TMP-08: supported year boundaries reject overflow without mutation', () => {
  const below = addDateDays(date(1, 1, 1), -1);
  const above = addDateDays(date(9_999, 12, 31), 1);
  assert.equal(below.ok, false);
  assert.equal(above.ok, false);
  assert.equal(below.error.code, 'date-outside-supported-range');
  assert.equal(above.error.code, 'date-outside-supported-range');
});
