import { connectWeekPicker, createWeekPickerController } from '@sectile/dom/temporal/week-picker'
import { definePickerFamilyCapability } from '../temporal.capability.js'
import { typedDateInput } from '../internal/picker-inputs.js'

export const weekPickerCapability = /* @__PURE__ */ definePickerFamilyCapability({
  kind: 'date' as const, create: createWeekPickerController, connect: connectWeekPicker, fields: typedDateInput,
})
