<script setup lang="ts">
import { defineComponentHandlers } from '@sectile/opus'
import { nextTick, ref } from 'vue'

const grid = ref<{ scrollToID(id: number, alignment: 'start'): unknown } | null>(null)

const narrow = ref(false)

const names = ['휴대용 조명', '유리 물병', '수납 바구니', '책상 매트', '종이 노트', '보온 텀블러', '라벨 롤', '접이식 박스']

const products = Array.from({ length: 100 }, (_, index) => ({
  id: index + 1,
  name: names[index % names.length]!,
  code: `SKU-${String(index + 1).padStart(4, '0')}`,
}))

const target = products[74]!

// The code of the first product on screen, for the application to show.
const firstVisible = defineModel<string>('firstVisible')

const gridHandlers = defineComponentHandlers('VirtualGrid', {
  planChange({ placements }) {
    const first = placements.find(item => item.visible)
    firstVisible.value = first === undefined ? undefined : products[Number(first.id) - 1]?.code
  },
})

const showItemHandlers = defineComponentHandlers('Button', {
  async click() {
    narrow.value = true
    await nextTick()
    grid.value?.scrollToID(target.id, 'start')
  },
})
</script>

<template>
  <div class="jump-to-item">
    <UIButton class="jump-to-item__action" size="sm" variant="outline" v-bind="showItemHandlers">2열로 바꾸고 {{ target.code }}로 이동</UIButton>
    <UIVirtualGrid
      ref="grid"
      :items="products"
      :get-i-d="product => product.id"
      :lanes="narrow ? 2 : 4" :lane-gap="8"
      :item-size="60"
      :initial-viewport="{ x: 0, y: 0, width: 708, height: 270 }"
      :row-gap="8"
      aria-label="품목 목록"
      v-bind="gridHandlers"
    >
      <template #item="{ value }">
        <span class="product">
          <strong class="product__name">{{ value.name }}</strong>
          <span class="product__code">{{ value.code }}</span>
        </span>
      </template>
    </UIVirtualGrid>
  </div>
</template>

<style scoped>
.jump-to-item {
  display: grid;
  gap: var(--opus-space-sm);
  inline-size: 100%;
}

.jump-to-item__action {
  justify-self: start;
}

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
