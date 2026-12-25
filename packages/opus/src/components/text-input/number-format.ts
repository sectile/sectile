import { createNumberFieldFormat, type NumberFieldFormat, type NumberFieldFormatOptions } from '@sectile/core/number-field-format'
import { computed, type ComputedRef } from 'vue'
import { useLocale } from '../shared/opus.messages'

/** How a field shows its number, in the options of `Intl.NumberFormat`. It takes the locale of the app without its own. */
export interface NumberFormat extends Omit<NumberFieldFormatOptions, 'locale'> {
  readonly locale?: string | undefined
}

export function useNumberFormat(options: () => NumberFormat | undefined): ComputedRef<NumberFieldFormat | undefined> {
  const appLocale = useLocale()
  let key: string | undefined, format: NumberFieldFormat | undefined
  return computed(() => {
    const { locale = appLocale.value, ...rest } = options() ?? {}, next = options() === undefined ? undefined : JSON.stringify([locale, rest])
    // An object written in a template is a new one after each render of its owner.
    if (next !== key) {
      key = next
      format = next === undefined ? undefined : createNumberFieldFormat({ ...rest, locale })
    }
    return format
  })
}
