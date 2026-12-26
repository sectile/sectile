import { createDateFieldFormat } from '@sectile/temporal/date-field'
import { createDateRangeFieldController, createDateRangeFieldState, type DateRangeFieldEvent } from '@sectile/temporal/date-range-field'
const format = createDateFieldFormat({ order: ['day', 'month', 'year'], literals: ['', '/', '/', ''] })
createDateRangeFieldState({ startFormat: format, endFormat: format })
const created = createDateRangeFieldController(
  { defaultStartValue: { year: 2026, month: 10, day: 14 }, format, onValueChange: next => { next?.end.day satisfies number | undefined } },
  {
    toEvent: (event: DateRangeFieldEvent) => event, toEffect: command => command.endpoint,
    unsupported: () => ({ class: 'transition-rejection', code: 'unsupported-dom-key', message: 'Unknown input.' }),
  },
)
if (created.ok) created.value.fields.start.readDraft()?.ok satisfies boolean | undefined
// @ts-expect-error Endpoints consume admitted formats, not locale authoring strings.
createDateRangeFieldState({ startFormat: 'en-GB' })
