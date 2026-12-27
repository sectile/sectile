<script setup lang="ts">
import { useImage } from '@sectile/vue/image'
import { computed, useTemplateRef, type Component } from 'vue'
import UIItemIcon from '../shared/UIItemIcon.vue'
import { controlRecipe, type ControlSize } from '../shared/control.style'

const { name, src, alt, icon, size = 'md', shape = 'circle' } = defineProps<{
  /** Whom or what the picture stands for. Its first letters fill the place of a missing picture. */
  name: string
  src?: string
  /** What a screen reader says, which is the name. Give an empty text where the name stands beside the picture. */
  alt?: string
  /** Stands in for the letters, for something that is not a person. */
  icon?: Component
  /** The height of the control of the same size. */
  size?: ControlSize
  shape?: 'circle' | 'square'
}>()

const image = useTemplateRef<HTMLImageElement>('image')
const { snapshot, error } = useImage({ element: image, source: () => ({ src }) })
const failed = computed(() => snapshot.value?.status === 'error' || error.value !== undefined)
const label = computed(() => alt ?? name)
const initials = computed(() => {
  const letters = name.trim().split(/\s+/u).flatMap(word => word.match(/[\p{L}\p{N}]/u)?.[0] ?? [])
  return (letters.length > 1 ? `${letters[0]}${letters.at(-1)}` : letters[0] ?? '').toUpperCase()
})
</script>

<template>
  <span class="opus-avatar" v-bind="controlRecipe({ size }).root" :data-shape="shape" :data-status="snapshot?.status"
    :role="label ? 'img' : undefined" :aria-label="label || undefined" :aria-hidden="label ? undefined : true">
    <UIItemIcon v-if="icon" class="opus-avatar__fallback" :icon="icon" />
    <span v-else class="opus-avatar__fallback" aria-hidden="true">{{ initials }}</span>
    <img v-if="src" ref="image" class="opus-avatar__image" :src="src" alt="" :hidden="failed" />
  </span>
</template>

<style scoped>
.opus-avatar {
  display: inline-grid;
  flex: none;
  box-sizing: border-box;
  place-items: center;
  inline-size: var(--opus-control-size-height);
  block-size: var(--opus-control-size-height);
  padding: 0;
  overflow: hidden;
  border-radius: 50%;
  background: var(--opus-avatar-fill, var(--opus-color-fill));
  color: var(--opus-avatar-ink, var(--opus-color-text-muted));
  font-size: calc(0.4 * var(--opus-control-size-height));
  font-weight: var(--opus-font-weight-medium);
  line-height: 1;
  vertical-align: middle;
  user-select: none;
}

.opus-avatar[data-shape="square"] { border-radius: var(--opus-control-size-radius); }

.opus-avatar > * { grid-area: 1 / 1; }

.opus-avatar__fallback { --opus-icon-size: 50%; }

/* The letters hold the place until the picture is there, and a picture that is partly clear covers them. */
.opus-avatar[data-status="ready"] > .opus-avatar__fallback { visibility: hidden; }

.opus-avatar__image {
  inline-size: 100%;
  block-size: 100%;
  object-fit: cover;
}
</style>
