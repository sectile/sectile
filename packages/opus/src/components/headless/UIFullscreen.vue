<script setup lang="ts">
import { useFullscreen, type FullscreenErrorCode, type FullscreenSnapshot, type UseFullscreenReturn } from '@sectile/vue/fullscreen'
import { Primitive, type PrimitiveAs } from '@sectile/vue/primitive'
import { computed, shallowRef, watch } from 'vue'
import type { FullscreenActiveChange } from './host-transition.contracts'

const props = defineProps<{
  as?: PrimitiveAs
  asChild?: boolean
  disabled?: boolean
}>()
const emit = defineEmits<{ activeChange: [change: FullscreenActiveChange] }>()
type FullscreenControls = Pick<UseFullscreenReturn, 'enter' | 'exit'>
defineSlots<{
  default(state: FullscreenControls & { snapshot: FullscreenSnapshot | undefined; error: FullscreenErrorCode | undefined }): unknown
}>()

const element = shallowRef<HTMLElement | null>(null)
function setElement(value: unknown) {
  element.value = value instanceof HTMLElement ? value : null
}
const { snapshot, error, enter, exit } = useFullscreen({ element, active: computed(() => !props.disabled) })
let active = false
watch(snapshot, (state) => {
  if (!state?.connected || state.active === active) return
  const previous = active
  active = state.active
  emit('activeChange', { previous, current: active, reason: 'browser' })
}, { flush: 'sync' })
</script>

<template>
  <Primitive v-bind="as === undefined ? {} : { as }" :as-child="asChild" :element-ref="setElement">
    <slot :snapshot="snapshot" :error="error" :enter="enter" :exit="exit" />
  </Primitive>
</template>
