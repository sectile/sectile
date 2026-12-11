<script setup lang="ts">
import { useImage, type ImageSource, type ImageSnapshot, type ImageStatus } from '@sectile/vue/image'
import { computed, useTemplateRef, watch } from 'vue'
import type { ImageStatusChange } from './image.contracts'

defineOptions({ inheritAttrs: false })
const { alt, referrer, ...sourceProps } = defineProps<Omit<ImageSource, 'referrerPolicy'> & {
  alt: string
  referrer?: string
}>()
const emit = defineEmits<{ statusChange: [change: ImageStatusChange] }>()
const source = computed<ImageSource>(() => ({ ...sourceProps, referrerPolicy: referrer }))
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
  emit('statusChange', {
    previous, current, reason: reasons[current],
    detail: { ...(src === undefined ? {} : { src }), ...(failure && { error: failure }) },
  })
}, { flush: 'sync' })

function imageAttrs(attrs: Record<string, unknown>) {
  const { class: _class, style: _style, referrerPolicy: _referrer, 'referrer-policy': _referrerKebab, ...rest } = attrs
  return rest
}
</script>

<template>
  <span class="opus-image" :class="$attrs.class" :style="$attrs.style" :data-status="snapshot?.status">
    <img
      ref="image"
      class="opus-image__source"
      v-bind="{ ...imageAttrs($attrs), ...source }"
      :alt="alt"
      :hidden="snapshot?.status === 'error' || Boolean(error)"
    />
    <span v-if="snapshot?.status === 'error' || error" class="opus-image__fallback">
      <slot name="fallback" :snapshot="snapshot">{{ alt }}</slot>
    </span>
  </span>
</template>

<style scoped>
.opus-image {
  display: inline-grid;
  overflow: hidden;
  max-inline-size: 100%;
  border-radius: var(--opus-control-radius);
  background: var(--opus-color-surface-muted);
}

.opus-image__source {
  inline-size: 100%;
  block-size: 100%;
  object-fit: cover;
}

.opus-image__fallback {
  display: grid;
  place-content: center;
  padding: var(--opus-space-md);
  color: var(--opus-color-text-muted);
}
</style>
