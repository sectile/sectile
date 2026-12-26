import { connectMonthRangePicker, createMonthRangePickerController } from '@sectile/dom/temporal/month-range-picker'
import { definePickerFamilyCapability } from '../temporal.capability.js'
import { connectRangeInputs, typedRangeInputs } from '../internal/picker-inputs.js'

export const monthRangePickerCapability = /* @__PURE__ */ definePickerFamilyCapability({
  kind: 'date-range' as const, create: createMonthRangePickerController, connect: connectMonthRangePicker,
  fields: typedRangeInputs, connectRange: connectRangeInputs,
})
