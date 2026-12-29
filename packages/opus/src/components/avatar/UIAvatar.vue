<script setup lang="ts">
import { computed, type Component } from 'vue'
import UIImage from '../image/UIImage.vue'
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

const label = computed(() => alt ?? name)
const initials = computed(() => {
  const letters = name.trim().split(/\s+/u).flatMap(word => word.match(/[\p{L}\p{N}]/u)?.[0] ?? [])
  return (letters.length > 1 ? `${letters[0]}${letters.at(-1)}` : letters[0] ?? '').toUpperCase()
})
</script>

<template>
  <span class="opus-avatar" v-bind="controlRecipe({ size }).root" :data-shape="shape"
    :role="label ? 'img' : undefined" :aria-label="label || undefined" :aria-hidden="label ? undefined : true">
    <!-- Wide enough for an avatar that a style makes twice as large as the largest size. -->
    <UIImage class="opus-image--fill" :src alt="" :width="96">
      <!-- The letters hold the place until the picture is there. -->
      <template v-for="place in (['loading', 'fallback'] as const)" :key="place" #[place]>
        <UIItemIcon v-if="icon" class="opus-avatar__fallback" :icon="icon" />
        <span v-else class="opus-avatar__fallback" aria-hidden="true">{{ initials }}</span>
      </template>
    </UIImage>
  </span>
</template>

<style scoped>
.opus-avatar {
  display: inline-grid;
  flex: none;
  box-sizing: border-box;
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

.opus-avatar__fallback { --opus-icon-size: calc(0.5 * var(--opus-control-size-height)); }
</style>
