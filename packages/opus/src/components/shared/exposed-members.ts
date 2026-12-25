import { shallowRef, type ShallowRef } from 'vue'

type Exposed = Record<string, unknown>

/** Hands the named members of a wrapped component on to whoever refers to the wrapper. The wrapped one takes the returned ref. */
export function forwardExposed(expose: (exposed: Exposed) => void, keys: readonly string[]): ShallowRef<Exposed | undefined> {
  const instance = shallowRef<Exposed>()
  const exposed = {}
  for (const key of keys) {
    Object.defineProperty(exposed, key, { enumerable: true, get: () => instance.value?.[key] })
  }
  expose(exposed)
  return instance
}
