<script lang="ts">
export const itemCount = 320

export const codeOf = (id: number) => `SKU-${String(id).padStart(4, '0')}`
</script>

<script setup lang="ts">
import { defineComponentHandlers } from '@sectile/opus'
import { computed, ref } from 'vue'
import { Package } from '@lucide/vue'

const initial = Array.from({ length: itemCount }, (_, index) => ({
  id: index + 1, name: ['라벨 롤', '유리 물병', '접이식 박스', '휴대용 조명', '수납 바구니', '책상 매트', '종이 노트', '보온 텀블러'][index % 8]!,
  stock: 6 + (17 * index) % 89,
}))

const levels = ref(initial)

const ordered = computed(() => [...levels.value].sort((a, b) => a.stock - b.stock))

const incoming = defineModel<number>('incoming', { default: 0 })

function itemAttributes(item: typeof initial[number]) {
  return { 'data-opus-virtual-current': item.id === incoming.value || undefined }
}

const receiveShipmentHandlers = defineComponentHandlers('Button', {
  click() {
    const first = ordered.value[0]!
    levels.value = levels.value.map(item => item.id === first.id ? { ...item, stock: item.stock + 18 } : item)
    incoming.value = first.id
  },
})
</script>

<template>
  <div class="stock-bar">
    <strong>재고가 적은 품목부터</strong>
    <UIButton size="sm" variant="outline" v-bind="receiveShipmentHandlers">첫 품목에 18개 입고</UIButton>
  </div>
  <UIVirtualGrid :items="ordered" :get-i-d="item => item.id"
    :min-lane-size="139" :max-lanes="5" :lane-gap="8"
    :item-size="96" :row-gap="8"
    :initial-viewport="{ x: 0, y: 0, width: 708, height: 270 }"
    :item-attributes="itemAttributes"
    data-opus-virtual-layout-motion aria-label="재고 순으로 정렬한 품목">
    <template #item="{ value }">
      <span class="example-label">
        <span class="example-label__icon" aria-hidden="true"><Package /></span>
        <span class="example-label__text">
          <strong>{{ value.name }}</strong>
          <span class="example-label__detail">{{ codeOf(value.id) }}</span>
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
  gap: var(--opus-space-sm);
  min-inline-size: 0;
}

.example-label__icon {
  display: inline-grid;
  flex: none;
  place-items: center;
  inline-size: 1.75rem;
  aspect-ratio: 1;
  border-radius: var(--opus-radius-sm);
  background: var(--opus-color-accent-soft);
  color: var(--opus-color-accent-ink);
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

:where(.example-label strong) {
  font-weight: 650;
}

.example-label__detail {
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-metadata);
}
</style>

<style scoped>
.stock-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--opus-space-sm);
  min-block-size: var(--opus-control-height-sm);
  padding-inline: var(--opus-space-xs);
  font-size: var(--opus-font-size-body-sm);
}
</style>
