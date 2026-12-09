import { computed, inject, provide, type InjectionKey, type Ref } from "vue";

type LabelLanguage = "ko" | "en";
export type LocalizedLabel = Readonly<Record<LabelLanguage, string>>;

const labelLocaleKey: InjectionKey<Readonly<Ref<string | undefined>>> = Symbol("ControlLabelLocale");

export function resolveLabelLanguage(locale: string | undefined, fallback: LabelLanguage): LabelLanguage {
  if (!locale) return fallback;
  return locale.toLowerCase().split("-")[0] === "ko" ? "ko" : "en";
}

export function provideLabelLocale(locale: Readonly<Ref<string | undefined>>) {
  const inherited = inject(labelLocaleKey, undefined);
  const effective = computed(() => locale.value ?? inherited?.value);
  provide(labelLocaleKey, effective);
  return effective;
}

export function useLabelLanguage(fallback: LabelLanguage) {
  const locale = inject(labelLocaleKey, undefined);
  return computed(() => resolveLabelLanguage(locale?.value, fallback));
}
