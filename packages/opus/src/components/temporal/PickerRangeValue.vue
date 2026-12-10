<script setup lang="ts">
import { attributeVariants, defineRecipe } from '../shared/recipe-variants'
import UIOverflowText from '../overflow-text/UIOverflowText.vue'
const rangeValueRecipe = defineRecipe({
  slots: { root: { class: 'ui-picker-range-value' } },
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
    <UIOverflowText v-if="!start && !end && placeholder !== undefined" class="ui-picker-range-value__placeholder"
      data-whole :text="placeholder" />
    <template v-else>
      <UIOverflowText v-if="start"><time :datetime="start.datetime">{{ start.label }}</time></UIOverflowText>
      <UIOverflowText v-else class="ui-picker-range-value__placeholder" :text="startPlaceholder" />
      <span class="ui-picker-range-value__separator" aria-hidden="true" />
      <UIOverflowText v-if="end"><time :datetime="end.datetime">{{ end.label }}</time></UIOverflowText>
      <UIOverflowText v-else class="ui-picker-range-value__placeholder" :text="endPlaceholder" />
    </template>
  </span>
</template>

<style scoped>
.ui-picker-range-value {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  align-items: center;
  column-gap: var(--ui-space-xs);
  min-inline-size: 0;
  min-block-size: var(--ui-inset-size);
  padding-inline: var(--ui-space-xs);
  font-variant-numeric: tabular-nums;
  text-align: center;
}

.ui-picker-range-value > :not(.ui-picker-range-value__separator) {
  justify-content: center;
}

.ui-picker-range-value__separator {
  inline-size: var(--ui-space-xs);
  block-size: 1px;
  background: var(--ui-color-text-muted);
}

.ui-picker-range-value__placeholder {
  color: var(--ui-color-placeholder);
}

.ui-picker-range-value__placeholder[data-whole] {
  grid-column: 1 / -1;
}

.ui-picker-range-value[data-layout="stacked"] {
  grid-template-columns: minmax(0, 1fr);
  row-gap: var(--ui-space-xs);
  padding-block: var(--ui-space-xs);
}

.ui-picker-range-value[data-layout="stacked"] .ui-picker-range-value__separator {
  inline-size: 100%;
  background: var(--ui-color-divider);
}
</style>
