import { computed, defineComponent, h, inject, provide, type PropType } from 'vue'
import { TemporalProvider, useTemporalFormatter, type TemporalFormatterOptions } from '@sectile/vue/temporal/temporal-provider'
import type { DateValue } from '@sectile/temporal/date-field'
import { TemporalInputFormatProvider, temporalInputFormatsKey, type TemporalInputFormats } from './temporal-input-format'
import { defaultTemporalFormatting, temporalDisplayFormatsKey, type TemporalDisplayFormats } from './temporal-display'

export interface TemporalProviderProps {
  formatting?: Partial<TemporalFormatterOptions>
  formats?: TemporalDisplayFormats
  inputFormats?: TemporalInputFormats
  referenceDate?: DateValue
  referenceInstant?: number
}

export const UITemporalProvider = /* @__PURE__ */ defineComponent({
  name: 'UITemporalProvider',
  inheritAttrs: false,
  props: {
    formatting: Object as PropType<TemporalProviderProps['formatting']>,
    formats: Object as PropType<TemporalProviderProps['formats']>,
    inputFormats: Object as PropType<TemporalProviderProps['inputFormats']>,
    referenceDate: Object as PropType<TemporalProviderProps['referenceDate']>,
    referenceInstant: Number,
  },
  setup(props, { slots }) {
    const inherited = useTemporalFormatter()
    const inheritedFormats = inject(temporalDisplayFormatsKey, undefined)
    const inheritedInputFormats = inject(temporalInputFormatsKey, undefined)
    const inputFormats = computed(() => {
      const parent = inheritedInputFormats?.value
      const local = props.inputFormats
      if (!local) return parent
      return {
        date: local.date ? { ...parent?.date, ...local.date } : parent?.date,
        time: local.time ? { ...parent?.time, ...local.time } : parent?.time,
        dateTime: local.dateTime ? { ...parent?.dateTime, ...local.dateTime } : parent?.dateTime,
      }
    })
    provide(temporalInputFormatsKey, inputFormats)
    provide(temporalDisplayFormatsKey, computed(() => props.formats
      ? { ...inheritedFormats?.value, ...props.formats }
      : inheritedFormats?.value))

    return () => h(TemporalProvider, {
      ...(props.referenceDate === undefined ? {} : { referenceDate: props.referenceDate }),
      ...(props.referenceInstant === undefined ? {} : { referenceInstant: props.referenceInstant }),
      ...(props.formatting || !inherited.value || inputFormats.value ? {
        formatting: {
          locale: props.formatting?.locale ?? inherited.value?.locale ?? defaultTemporalFormatting.locale,
          timeZone: props.formatting?.timeZone ?? inherited.value?.timeZone ?? defaultTemporalFormatting.timeZone,
        },
      } : {}),
    }, {
      default: () => h(TemporalInputFormatProvider, null, slots),
    })
  },
})
