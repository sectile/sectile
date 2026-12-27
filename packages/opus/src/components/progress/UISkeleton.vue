<script setup lang="ts">
import { controlRecipe, type ControlSize } from '../shared/control.style'

const { shape = 'text', lines = 1, size = 'md' } = defineProps<{
  /** What will stand here. Set the size of a block with CSS, as that of the content. */
  shape?: 'text' | 'block' | 'circle'
  /** How many lines of text will stand here. */
  lines?: number
  /** The size of the control or avatar that will stand here. */
  size?: ControlSize
}>()
</script>

<template>
  <!-- The region that waits says so (`AsyncContent`, or `aria-busy`), so its placeholders say nothing. -->
  <span class="opus-skeleton" :data-shape="shape" v-bind="shape === 'text' ? {} : controlRecipe({ size }).root" aria-hidden="true">
    <template v-if="shape === 'text'"><span v-for="line in lines" :key="line" class="opus-skeleton__line" /></template>
  </span>
</template>

<style scoped>
.opus-skeleton {
  display: block;
  box-sizing: border-box;
  min-inline-size: 0;
  padding: 0;
}

/* A line takes the height of a line of the text around it, so nothing moves when the text comes. */
.opus-skeleton__line {
  display: grid;
  align-items: center;
  block-size: 1lh;
}

.opus-skeleton__line::before {
  content: "";
  block-size: 0.75em;
}

.opus-skeleton__line:last-child:not(:first-child) { inline-size: 60%; }

.opus-skeleton__line::before,
.opus-skeleton:not([data-shape="text"]) {
  border-radius: var(--opus-radius-xs);
  background: var(--opus-color-fill);
}

.opus-skeleton[data-shape="block"] {
  min-block-size: var(--opus-control-size-height);
  border-radius: var(--opus-control-size-radius);
}

.opus-skeleton[data-shape="circle"] {
  display: inline-block;
  flex: none;
  inline-size: var(--opus-control-size-height);
  block-size: var(--opus-control-size-height);
  border-radius: 50%;
  vertical-align: middle;
}

@media (prefers-reduced-motion: no-preference) {
  .opus-skeleton { animation: opus-skeleton calc(var(--opus-motion-standard) * 5) ease-in-out infinite alternate; }
}

@keyframes opus-skeleton {
  to { opacity: 0.5; }
}
</style>
