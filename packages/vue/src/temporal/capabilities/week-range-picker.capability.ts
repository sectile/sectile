import { connectWeekRangePicker, createWeekRangePickerController } from '@sectile/dom/temporal/week-range-picker'
import { definePickerFamilyCapability } from '../temporal.capability.js'
import { connectRangeInputs, typedRangeInputs } from '../internal/picker-inputs.js'

export const weekRangePickerCapability = /* @__PURE__ */ definePickerFamilyCapability({
  kind: 'date-range' as const, create: createWeekRangePickerController, connect: connectWeekRangePicker,
  fields: typedRangeInputs, connectRange: connectRangeInputs,
})
