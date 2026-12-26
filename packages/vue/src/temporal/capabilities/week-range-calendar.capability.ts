import { createWeekRangeCalendarController } from '@sectile/dom/temporal/week-range-picker'
import { definePickerFamilyCapability } from '../temporal.capability.js'
import { shownRangeInputs } from '../internal/picker-inputs.js'

export const weekRangeCalendarCapability = /* @__PURE__ */ definePickerFamilyCapability({
  kind: 'date-range' as const, create: createWeekRangeCalendarController, fields: shownRangeInputs,
})
