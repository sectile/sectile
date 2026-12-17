<script setup lang="ts">
import { createChartData } from '@sectile/opus'
import { computed, watchEffect } from 'vue'

const { step = 0 } = defineProps<{ step?: number }>()
const label = defineModel<string>('label')

const products = ['머그컵', '유리병', '접시', '트레이', '샐러드볼', '텀블러', '도마', '찻잔', '밀폐용기', '주전자', '와인잔', '식탁 매트']
const product = (index: number) => products[index % products.length]!
const orders = (index: number) => Math.round(90 + 30 * Math.sin(index * 2.1) + 12 * Math.sin(index * 0.9))
// Product i arrives at step i - 5 and sells out in arrival order shuffled in groups of four,
// so each step one product sells out and leaves while one new product arrives.
const soldOutAt = (index: number) => index + 1 + [2, -1, 1, -2][index % 4]!

const stocked = computed(() => Array.from({ length: 8 }, (_, offset) => step - 2 + offset)
  .filter(index => index >= 0 && soldOutAt(index) > step))
const chart = computed(() => createChartData('bar', {
  data: stocked.value
    .map(index => ({ id: index, product: product(index), orders: orders(index) }))
    .sort((left, right) => right.orders - left.orders),
  category: 'product',
  series: [{ field: 'orders', label: '주문' }],
}))

watchEffect(() => {
  const soldOut = Array.from({ length: 5 }, (_, offset) => step - 3 + offset).find(index => index >= 0 && soldOutAt(index) === step)
  label.value = soldOut === undefined ? `재고 상품 ${stocked.value.length}개`
    : `${product(soldOut)} 품절 제외, ${product(step + 5)} 입고`
})
</script>

<template>
  <UIBarChart v-bind="chart" label="재고가 있는 상품의 주문 순위" orientation="horizontal" :legend="false"
    :value-axis="{ unit: '건', domain: { kind: 'numeric', minimum: 0, maximum: 150 } }" :animate="{ update: true }" />
</template>
