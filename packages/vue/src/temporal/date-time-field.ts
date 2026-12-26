import type { PropType } from 'vue'
import type { TimeFieldPrecision } from '@sectile/temporal/time-field'
import type { DateTimeFieldFormat } from '@sectile/temporal/date-time-field'
import {
  connectDateTimeField, createDateTimeFieldController, getDateTimeFieldInputAttributes,
  type DateTimeFieldConfiguration, type DateTimeFieldConnection, type DateTimeFieldController, type DateTimeFieldOptions,
} from '@sectile/dom/temporal/date-time-field'
import { useDateTimeStyle } from './internal/editing-format.js'
import { createSegmentField } from './internal/segment-field.js'

export type DateTimeValue = NonNullable<DateTimeFieldOptions['value']>
export interface DateTimeFieldProps {
  readonly modelValue?: DateTimeValue | null
  readonly defaultValue?: DateTimeValue | null
  readonly policies?: DateTimeFieldOptions['policies']
  readonly disabled?: boolean
  readonly?: boolean
  readonly required?: boolean
  readonly label?: string
  readonly native?: boolean
  /** Custom editing precision; Provider defaults to lossless milliseconds. Native mode retains ISO behavior. */
  readonly precision?: TimeFieldPrecision
  readonly format?: DateTimeFieldFormat
}

export const DateTimeField = /* @__PURE__ */ createSegmentField<
  DateTimeValue, NonNullable<DateTimeFieldConfiguration['policies']>, DateTimeFieldConfiguration, DateTimeFieldController, DateTimeFieldConnection,
  Pick<DateTimeFieldProps, 'precision' | 'format'>
>({
  name: 'DateTimeField',
  scope: 'date-time-field',
  styleProps: {
    precision: { type: String as PropType<TimeFieldPrecision>, default: undefined },
    format: { type: Object as PropType<DateTimeFieldFormat>, default: undefined },
  },
  useStyle: useDateTimeStyle,
  create: createDateTimeFieldController,
  connect: connectDateTimeField,
  getAttributes: getDateTimeFieldInputAttributes,
})
export type DateTimeFieldValueChangeHandler = (value: DateTimeValue | null) => void
