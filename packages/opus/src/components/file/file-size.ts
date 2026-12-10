import { useTemporalFormatter } from '@sectile/vue/temporal/temporal-provider'
import { computed } from 'vue'
import { defaultTemporalFormatting } from '../temporal/temporal-display'

const sizeUnits = ['B', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB']

/** Formats byte counts in binary units with the app locale's number format. */
export function useFileSizeFormat() {
  const temporal = useTemporalFormatter()
  const locale = computed(() => temporal.value?.locale ?? defaultTemporalFormatting.locale)
  const numbers = computed(() => new Intl.NumberFormat(locale.value, { maximumFractionDigits: 1 }))
  return {
    locale,
    format(bytes: number | undefined) {
      if (bytes === undefined || !Number.isFinite(bytes) || bytes < 0) return
      let value = bytes
      let unit = 0
      while (value >= 1024 && unit < sizeUnits.length - 1) {
        value /= 1024
        unit++
      }
      return `${numbers.value.format(value)} ${sizeUnits[unit]}`
    },
  }
}
