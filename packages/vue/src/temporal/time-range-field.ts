import type { PropType } from 'vue'
import {
  connectTimeRangeField, createTimeRangeFieldController, getTimeRangeFieldInputAttributes,
  type TimeRange, type TimeRangeFieldConfiguration, type TimeRangeFieldConnection, type TimeRangeFieldController, type TimeRangeFieldPolicies,
} from '@sectile/dom/temporal/time-range-field'
import type { TimeFieldFormat, TimeFieldPrecision } from '@sectile/temporal/time-field'
import type { PrimitiveAs } from '../primitive.js'
import { useTimeStyle } from './internal/editing-format.js'
import { createRangeFieldInput, createRangeFieldRoot, type RangeFieldName, type RangeFieldSlotProps } from './internal/range-field.js'

export type { TimeRange }

export interface TimeRangeFieldRootProps {
  readonly name?: string | undefined
  readonly form?: string | undefined
  readonly modelValue?: TimeRange | null
  readonly defaultValue?: TimeRange | null
  readonly policies?: TimeRangeFieldPolicies
  readonly precision?: TimeFieldPrecision
  readonly format?: TimeFieldFormat
  readonly disabled?: boolean
  readonly?: boolean
  readonly required?: boolean
  readonly startLabel?: string
  readonly endLabel?: string
  readonly as?: PrimitiveAs
  readonly asChild?: boolean
}

export interface TimeRangeFieldRootSlotProps extends RangeFieldSlotProps<TimeRange> {}
export type TimeRangeFieldValueChangeHandler = (value: TimeRange | null) => void

const FIELD: RangeFieldName = { name: 'TimeRangeField', scope: 'time-range-field', key: /* @__PURE__ */ Symbol('SectileTimeRangeField') }

export const TimeRangeFieldRoot = /* @__PURE__ */ createRangeFieldRoot<
  TimeRange, TimeRangeFieldPolicies, TimeRangeFieldConfiguration, TimeRangeFieldController, TimeRangeFieldConnection,
  Pick<TimeRangeFieldRootProps, 'precision' | 'format'>
>({
  ...FIELD,
  styleProps: {
    precision: { type: String as PropType<TimeFieldPrecision>, default: undefined },
    format: { type: Object as PropType<TimeFieldFormat>, default: undefined },
  },
  useStyle: useTimeStyle,
  create: createTimeRangeFieldController,
  connect: connectTimeRangeField,
  getAttributes: getTimeRangeFieldInputAttributes,
})
export const TimeRangeFieldStartInput = /* @__PURE__ */ createRangeFieldInput(FIELD, 'start')
export const TimeRangeFieldEndInput = /* @__PURE__ */ createRangeFieldInput(FIELD, 'end')
