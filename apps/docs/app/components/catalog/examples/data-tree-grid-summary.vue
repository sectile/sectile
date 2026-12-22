<script setup lang="ts">
import { ref } from 'vue'
import { createInternalLodgingTree, internalRegionQuery } from '~/utils/internal-subject-resolver'
import Example from '../sources/data-tree-grid-summary.vue'

const { resolve, initialView, query } = createInternalLodgingTree({
  query: internalRegionQuery('average'),
  open: 'none',
  visible: ['roomType', 'nightlyRate', 'availableRooms', 'occupancy', 'rating'],
})

const rate = ref<'min' | 'average' | 'max'>('average')
const options = [
  { value: 'min', label: '가장 낮은 요금' },
  { value: 'average', label: '평균 요금' },
  { value: 'max', label: '가장 높은 요금' },
]
const labels = { min: '가장 낮은', average: '평균', max: '가장 높은' }
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalExampleControl v-slot="{ labelID }" label="요금 요약">
        <UISelect v-model="rate" :options size="sm" :aria-labelledby="labelID" />
      </InternalExampleControl>
    </template>
    <Example :resolve :initial-view :query :rate />
    <template #footer>
      <output>지역 행의 1박 요금은 객실의 {{ labels[rate] }} 요금입니다</output>
    </template>
  </InternalExample>
</template>
