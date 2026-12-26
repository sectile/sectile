import type { PropType } from 'vue'
import type { TimeFieldFormat, TimeFieldPrecision } from '@sectile/temporal/time-field'
import {
  connectTimeField, createTimeFieldController, getTimeFieldInputAttributes,
  type TimeFieldConfiguration, type TimeFieldConnection, type TimeFieldController, type TimeFieldOptions,
} from '@sectile/dom/temporal/time-field'
import { useTimeStyle } from './internal/editing-format.js'
import { createSegmentField } from './internal/segment-field.js'

export type TimeValue = NonNullable<TimeFieldOptions['value']>
export interface TimeFieldProps {
  readonly modelValue?: TimeValue | null
  readonly defaultValue?: TimeValue | null
  readonly policies?: TimeFieldOptions['policies']
  readonly disabled?: boolean
  readonly?: boolean
  readonly required?: boolean
  readonly label?: string
  readonly native?: boolean
  /** Custom editing precision; Provider defaults to lossless milliseconds. Native mode retains ISO behavior. */
  readonly precision?: TimeFieldPrecision
  readonly format?: TimeFieldFormat
}

export const TimeField = /* @__PURE__ */ createSegmentField<
  TimeValue, NonNullable<TimeFieldConfiguration['policies']>, TimeFieldConfiguration, TimeFieldController, TimeFieldConnection,
  Pick<TimeFieldProps, 'precision' | 'format'>
>({
  name: 'TimeField',
  scope: 'time-field',
  styleProps: {
    precision: { type: String as PropType<TimeFieldPrecision>, default: undefined },
    format: { type: Object as PropType<TimeFieldFormat>, default: undefined },
  },
  useStyle: useTimeStyle,
  create: createTimeFieldController,
  connect: connectTimeField,
  getAttributes: getTimeFieldInputAttributes,
})
export type TimeFieldValueChangeHandler = (value: TimeValue | null) => void
