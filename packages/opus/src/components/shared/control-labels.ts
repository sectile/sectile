import { computed, inject, provide, type InjectionKey, type Ref } from 'vue'

type LabelLanguage = 'ko' | 'en'
export type LocalizedLabel = Readonly<Record<LabelLanguage, string>>

const labelLocaleKey: InjectionKey<Readonly<Ref<string | undefined>>> = Symbol('ControlLabelLocale')

/** Korean labels for a Korean locale; English, the only fallback, for any other or no locale (D8). */
export function resolveLabelLanguage(locale: string | undefined): LabelLanguage {
  return locale?.toLowerCase().split('-')[0] === 'ko' ? 'ko' : 'en'
}

export function provideLabelLocale(locale: Readonly<Ref<string | undefined>>) {
  const inherited = inject(labelLocaleKey, undefined)
  const effective = computed(() => locale.value ?? inherited?.value)
  provide(labelLocaleKey, effective)
  return effective
}

export function useLabelLanguage() {
  const locale = inject(labelLocaleKey, undefined)
  return computed(() => resolveLabelLanguage(locale?.value))
}
