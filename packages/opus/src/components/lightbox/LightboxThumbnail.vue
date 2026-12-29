<script setup lang="ts">
import { computed } from 'vue'
import UIImage from '../image/UIImage.vue'
import { ImageIcon, PlayIcon } from '../shared/icons'
import type { LightboxItem } from './lightbox.contracts'

const { item, width, sizes } = defineProps<{
  item: LightboxItem
  /** The largest width in pixels that a picture without a thumbnail of its own is shown in. */
  width: number
  sizes?: string
}>()
// A thumbnail that the application gives is small already.
const size = computed(() => item.thumbnail === undefined ? { width, sizes } : undefined)
</script>

<template>
  <span class="opus-lightbox-thumbnail" aria-hidden="true">
    <UIImage class="opus-image--fill" :src="item.thumbnail ?? (item.kind === 'image' ? item.src : item.poster)" alt=""
      v-bind="size" loading="lazy" decoding="async">
      <template #fallback><ImageIcon v-if="item.kind === 'image'" /></template>
    </UIImage>
    <span v-if="item.kind === 'video'" class="opus-lightbox-thumbnail__play"><PlayIcon /></span>
  </span>
</template>

<style scoped>
.opus-lightbox-thumbnail {
  display: grid;
  grid-template: minmax(0, 1fr) / minmax(0, 1fr);
  place-items: center;
  inline-size: 100%;
  block-size: 100%;
  overflow: hidden;
  border-radius: inherit;
  background: var(--opus-color-surface-muted);
  color: var(--opus-color-text-muted);
}

.opus-lightbox-thumbnail > * { grid-area: 1 / 1; }

.opus-lightbox-thumbnail__play {
  z-index: 1;
  display: grid;
  place-items: center;
  inline-size: 1.75rem;
  block-size: 1.75rem;
  border-radius: 50%;
  background: var(--opus-color-media-overlay);
  color: var(--opus-color-on-media-overlay);
}

.opus-lightbox-thumbnail__play svg {
  inline-size: 0.875rem;
  block-size: 0.875rem;
  fill: currentColor;
}
</style>
