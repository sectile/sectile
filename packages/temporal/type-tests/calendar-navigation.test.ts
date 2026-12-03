import { applyCalendarEvent, createCalendarState, findCalendarPeriodTarget, type CalendarEvent } from '@sectile/temporal/calendar';

const state = createCalendarState({ highlighted: { year: 2026, month: 5, day: 10 } });
findCalendarPeriodTarget(state, 'month', 1, { maxScan: 12 });
const event = { type: 'browse-period', unit: 'week', direction: -1 } satisfies CalendarEvent;
applyCalendarEvent(state, event);

// @ts-expect-error Period browsing accepts exactly one direction.
findCalendarPeriodTarget(state, 'month', 0);
