<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ImageIcon, PlayIcon } from '../shared/icons'
import type { LightboxItem } from './lightbox.contracts'

const { item } = defineProps<{ item: LightboxItem }>()
const source = computed(() => item.thumbnail ?? (item.kind === 'image' ? item.src : item.poster))
const failed = ref(false)
watch(source, () => { failed.value = false })
</script>

<template>
  <span class="opus-lightbox-thumbnail" aria-hidden="true">
    <img v-if="source && !failed" :src="source" alt="" loading="lazy" decoding="async" @error="failed = true" />
    <ImageIcon v-else-if="item.kind === 'image'" />
    <span v-if="item.kind === 'video'" class="opus-lightbox-thumbnail__play"><PlayIcon /></span>
  </span>
</template>

<style scoped>
.opus-lightbox-thumbnail {
  position: relative;
  display: grid;
  place-items: center;
  inline-size: 100%;
  block-size: 100%;
  overflow: hidden;
  border-radius: inherit;
  background: var(--opus-color-surface-muted);
  color: var(--opus-color-text-muted);
}

.opus-lightbox-thumbnail img {
  position: absolute;
  inset: 0;
  inline-size: 100%;
  block-size: 100%;
  object-fit: cover;
}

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
