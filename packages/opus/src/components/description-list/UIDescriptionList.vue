<script setup lang="ts" generic="Item extends DescriptionItem = DescriptionItem">
import { useId } from "vue";
import { attributeVariants, defineRecipe } from "../shared/recipe-variants";
import type { DescriptionItem, DescriptionListSlots } from "./description-list.contracts";

withDefaults(defineProps<{
  items: readonly Item[];
  density?: "comfortable" | "compact";
  emptyValue?: string;
  layout?: "inline" | "stacked";
  labelWidth?: string;
  align?: "start" | "center" | "baseline";
  valueAlign?: "start" | "end";
  dividers?: boolean;
  columns?: 1 | 2 | 3 | 4;
}>(), {
  density: "comfortable",
  emptyValue: "—",
  layout: "inline",
  align: "center",
  columns: 1,
});

const slots = defineSlots<DescriptionListSlots<NoInfer<Item>>>();
const listId = useId();

function describeRows(items: readonly Item[]) {
  return items.map(item => {
    const id = item.id as Item["id"];
    const valueSlot = `value-${id}` as const;
    const inputId = item.controlId || `${listId}-${encodeURIComponent(JSON.stringify(id))}`;
    const hasInputSlot = item.input && (slots.value || Object.hasOwn(slots, valueSlot));
    return {
      item,
      labelSlot: `label-${id}` as const,
      valueSlot,
      inputId,
      labelFor: item.controlId || (hasInputSlot ? inputId : undefined),
    };
  });
}

const listRecipe = defineRecipe({
  slots: { root: { class: "ui-description-list" } },
  variants: { density: attributeVariants("root", ["data-density"], ["comfortable", "compact"]) },
});
</script>

<template>
  <dl v-bind="listRecipe({ density }).root" :data-layout="layout"
    :data-content-label-width="labelWidth === 'content' || undefined"
    :data-multiple-columns="layout === 'stacked' && columns > 1 || undefined"
    :data-dividers="dividers || undefined"
    :style="{
      '--ui-description-prop-columns': labelWidth && labelWidth !== 'content'
        ? `minmax(0, ${labelWidth}) minmax(4rem, 1fr)` : undefined,
      '--ui-description-align': align,
      '--ui-description-value-align': valueAlign,
      '--ui-description-column-count': columns,
    }">
    <div v-for="{ item, labelSlot, valueSlot, inputId, labelFor } in describeRows(items)" :key="item.id" class="ui-description-list__row"
      :data-full-width="item.fullWidth || undefined">
      <dt>
        <label v-if="labelFor" :for="labelFor">
          <slot :name="labelSlot" :item="item"><slot name="label" :item="item">{{ item.label }}</slot></slot>
        </label>
        <slot v-else :name="labelSlot" :item="item"><slot name="label" :item="item">{{ item.label }}</slot></slot>
      </dt>
      <dd>
        <slot :name="valueSlot" :item="item" :id="inputId">
          <slot name="value" :item="item" :id="inputId">
            <span class="ui-control-text ui-description-list__text" :class="{ 'ui-description-list__empty': item.value == null }"
              :data-ui-control-size="density === 'compact' ? 'sm' : 'md'">{{ item.value ?? emptyValue }}</span>
          </slot>
        </slot>
      </dd>
    </div>
  </dl>
</template>

<style scoped>
.ui-description-list {
  --ui-description-density-height: var(--ui-control-height);
  --ui-description-density-spacing: var(--ui-space-xs);
  --ui-description-default-divider-width: 0px;
  --ui-description-prop-columns: initial;
  --ui-description-value-align: initial;

  container: ui-description-list / inline-size;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  row-gap: var(--ui-description-item-gap, 0px);
  min-inline-size: 0;
  margin: 0;
  color: var(--ui-color-text);
  font-size: var(--ui-font-size-body-sm);
  line-height: var(--ui-line-height-body);
}

.ui-description-list[data-density="compact"] {
  --ui-description-density-height: 1lh;
  --ui-description-density-spacing: var(--ui-space-2xs);
}

