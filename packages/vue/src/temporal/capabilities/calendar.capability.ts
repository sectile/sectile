import { createCalendarController } from '@sectile/dom/temporal/calendar'
import { definePickerFamilyCapability } from '../temporal.capability.js'
import { shownDateInput } from '../internal/picker-inputs.js'

export const calendarCapability = /* @__PURE__ */ definePickerFamilyCapability({
  kind: 'calendar' as const, create: createCalendarController, fields: shownDateInput,
})
