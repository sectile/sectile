import { computed, shallowRef } from "vue"

export function useControlValue<Value>(
  controlled: () => Value | undefined,
  initialValue: Value,
  emit: (value: Value) => void,
) {
  const local = shallowRef<Value>(initialValue)
  const value = computed(() => {
    const supplied = controlled()
    return supplied === undefined ? local.value : supplied
  })

  function set(next: Value) {
    if (controlled() === undefined) local.value = next
    emit(next)
  }

  function reset() {
    if (controlled() === undefined) local.value = initialValue
  }

  return { value, set, reset }
}
