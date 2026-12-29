import type { InjectionKey, Ref } from 'vue'

export const internalExampleHeadingKey: InjectionKey<string> = Symbol('InternalExampleHeading')

export const internalPrimaryExampleKey: InjectionKey<{
  id: Readonly<Ref<string | undefined>>
  register: (id: string) => () => void
}> = Symbol('InternalPrimaryExample')
