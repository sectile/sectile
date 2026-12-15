import { createWeekPicker } from '@sectile/dom/temporal/week-picker'
import { formatDateValue, type DateValue } from '@sectile/dom/temporal/date-field'
import { definePickerFamilyCapability } from '../temporal.capability.js'

export const weekPickerCapability = definePickerFamilyCapability({
  kind: 'date' as const,
  connect: (options) => createWeekPicker(options as never),
  formatInput: (_granularity, _part, value) => formatDateValue(value as DateValue),
})
