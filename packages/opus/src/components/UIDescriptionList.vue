<script setup lang="ts" generic="Item extends DescriptionItem = DescriptionItem">
import type { VNodeChild } from "vue";
import { attributeVariants, defineRecipe } from "./recipe-variants";
import type { DescriptionItem } from "./description-list-types";

withDefaults(defineProps<{
  items: readonly Item[];
  density?: "comfortable" | "compact";
  emptyValue?: string;
}>(), { density: "comfortable", emptyValue: "—" });

defineSlots<{ value?(scope: { item: Item }): VNodeChild }>();

const listRecipe = defineRecipe({
  slots: { root: { class: "ui-description-list" } },
  variants: { density: attributeVariants("root", ["data-density"], ["comfortable", "compact"]) },
});
</script>

<template>
  <dl v-bind="listRecipe({ density }).root">
    <div v-for="item in items" :key="item.id" class="ui-description-list__row">
      <dt>
        <label v-if="item.controlId" :for="item.controlId">{{ item.label }}</label>
        <template v-else>{{ item.label }}</template>
      </dt>
      <dd>
        <slot name="value" :item="item">
          <span class="ui-control-text" :class="{ 'ui-description-list__empty': item.value == null }"
            :data-ui-control-size="density === 'compact' ? 'sm' : 'md'">{{ item.value ?? emptyValue }}</span>
        </slot>
      </dd>
    </div>
  </dl>
</template>

<style scoped>
.ui-description-list {
  --ui-description-row-height: var(--ui-control-height);

  container: ui-description-list / inline-size;
  min-inline-size: 0;
  margin: 0;
  color: var(--ui-color-text);
  font-size: var(--ui-font-size-body-sm);
  line-height: var(--ui-line-height-body);
}

.ui-description-list[data-density="compact"] {
  --ui-description-row-height: var(--ui-control-height-small);
}

.ui-description-list__row {
  display: grid;
  grid-template-columns: var(--ui-description-label-width, minmax(0, 32%)) minmax(0, 1fr);
  align-items: center;
  gap: var(--ui-space-xs) var(--ui-space-md);
  box-sizing: border-box;
  min-block-size: var(--ui-description-row-height);
  padding-block: var(--ui-space-xs);
  overflow-wrap: anywhere;
}

.ui-description-list__row + .ui-description-list__row {
  border-block-start: var(--ui-description-divider-width, 0px) solid var(--ui-color-divider);
}

.ui-description-list dt,
.ui-description-list__empty {
  color: var(--ui-color-text-muted);
}

.ui-description-list dt {
  word-break: keep-all;
}

.ui-description-list dd {
  min-inline-size: 0;
  margin: 0;
  font-variant-numeric: tabular-nums;
}

@container ui-description-list (inline-size < 10rem) {
  .ui-description-list__row { grid-template-columns: minmax(0, 1fr); }
}
</style>
