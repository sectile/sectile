import { connectMonthPicker, createMonthPickerController } from '@sectile/dom/temporal/month-picker'
import { definePickerFamilyCapability } from '../temporal.capability.js'
import { typedDateInput } from '../internal/picker-inputs.js'

export const monthPickerCapability = /* @__PURE__ */ definePickerFamilyCapability({
  kind: 'date' as const, create: createMonthPickerController, connect: connectMonthPicker, fields: typedDateInput,
})
