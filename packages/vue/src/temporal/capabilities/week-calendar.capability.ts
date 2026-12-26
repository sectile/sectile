import { createWeekCalendarController } from '@sectile/dom/temporal/week-picker'
import { definePickerFamilyCapability } from '../temporal.capability.js'
import { shownDateInput } from '../internal/picker-inputs.js'

export const weekCalendarCapability = /* @__PURE__ */ definePickerFamilyCapability({
  kind: 'date' as const, create: createWeekCalendarController, fields: shownDateInput,
})
