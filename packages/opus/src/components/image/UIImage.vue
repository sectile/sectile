<script setup lang="ts">
import { useImage, type ImageSource, type ImageSnapshot, type ImageStatus } from '@sectile/vue/image'
import { computed, useTemplateRef, watch } from 'vue'
import { createTransitionReporter, type TransitionHandler } from '../../component-transitions'
import type { ImageLoadStatusTransitionContext } from './image.contracts'

defineOptions({ inheritAttrs: false })
type Transitions = { status: ImageLoadStatusTransitionContext }
const { alt, referrer, transition, ...sourceProps } = defineProps<Omit<ImageSource, 'referrerPolicy'> & {
  alt: string
  referrer?: string
  transition?: TransitionHandler<Transitions>
}>()
const source = computed<ImageSource>(() => ({ ...sourceProps, referrerPolicy: referrer }))
const report = createTransitionReporter<Transitions>(() => transition)
defineSlots<{ fallback?(state: { snapshot: ImageSnapshot | undefined }): unknown }>()

const image = useTemplateRef<HTMLImageElement>('image')
const { snapshot, error } = useImage({ element: image, source: () => source.value })
const reasons = { empty: 'source-cleared', loading: 'loading', ready: 'loaded', error: 'failed' } as const
let status: ImageStatus = 'empty'
watch([snapshot, error], ([state, failure]) => {
  const current = failure ? 'error' : state?.connected ? state.status : undefined
  if (!current || current === status) return
  const previous = status
  status = current
  const src = state?.currentSrc || source.value.src
  report({
    name: 'status', previous, current, reason: reasons[current],
    detail: { ...(src === undefined ? {} : { src }), ...(failure && { error: failure }) },
  })
}, { flush: 'sync' })

function imageAttrs(attrs: Record<string, unknown>) {
  const { class: _class, style: _style, referrerPolicy: _referrer, 'referrer-policy': _referrerKebab, ...rest } = attrs
  return rest
}
</script>

<template>
  <span class="ui-image" :class="$attrs.class" :style="$attrs.style" :data-status="snapshot?.status">
    <img
      ref="image"
      class="ui-image__source"
      v-bind="{ ...imageAttrs($attrs), ...source }"
      :alt="alt"
      :hidden="snapshot?.status === 'error' || Boolean(error)"
    />
    <span v-if="snapshot?.status === 'error' || error" class="ui-image__fallback">
      <slot name="fallback" :snapshot="snapshot">{{ alt }}</slot>
    </span>
  </span>
</template>

<style scoped>
.ui-image {
  display: inline-grid;
  overflow: hidden;
  max-inline-size: 100%;
  border-radius: var(--ui-control-radius);
  background: var(--ui-color-surface-muted);
}

.ui-image__source {
  inline-size: 100%;
  block-size: 100%;
  object-fit: cover;
}

.ui-image__fallback {
  display: grid;
  place-content: center;
  padding: var(--ui-space-md);
  color: var(--ui-color-text-muted);
}
</style>
