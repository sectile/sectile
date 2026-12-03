<script setup lang="ts">

const items = Array.from({ length: 1000 }, (_, index) => ({
  id: `tile-${index}`,
  title: ["휴대용 조명", "유리 물병", "수납 바구니", "책상 매트", "종이 노트"][index % 5]!,
  code: `SKU-${String(index + 1).padStart(4, "0")}`,
  quantity: 10 + (index * 41) % 180,
}));
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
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
    <template #footer><output>품목 {{ items.length.toLocaleString("ko-KR") }}개</output></template>
  </PlaygroundExample>
</template>

<style scoped>
.tile-stock {
  margin-block-start: var(--ui-space-xs);
  color: var(--ui-color-text-muted);
  font-variant-numeric: tabular-nums;
}
</style>

<style scoped src="./example-label.css" />
<style scoped src="./example-surface.css" />
