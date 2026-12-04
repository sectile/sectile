<script lang="ts">
export const itemCount = 320;
</script>

<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { computed, ref } from "vue";
import { Package } from "@lucide/vue";

const initial = Array.from({ length: itemCount }, (_, index) => ({
  id: index + 1, name: ["라벨 롤", "유리 물병", "접이식 박스", "휴대용 조명"][index % 4]!,
  stock: 6 + (17 * index) % 89,
}));

const levels = ref(initial);

const ordered = computed(() => [...levels.value].sort((a, b) => a.stock - b.stock));

const incoming = defineModel<number>("incoming", { default: 0 });

function itemAttributes(item: typeof initial[number]) {
  return { "data-ui-virtual-current": item.id === incoming.value || undefined };
}

const receiveShipmentHandlers = defineComponentHandlers("Button", {
  click() {
    const first = ordered.value[0]!;
    levels.value = levels.value.map(item => item.id === first.id ? { ...item, stock: item.stock + 18 } : item);
    incoming.value = first.id;
  },
});
</script>

<template>
  <div class="example-surface__bar">
    <strong>재고가 적은 품목부터</strong>
    <UIButton size="sm" variant="outline" v-bind="receiveShipmentHandlers">첫 품목에 18개 입고</UIButton>
  </div>
  <UIVirtualGrid :items="ordered" :get-i-d="item => item.id"
    :min-lane-size="139" :max-lanes="5" :lane-gap="8"
    :item-size="96" :row-gap="8"
    :item-attributes="itemAttributes"
    data-ui-virtual-layout-motion aria-label="재고 순으로 정렬한 품목">
    <template #item="{ value }">
      <span class="example-label">
        <span class="example-label__icon" aria-hidden="true"><Package /></span>
        <span class="example-label__text">
          <strong>{{ value.name }}</strong>
          <span class="example-label__detail">{{ `품목 #${value.id}` }}</span>
        </span>
      </span>
      <div><UIBadge :tone="value.stock < 12 ? 'warning' : 'success'">{{ value.stock }}개</UIBadge></div>
    </template>
  </UIVirtualGrid>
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
