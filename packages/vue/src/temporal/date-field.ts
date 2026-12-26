import type { PropType } from 'vue'
import type { DateFieldFormat, DateFieldGranularity } from '@sectile/temporal/date-field'
import {
  connectDateField, createDateFieldController, getDateFieldInputAttributes,
  type DateFieldConfiguration, type DateFieldConnection, type DateFieldController, type DateFieldOptions,
} from '@sectile/dom/temporal/date-field'
import { useDateStyle } from './internal/editing-format.js'
import { createSegmentField } from './internal/segment-field.js'

export type DateValue = NonNullable<DateFieldOptions['value']>
export interface DateFieldProps {
  readonly modelValue?: DateValue | null
  readonly defaultValue?: DateValue | null
  readonly policies?: DateFieldOptions['policies']
  readonly disabled?: boolean
  readonly?: boolean
  readonly required?: boolean
  readonly label?: string
  readonly native?: boolean
  readonly format?: DateFieldFormat
  readonly granularity?: DateFieldGranularity
}

export const DateField = /* @__PURE__ */ createSegmentField<
  DateValue, NonNullable<DateFieldConfiguration['policies']>, DateFieldConfiguration, DateFieldController, DateFieldConnection,
  Pick<DateFieldProps, 'format' | 'granularity'>
>({
  name: 'DateField',
  scope: 'date-field',
  styleProps: {
    format: { type: Object as PropType<DateFieldFormat>, default: undefined },
    granularity: { type: String as PropType<DateFieldGranularity>, default: 'day' },
  },
  useStyle: useDateStyle,
  create: createDateFieldController,
  connect: connectDateField,
  getAttributes: getDateFieldInputAttributes,
})
export type DateFieldValueChangeHandler = (value: DateValue | null) => void
