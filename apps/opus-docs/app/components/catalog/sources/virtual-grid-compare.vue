<script lang="ts">
export const items = Array.from({ length: 400 }, (_, index) => ({
  id: index + 1, label: `자재 ${index + 1}`, weight: 20 + index % 41,
}));
</script>

<script setup lang="ts">
import { Package } from "@lucide/vue";

const chosen = defineModel<number[]>("chosen", { default: () => [] });

function itemAttributes(item: typeof items[number]) {
  return { "data-ui-virtual-current": chosen.value.includes(item.id) || undefined };
}

function toggle(id: number) {
  chosen.value = chosen.value.includes(id) ? chosen.value.filter(value => value !== id) : [...chosen.value, id];
}
</script>

<template>
  <div class="example-surface__bar"><strong>출고 자재</strong></div>
  <UIVirtualGrid :items="items" :get-i-d="item => item.id"
    :min-lane-size="145" :max-lanes="5" :lane-gap="8"
    :item-size="67" :row-gap="8"
    :item-attributes="itemAttributes"
    aria-label="무게를 비교할 자재">
    <template #item="{ value }">
      <UIToggleButton variant="ghost" size="sm" :model-value="chosen.includes(value.id)" @update:model-value="toggle(value.id)">
        <span class="example-label">
          <span class="example-label__icon" aria-hidden="true"><Package /></span>
          <span class="example-label__text">
            <strong>{{ value.label }}</strong>
            <span class="example-label__detail">{{ `${value.weight}g` }}</span>
          </span>
        </span>
      </UIToggleButton>
    </template>
  </UIVirtualGrid>
  <UIButton variant="outline" size="sm" :disabled="chosen.length === 0" @click="chosen = []">선택 지우기</UIButton>
</template>

<style scoped>
.example-label {
  display: inline-flex;
  align-items: center;
  gap: var(--ui-space-sm);
  min-inline-size: 0;
}

.example-label__icon {
  display: inline-grid;
  flex: none;
  place-items: center;
  inline-size: 1.75rem;
  aspect-ratio: 1;
  border-radius: var(--ui-radius-sm);
  background: var(--ui-color-accent-soft);
  color: var(--ui-color-accent);
}

.example-label__icon > svg {
  inline-size: 1rem;
  block-size: 1rem;
  stroke-width: 2;
}

.example-label__text {
  display: grid;
  min-inline-size: 0;
  overflow-wrap: anywhere;
}

:where(.example-label strong, .example-label__name) {
  font-weight: 650;
}

.example-label__detail {
  color: var(--ui-color-text-muted);
  font-size: var(--ui-font-size-metadata);
}
</style>

<style scoped>
.example-surface {
  --example-surface-padding: var(--ui-space-sm);
  --example-surface-radius: var(--ui-radius-lg);
  --example-inner-radius: max(0px, calc(var(--example-surface-radius) - 1px - var(--example-surface-padding)));
  --ui-tabular-radius: var(--example-inner-radius);
  --ui-virtual-radius: var(--example-inner-radius);

  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--example-surface-padding);
  min-inline-size: 0;
  padding: var(--example-surface-padding);
  border: 1px solid var(--ui-color-divider);
  border-radius: var(--example-surface-radius);
  background: var(--ui-color-surface-readonly);
}

.example-surface__bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--ui-space-sm) var(--ui-space-md);
  min-block-size: var(--ui-control-height-small);
  padding-inline: var(--ui-space-xs);
  font-size: var(--ui-font-size-body-sm);
}

.example-surface__bar > output {
  margin: 0;
  padding: 0;
  border: 0;
  color: var(--ui-color-text-muted);
  font-variant-numeric: tabular-nums;
}
</style>
