import { createWeekRangePicker } from '@sectile/dom/temporal/week-range-picker'
import { formatDateValue, type DateRange } from '@sectile/dom/temporal/date-field'
import { definePickerFamilyCapability } from '../temporal.capability.js'

export const weekRangePickerCapability = definePickerFamilyCapability({
  kind: 'date-range' as const,
  connect: (options) => createWeekRangePicker(options as never),
  formatInput: (_granularity, part, value) => {
    const range = value as DateRange
    return formatDateValue(part.startsWith('start') ? range.start : range.end)
  },
})
