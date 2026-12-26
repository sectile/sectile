import { createRangeCalendarController } from '@sectile/dom/temporal/range-calendar'
import { definePickerFamilyCapability } from '../temporal.capability.js'
import { shownRangeInputs } from '../internal/picker-inputs.js'

export const rangeCalendarCapability = /* @__PURE__ */ definePickerFamilyCapability({
  kind: 'date-range' as const, create: createRangeCalendarController, fields: shownRangeInputs,
})
