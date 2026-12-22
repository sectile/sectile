<script setup lang="ts" generic="Item extends DescriptionItem = DescriptionItem">
import { useId } from 'vue'
import { attributeVariants, defineRecipe } from '../shared/recipe-variants'
import type { DescriptionItem, DescriptionListSlots } from './description-list.contracts'

withDefaults(defineProps<{
  items: readonly Item[]
  density?: 'comfortable' | 'compact'
  emptyValue?: string
  layout?: 'inline' | 'stacked'
  labelWidth?: string
  align?: 'start' | 'center' | 'baseline'
  valueAlign?: 'start' | 'end'
  dividers?: boolean
  columns?: 1 | 2 | 3 | 4
}>(), {
  density: 'comfortable',
  emptyValue: '—',
  layout: 'inline',
  align: 'center',
  columns: 1,
})

const slots = defineSlots<DescriptionListSlots<NoInfer<Item>>>()
const listId = useId()

function describeRows(items: readonly Item[]) {
  return items.map(item => {
    const id = item.id as Item['id']
    const valueSlot = `value-${id}` as const
    const inputId = item.controlID || `${listId}-${encodeURIComponent(JSON.stringify(id))}`
    const hasInputSlot = item.input && (slots.value || Object.hasOwn(slots, valueSlot))
    return {
      item,
      labelSlot: `label-${id}` as const,
      valueSlot,
      inputId,
      labelFor: item.controlID || (hasInputSlot ? inputId : undefined),
    }
  })
}

const listRecipe = defineRecipe({
  slots: { root: { class: 'opus-description-list' } },
  variants: { density: attributeVariants('root', ['data-density'], ['comfortable', 'compact']) },
})
</script>

<template>
  <dl v-bind="listRecipe({ density }).root" :data-layout="layout"
    :data-content-label-width="labelWidth === 'content' || undefined"
    :data-multiple-columns="layout === 'stacked' && columns > 1 || undefined"
    :data-dividers="dividers || undefined"
    :style="{
      '--opus-description-prop-columns': labelWidth && labelWidth !== 'content'
        ? `minmax(0, ${labelWidth}) minmax(4rem, 1fr)` : undefined,
      '--opus-description-align': align,
      '--opus-description-value-align': valueAlign,
      '--opus-description-column-count': columns,
    }">
    <div v-for="{ item, labelSlot, valueSlot, inputId, labelFor } in describeRows(items)" :key="item.id" class="opus-description-list__row"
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
            <span class="opus-control-text opus-description-list__text" :class="{ 'opus-description-list__empty': item.value == null }"
              :data-opus-control-size="density === 'compact' ? 'sm' : 'md'">{{ item.value ?? emptyValue }}</span>
          </slot>
        </slot>
      </dd>
    </div>
  </dl>
</template>

<style scoped>
.opus-description-list {
  --opus-description-density-height: var(--opus-control-height-md);
  --opus-description-density-spacing: var(--opus-space-xs);
  --opus-description-default-divider-width: 0px;
  --opus-description-prop-columns: initial;
  --opus-description-value-align: initial;

  container: opus-description-list / inline-size;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  row-gap: var(--opus-description-item-gap, 0px);
  min-inline-size: 0;
  margin: 0;
  color: var(--opus-color-text);
  font-size: var(--opus-font-size-body-sm);
  line-height: var(--opus-line-height-body);
}

.opus-description-list[data-density="compact"] {
  --opus-description-density-height: 1lh;
  --opus-description-density-spacing: var(--opus-space-2xs);
}

.opus-description-list[data-dividers] {
  --opus-description-default-divider-width: var(--opus-frame-border-width);
}

.opus-description-list__row {
  display: grid;
  grid-template-columns: var(--opus-description-prop-columns, var(--opus-description-label-width, minmax(0, 32%)) minmax(0, 1fr));
  align-items: var(--opus-description-align);
  gap: var(--opus-description-label-gap, var(--opus-description-density-spacing)) var(--opus-description-label-gap, var(--opus-space-md));
  box-sizing: border-box;
  min-inline-size: 0;
  min-block-size: var(--opus-description-row-height, var(--opus-description-density-height));
  padding-block: var(--opus-description-row-padding, var(--opus-description-density-spacing));
  overflow-wrap: anywhere;
}

.opus-description-list:not([data-multiple-columns]) > .opus-description-list__row + .opus-description-list__row {
  border-block-start: var(--opus-description-divider-width, var(--opus-description-default-divider-width)) solid var(--opus-color-divider);
}

.opus-description-list[data-layout="stacked"] > .opus-description-list__row {
  grid-template-columns: minmax(0, 1fr);
  align-content: start;
}

.opus-description-list[data-multiple-columns] {
  --opus-description-grid-gap: var(--opus-description-column-gap, var(--opus-space-md));
  --opus-description-grid-column-width: calc(
    (100% - (var(--opus-description-column-count) - 1) * var(--opus-description-grid-gap)) / var(--opus-description-column-count)
  );

  grid-template-columns: repeat(auto-fill, minmax(min(100%, max(var(--opus-description-column-min-width, 10rem), var(--opus-description-grid-column-width))), 1fr));
  column-gap: var(--opus-description-grid-gap);
}

.opus-description-list[data-multiple-columns] > .opus-description-list__row {
  border-block-end: var(--opus-description-divider-width, var(--opus-description-default-divider-width)) solid var(--opus-color-divider);
}

.opus-description-list__row[data-full-width] {
  grid-column: 1 / -1;
}

.opus-description-list[data-layout="inline"][data-content-label-width] > .opus-description-list__row {
  grid-template-columns: fit-content(45%) minmax(0, 1fr);
}

@supports (grid-template-columns: subgrid) {
  .opus-description-list[data-layout="inline"][data-content-label-width] {
    grid-template-columns: fit-content(45%) minmax(0, 1fr);
    column-gap: var(--opus-description-label-gap, var(--opus-space-md));
  }

  .opus-description-list[data-layout="inline"][data-content-label-width] > .opus-description-list__row {
    grid-column: 1 / -1;
    grid-template-columns: subgrid;
  }
}

.opus-description-list dt,
.opus-description-list__empty {
  color: var(--opus-color-text-muted);
}

.opus-description-list dt {
  min-inline-size: 0;
  word-break: keep-all;
}

.opus-description-list dd {
  min-inline-size: 0;
  margin: 0;
  font-variant-numeric: tabular-nums;
  text-align: var(--opus-description-value-align, inherit);
}

.opus-description-list__text {
  min-block-size: var(--opus-description-row-height, var(--opus-control-size-height));
  padding-inline: 0;
  border-inline: 0;
}

.opus-description-list[data-density="compact"] > .opus-description-list__row > dd > .opus-description-list__text {
  min-block-size: var(--opus-description-row-height, 1lh);
  padding-block: 0;
}

.opus-description-list[data-layout="stacked"] > .opus-description-list__row > dd > .opus-description-list__text {
  display: block;
  min-block-size: 0;
  padding: 0;
  border: 0;
  word-break: keep-all;
}

@container opus-description-list (inline-size < 10rem) {
  .opus-description-list[data-layout="inline"] > .opus-description-list__row {
    grid-template-columns: minmax(0, 1fr);
    align-content: start;
  }

  .opus-description-list[data-layout="inline"][data-content-label-width] > .opus-description-list__row {
    grid-column: 1 / -1;
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
