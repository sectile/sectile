import { connectYearPicker, createYearPickerController } from '@sectile/dom/temporal/year-picker'
import { definePickerFamilyCapability } from '../temporal.capability.js'
import { typedDateInput } from '../internal/picker-inputs.js'

export const yearPickerCapability = /* @__PURE__ */ definePickerFamilyCapability({
  kind: 'date' as const, create: createYearPickerController, connect: connectYearPicker, fields: typedDateInput,
})
