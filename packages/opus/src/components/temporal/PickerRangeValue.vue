<script setup lang="ts">
import { attributeVariants, defineRecipe } from '../shared/recipe-variants'
import UIOverflowText from '../overflow-text/UIOverflowText.vue'
const rangeValueRecipe = defineRecipe({
  slots: { root: { class: 'opus-picker-range-value' } },
  variants: { layout: attributeVariants('root', ['data-layout'], ['inline', 'stacked']) },
  defaults: { layout: 'inline' },
})
type Endpoint = { datetime: string; label: string }

defineProps<{
  start?: Endpoint | undefined
  end?: Endpoint | undefined
  startPlaceholder: string
  endPlaceholder: string
  layout?: 'inline' | 'stacked' | undefined
  placeholder?: string | undefined
}>()
</script>

<template>
  <span v-bind="rangeValueRecipe({ layout }).root" role="status">
    <UIOverflowText v-if="!start && !end && placeholder !== undefined" class="opus-placeholder"
      data-whole :text="placeholder" />
    <template v-else>
      <UIOverflowText v-if="start"><time :datetime="start.datetime">{{ start.label }}</time></UIOverflowText>
      <UIOverflowText v-else class="opus-placeholder" :text="startPlaceholder" />
      <span class="opus-picker-range-value__separator" aria-hidden="true" />
      <UIOverflowText v-if="end"><time :datetime="end.datetime">{{ end.label }}</time></UIOverflowText>
      <UIOverflowText v-else class="opus-placeholder" :text="endPlaceholder" />
    </template>
  </span>
</template>

<style scoped>
.opus-picker-range-value {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  align-items: center;
  column-gap: var(--opus-space-xs);
  min-inline-size: 0;
  min-block-size: var(--opus-inset-size);
  padding-inline: var(--opus-space-xs);
  font-variant-numeric: tabular-nums;
  text-align: center;
}

/* Both ends are in the middle of their half, and beside a part in front of the field the text starts there. */
.opus-picker-range-value > :not(.opus-picker-range-value__separator) {
  justify-content: var(--opus-temporal-text-align, center);
}

.opus-picker-range-value:not([data-layout="stacked"]) > .opus-picker-range-value__separator ~ * {
  --opus-temporal-text-align: center;
}

.opus-picker-range-value__separator {
  inline-size: var(--opus-space-xs);
  block-size: 1px;
  background: var(--opus-color-text-muted);
}

.opus-picker-range-value > [data-whole] {
  grid-column: 1 / -1;
}

.opus-picker-range-value[data-layout="stacked"] {
  grid-template-columns: minmax(0, 1fr);
  row-gap: var(--opus-space-xs);
  padding-block: var(--opus-space-xs);
}

.opus-picker-range-value[data-layout="stacked"] .opus-picker-range-value__separator {
  inline-size: 100%;
  background: var(--opus-color-divider);
}
</style>
