<script setup lang="ts">
import { useFullscreen, type FullscreenErrorCode, type FullscreenSnapshot, type UseFullscreenReturn } from '@sectile/vue/fullscreen'
import { Primitive, type PrimitiveAs } from '@sectile/vue/primitive'
import { computed, shallowRef, watch } from 'vue'
import { createTransitionReporter, type TransitionHandler } from '../../component-transitions'
import type { FullscreenActiveTransitionContext } from './host-transition.contracts'

type Transitions = { active: FullscreenActiveTransitionContext }
const props = defineProps<{
  as?: PrimitiveAs
  asChild?: boolean
  disabled?: boolean
  transition?: TransitionHandler<Transitions>
}>()
const report = createTransitionReporter<Transitions>(() => props.transition)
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
  report({ name: 'active', previous, current: active, reason: 'browser' })
}, { flush: 'sync' })
</script>

<template>
  <Primitive v-bind="as === undefined ? {} : { as }" :as-child="asChild" :element-ref="setElement">
    <slot :snapshot="snapshot" :error="error" :enter="enter" :exit="exit" />
  </Primitive>
</template>
