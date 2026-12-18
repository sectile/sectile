<script setup lang="ts">
const names = ['휴대용 조명', '유리 물병', '수납 바구니', '책상 매트', '종이 노트', '보온 텀블러', '라벨 롤', '접이식 박스']

const items = Array.from({ length: 1000 }, (_, index) => ({
  id: `tile-${index}`,
  name: names[index % names.length]!,
  code: `SKU-${String(index + 1).padStart(4, '0')}`,
}))
</script>

<template>
  <UIVirtualGrid
    data-opus-virtual-layout-motion
    :items="items"
    :get-i-d="(item: typeof items[number]) => item.id"
    :min-lane-size="104" :max-lanes="4" :lane-gap="8"
    :item-size="60"
    :initial-viewport="{ x: 0, y: 0, width: 446, height: 270 }"
    :row-gap="8"
    aria-label="품목 목록"
  >
    <template #item="{ value }">
      <span class="product">
        <strong class="product__name">{{ value.name }}</strong>
        <span class="product__code">{{ value.code }}</span>
      </span>
    </template>
  </UIVirtualGrid>
</template>

<style scoped>
.product {
  display: grid;
  min-inline-size: 0;
}

.product__name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.product__code {
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-metadata);
  font-variant-numeric: tabular-nums;
}
</style>
