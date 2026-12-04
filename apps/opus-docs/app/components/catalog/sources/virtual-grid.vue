<script lang="ts">
export const itemCount = 1000;
</script>

<script setup lang="ts">
const items = Array.from({ length: itemCount }, (_, index) => ({
  id: `tile-${index}`,
  title: ["휴대용 조명", "유리 물병", "수납 바구니", "책상 매트", "종이 노트"][index % 5]!,
  code: `SKU-${String(index + 1).padStart(4, "0")}`,
  quantity: 10 + (index * 41) % 180,
}));
</script>

<template>
  <div class="example-surface">
    <UIVirtualGrid
      :items="items"
      :get-i-d="(item: typeof items[number]) => item.id"
      :min-lane-size="146" :max-lanes="4" :lane-gap="8"
      :item-size="93"
      :row-gap="8"
      role="region"
      tabindex="0"
      aria-label="품목별 재고"
    >
      <template #item="{ value }">
        <span class="example-label">
          <span class="example-label__text">
            <strong>{{ value.title }}</strong>
            <span class="example-label__detail">{{ value.code }}</span>
          </span>
        </span>
        <div class="tile-stock">
          <UIBadge :tone="value.quantity < 20 ? 'warning' : 'success'">재고 {{ value.quantity }}개</UIBadge>
        </div>
      </template>
    </UIVirtualGrid>
  </div>
</template>

<style scoped>
.tile-stock {
  margin-block-start: var(--ui-space-xs);
  color: var(--ui-color-text-muted);
  font-variant-numeric: tabular-nums;
}
</style>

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
