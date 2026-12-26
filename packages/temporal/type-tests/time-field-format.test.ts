import { createTimeFieldFormat, formatTimeFieldValue, parseTimeFieldValue, type TimeFieldFormat } from '@sectile/temporal/time-field'
import { createTimeFieldController, createTimeFieldState, applyTimeFieldEvent, type TimeFieldEvent } from '@sectile/temporal/time-field'
import { createTimeRangeFieldState } from '@sectile/temporal/time-range-field'
const format: TimeFieldFormat = createTimeFieldFormat({ precision: 'second', hourCycle: 'h12', dayPeriods: ['AM', 'PM'] })
formatTimeFieldValue({ hour: 12, minute: 30, second: 0, millisecond: 0 }, format)
parseTimeFieldValue('12:30:00 PM', format)
const state = createTimeFieldState({ value: { hour: 12, minute: 30, second: 0, millisecond: 0 }, format })
applyTimeFieldEvent(state, 'increment-segment')
createTimeRangeFieldState({ startFormat: format, endFormat: format })
const created = createTimeFieldController(
  { value: state.value, format, policies: { step: { minute: 15 } } },
  { toEvent: (event: TimeFieldEvent) => event, unsupported: () => ({ class: 'transition-rejection', code: 'unsupported-dom-key', message: 'Unknown input.' }) },
)
// @ts-expect-error Date parts have no step in a time field.
if (created.ok) created.value.configure({ policies: { step: { day: 1 } } })
// @ts-expect-error Range endpoints require issued time formats, not locale strings.
createTimeRangeFieldState({ startFormat: 'en-US' })
// @ts-expect-error Precision is a closed typed choice.
createTimeFieldFormat({ precision: 'hour' })
// @ts-expect-error Date segments do not belong to time formats.
createTimeFieldFormat({ precision: 'minute', order: ['year', 'minute'] })
// @ts-expect-error A raw options record is not an admitted format.
const forged: TimeFieldFormat = { precision: 'minute', hourCycle: 'h23', order: ['hour', 'minute'], literals: ['', ':', ''], digits: ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'] }
void forged
