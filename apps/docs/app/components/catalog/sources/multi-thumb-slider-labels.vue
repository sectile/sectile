<script lang="ts">
const amount = new Intl.NumberFormat('ko-KR')
export const formatValue = (value: string) => `${amount.format(Number(value))}원`
</script>

<script setup lang="ts">
const thumbs = ['minimum', 'maximum']
const values = defineModel<readonly string[]>('values', { default: () => ['120000', '340000'] })
</script>

<template>
  <UIMultiThumbSlider v-model="values" :thumbs="thumbs" :min="50000" :max="500000" :step="10000"
    label="상품 가격 범위" :get-thumb-label="thumb => thumb === 'minimum' ? '최소 금액' : '최대 금액'"
    :format-value="formatValue"
  />
</template>
