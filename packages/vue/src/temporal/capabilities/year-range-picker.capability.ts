import { connectYearRangePicker, createYearRangePickerController } from '@sectile/dom/temporal/year-range-picker'
import { definePickerFamilyCapability } from '../temporal.capability.js'
import { connectRangeInputs, typedRangeInputs } from '../internal/picker-inputs.js'

export const yearRangePickerCapability = /* @__PURE__ */ definePickerFamilyCapability({
  kind: 'date-range' as const, create: createYearRangePickerController, connect: connectYearRangePicker,
  fields: typedRangeInputs, connectRange: connectRangeInputs,
})
