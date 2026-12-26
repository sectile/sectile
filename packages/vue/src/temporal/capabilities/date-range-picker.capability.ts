import { connectDateRangePicker, createDateRangePickerController } from '@sectile/dom/temporal/date-range-picker'
import type { DateFieldFormat } from '@sectile/temporal/date-field'
import { definePickerFamilyCapability } from '../temporal.capability.js'
import { useDateStyle } from '../internal/editing-format.js'
import { connectRangeInputs, typedRangeInputs } from '../internal/picker-inputs.js'

export const dateRangePickerCapability = /* @__PURE__ */ definePickerFamilyCapability({
  kind: 'date-range' as const, create: createDateRangePickerController, connect: connectDateRangePicker,
  fields: typedRangeInputs, connectRange: connectRangeInputs,
  useStyle: (props) => useDateStyle(props as { readonly format?: DateFieldFormat | undefined }),
})
