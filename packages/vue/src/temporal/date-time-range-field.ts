import type { PropType } from 'vue'
import {
  connectDateTimeRangeField, createDateTimeRangeFieldController, getDateTimeRangeFieldInputAttributes,
  type DateTimeRange, type DateTimeRangeFieldConfiguration, type DateTimeRangeFieldConnection, type DateTimeRangeFieldController,
  type DateTimeRangeFieldPolicies,
} from '@sectile/dom/temporal/date-time-range-field'
import type { DateTimeFieldFormat } from '@sectile/temporal/date-time-field'
import type { TimeFieldPrecision } from '@sectile/temporal/time-field'
import type { PrimitiveAs } from '../primitive.js'
import { useDateTimeStyle } from './internal/editing-format.js'
import { createRangeFieldInput, createRangeFieldRoot, type RangeFieldName, type RangeFieldSlotProps } from './internal/range-field.js'

export type { DateTimeRange }

export interface DateTimeRangeFieldRootProps {
  readonly name?: string | undefined
  readonly form?: string | undefined
  readonly modelValue?: DateTimeRange | null
  readonly defaultValue?: DateTimeRange | null
  readonly policies?: DateTimeRangeFieldPolicies
  readonly precision?: TimeFieldPrecision
  readonly format?: DateTimeFieldFormat
  readonly disabled?: boolean
  readonly?: boolean
  readonly required?: boolean
  readonly startLabel?: string
  readonly endLabel?: string
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}

export interface DateTimeRangeFieldRootSlotProps extends RangeFieldSlotProps<DateTimeRange> {}
export type DateTimeRangeFieldValueChangeHandler = (value: DateTimeRange | null) => void

const FIELD: RangeFieldName = {
  name: 'DateTimeRangeField', scope: 'date-time-range-field', key: /* @__PURE__ */ Symbol('SectileDateTimeRangeField'),
}

export const DateTimeRangeFieldRoot = /* @__PURE__ */ createRangeFieldRoot<
  DateTimeRange, DateTimeRangeFieldPolicies, DateTimeRangeFieldConfiguration, DateTimeRangeFieldController, DateTimeRangeFieldConnection,
  Pick<DateTimeRangeFieldRootProps, 'precision' | 'format'>
>({
  ...FIELD,
  styleProps: {
    precision: { type: String as PropType<TimeFieldPrecision>, default: undefined },
    format: { type: Object as PropType<DateTimeFieldFormat>, default: undefined },
  },
  useStyle: useDateTimeStyle,
  create: createDateTimeRangeFieldController,
  connect: connectDateTimeRangeField,
  getAttributes: getDateTimeRangeFieldInputAttributes,
})
export const DateTimeRangeFieldStartInput = /* @__PURE__ */ createRangeFieldInput(FIELD, 'start')
export const DateTimeRangeFieldEndInput = /* @__PURE__ */ createRangeFieldInput(FIELD, 'end')
