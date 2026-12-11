# @sectile/temporal

[![npm](https://img.shields.io/npm/v/@sectile/temporal)](https://www.npmjs.com/package/@sectile/temporal)
[![license](https://img.shields.io/npm/l/@sectile/temporal)](https://github.com/sectile/sectile/blob/main/packages/temporal/LICENSE)

Renderer-neutral date and time fields, calendars, and picker state.

```sh
npm install @sectile/temporal
```

## Highlights

- **Calendar values, not instants**: `2026-09-18` stays a day and `09:30` stays a wall-clock time.
- **No timezone database**: combine values with a timezone only when your application decides to.
- **Strict input**: invalid dates are rejected instead of normalized.
- **Deterministic calendars**: an explicit `referenceDate` keeps empty pickers identical on server and client.

## Entry points

| Area | Entries |
| --- | --- |
| Fields | `date-field`, `time-field`, `date-time-field`, and their range variants |
| Calendars | `calendar`, `range-calendar` |
| Pickers | `date-picker`, `time-picker`, `month-picker`, `year-picker`, `date-time-picker`, and their range variants |

Hosts: DOM, Terminal, and Vue.

## Learn more

- [Documentation](https://github.com/sectile/sectile/blob/main/docs/packages/temporal.md)
- [Changelog](https://github.com/sectile/sectile/blob/main/packages/temporal/CHANGELOG.md)
