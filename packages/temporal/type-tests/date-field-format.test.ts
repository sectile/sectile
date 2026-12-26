import { createDateFieldController, createDateFieldFormat, createDateFieldState, applyDateFieldEvent, formatDateFieldValue, type DateFieldEvent, type DateFieldFormat } from '@sectile/temporal/date-field'
const format: DateFieldFormat = createDateFieldFormat({ order: ['day', 'month', 'year'], literals: ['', '/', '/', ''] })
const state = createDateFieldState({ value: { year: 2026, month: 10, day: 14 }, format })
applyDateFieldEvent(state, 'increment-segment')
formatDateFieldValue(state.value!, format)
const created = createDateFieldController(
  { defaultValue: state.value, format, onValueChange: next => { next?.year satisfies number | undefined } },
  { toEvent: (event: DateFieldEvent) => event, unsupported: () => ({ class: 'transition-rejection', code: 'unsupported-dom-key', message: 'Unknown input.' }) },
)
if (created.ok) {
  created.value.configure({ granularity: 'month', policies: { required: true } })
  created.value.readDraft()?.ok satisfies boolean | undefined
  // @ts-expect-error A date field takes a date, not its text.
  created.value.syncControlledValues({ value: '2026-10-14' })
}
// @ts-expect-error Only date segments belong to a date format.
createDateFieldFormat({ order: ['year', 'hour', 'day'] })
// @ts-expect-error A date layout has exactly three date segments.
createDateFieldFormat({ order: ['year', 'month'] })
// @ts-expect-error Raw authoring data is not an admitted format.
const forged: DateFieldFormat = { order: ['year', 'month', 'day'], literals: ['', '-', '-', ''], digits: ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'] }
void forged