.ui-description-list[data-dividers] {
  --ui-description-default-divider-width: var(--ui-frame-border-width);
}

.ui-description-list__row {
  display: grid;
  grid-template-columns: var(--ui-description-prop-columns, var(--ui-description-label-width, minmax(0, 32%)) minmax(0, 1fr));
  align-items: var(--ui-description-align);
  gap: var(--ui-description-label-gap, var(--ui-description-density-spacing)) var(--ui-description-label-gap, var(--ui-space-md));
  box-sizing: border-box;
  min-inline-size: 0;
  min-block-size: var(--ui-description-row-height, var(--ui-description-density-height));
  padding-block: var(--ui-description-row-padding, var(--ui-description-density-spacing));
  overflow-wrap: anywhere;
}

.ui-description-list:not([data-multiple-columns]) > .ui-description-list__row + .ui-description-list__row {
  border-block-start: var(--ui-description-divider-width, var(--ui-description-default-divider-width)) solid var(--ui-color-divider);
}

.ui-description-list[data-layout="stacked"] > .ui-description-list__row {
  grid-template-columns: minmax(0, 1fr);
  align-content: start;
}

.ui-description-list[data-multiple-columns] {
  --ui-description-grid-gap: var(--ui-description-column-gap, var(--ui-space-md));
  --ui-description-grid-column-width: calc(
    (100% - (var(--ui-description-column-count) - 1) * var(--ui-description-grid-gap)) / var(--ui-description-column-count)
  );

  grid-template-columns: repeat(auto-fill, minmax(min(100%, max(var(--ui-description-column-min-width, 10rem), var(--ui-description-grid-column-width))), 1fr));
  column-gap: var(--ui-description-grid-gap);
}

.ui-description-list[data-multiple-columns] > .ui-description-list__row {
  border-block-end: var(--ui-description-divider-width, var(--ui-description-default-divider-width)) solid var(--ui-color-divider);
}

.ui-description-list__row[data-full-width] {
  grid-column: 1 / -1;
}

.ui-description-list[data-layout="inline"][data-content-label-width] > .ui-description-list__row {
  grid-template-columns: fit-content(45%) minmax(0, 1fr);
}

@supports (grid-template-columns: subgrid) {
  .ui-description-list[data-layout="inline"][data-content-label-width] {
    grid-template-columns: fit-content(45%) minmax(0, 1fr);
    column-gap: var(--ui-description-label-gap, var(--ui-space-md));
  }

  .ui-description-list[data-layout="inline"][data-content-label-width] > .ui-description-list__row {
    grid-column: 1 / -1;
    grid-template-columns: subgrid;
  }
}

.ui-description-list dt,
.ui-description-list__empty {
  color: var(--ui-color-text-muted);
}

.ui-description-list dt {
  min-inline-size: 0;
  word-break: keep-all;
}

.ui-description-list dd {
  min-inline-size: 0;
  margin: 0;
  font-variant-numeric: tabular-nums;
  text-align: var(--ui-description-value-align, inherit);
}

.ui-description-list__text {
  min-block-size: var(--ui-description-row-height, var(--ui-control-size-height));
  padding-inline: 0;
  border-inline: 0;
}

.ui-description-list[data-density="compact"] > .ui-description-list__row > dd > .ui-description-list__text {
  min-block-size: var(--ui-description-row-height, 1lh);
  padding-block: 0;
}

.ui-description-list[data-layout="stacked"] > .ui-description-list__row > dd > .ui-description-list__text {
  display: block;
  min-block-size: 0;
  padding: 0;
  border: 0;
  word-break: keep-all;
}

@container ui-description-list (inline-size < 10rem) {
  .ui-description-list[data-layout="inline"] > .ui-description-list__row {
    grid-template-columns: minmax(0, 1fr);
    align-content: start;
  }

  .ui-description-list[data-layout="inline"][data-content-label-width] > .ui-description-list__row {
    grid-column: 1 / -1;
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
