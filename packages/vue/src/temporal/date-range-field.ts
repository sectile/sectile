import type { PropType } from 'vue'
import {
  connectDateRangeField, createDateRangeFieldController, getDateRangeFieldInputAttributes,
  type DateRangeFieldConfiguration, type DateRangeFieldConnection, type DateRangeFieldController, type DateRangeFieldPolicies,
} from '@sectile/dom/temporal/date-range-field'
import type { DateFieldFormat, DateFieldGranularity, DateRange } from '@sectile/dom/temporal/date-field'
import type { PrimitiveAs } from '../primitive.js'
import { useDateStyle } from './internal/editing-format.js'
import { createRangeFieldInput, createRangeFieldRoot, type RangeFieldName, type RangeFieldSlotProps } from './internal/range-field.js'

export type { DateRange }

export interface DateRangeFieldRootProps {
  readonly name?: string | undefined
  readonly form?: string | undefined
  readonly modelValue?: DateRange | null
  readonly defaultValue?: DateRange | null
  readonly policies?: DateRangeFieldPolicies
  readonly format?: DateFieldFormat
  readonly granularity?: DateFieldGranularity
  readonly disabled?: boolean
  readonly?: boolean
  readonly required?: boolean
  readonly startLabel?: string
  readonly endLabel?: string
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}

export interface DateRangeFieldRootSlotProps extends RangeFieldSlotProps<DateRange> {}
export type DateRangeFieldValueChangeHandler = (value: DateRange | null) => void

const FIELD: RangeFieldName = { name: 'DateRangeField', scope: 'date-range-field', key: /* @__PURE__ */ Symbol('SectileDateRangeField') }

export const DateRangeFieldRoot = /* @__PURE__ */ createRangeFieldRoot<
  DateRange, DateRangeFieldPolicies, DateRangeFieldConfiguration, DateRangeFieldController, DateRangeFieldConnection,
  Pick<DateRangeFieldRootProps, 'format' | 'granularity'>
>({
  ...FIELD,
  styleProps: {
    format: { type: Object as PropType<DateFieldFormat>, default: undefined },
    granularity: { type: String as PropType<DateFieldGranularity>, default: 'day' },
  },
  useStyle: useDateStyle,
  create: createDateRangeFieldController,
  connect: connectDateRangeField,
  getAttributes: getDateRangeFieldInputAttributes,
})
export const DateRangeFieldStartInput = /* @__PURE__ */ createRangeFieldInput(FIELD, 'start')
export const DateRangeFieldEndInput = /* @__PURE__ */ createRangeFieldInput(FIELD, 'end')
