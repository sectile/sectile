import { connectDatePicker, createDatePickerController } from '@sectile/dom/temporal/date-picker'
import type { DateFieldFormat } from '@sectile/temporal/date-field'
import { definePickerFamilyCapability } from '../temporal.capability.js'
import { useDateStyle } from '../internal/editing-format.js'
import { typedDateInput } from '../internal/picker-inputs.js'

export const datePickerCapability = /* @__PURE__ */ definePickerFamilyCapability({
  kind: 'date' as const, create: createDatePickerController, connect: connectDatePicker, fields: typedDateInput,
  useStyle: (props) => useDateStyle(props as { readonly format?: DateFieldFormat | undefined }),
})
