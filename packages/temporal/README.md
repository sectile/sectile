# @sectile/temporal

Renderer-neutral date/time fields, calendars and picker state.

```sh
pnpm add @sectile/temporal
```

Import focused entries such as `@sectile/temporal/date-field`. Values are
ISO/Gregorian civil dates and timezone-free wall-clock times, not instants.
Supply an explicit `referenceDate` for deterministic empty calendar state.

`findCalendarPeriodTarget` from `@sectile/temporal/calendar` finds the first
selectable date beyond the displayed week, month, or year. It observes date
bounds and unavailable dates, and can skip a period with no selectable dates.
Dispatch `browse-period` through `applyCalendarEvent` to move the highlight
without changing the selected value. Use the existing day and month movement
events for keyboard navigation relative to the highlighted date.
