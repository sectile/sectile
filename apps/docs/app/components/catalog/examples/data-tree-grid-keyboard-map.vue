<script setup lang="ts">
import { ref } from 'vue'
import { createInternalLodgingTree } from '~/utils/internal-subject-resolver'
import Example from '../sources/data-tree-grid-keyboard-map.vue'

const { resolve, initialView, query, defaultExpansion } = createInternalLodgingTree({ open: 'region', visible: ['roomType', 'nightlyRate', 'availableRooms'] })

const labels: Readonly<Record<string, string>> = { roomType: '지역, 숙소, 객실', nightlyRate: '1박 요금', availableRooms: '잔여 객실' }
const where = ref<{ row: string | null; columnID: string | null; open: number }>({ row: null, columnID: null, open: 0 })
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:where="where" :resolve :initial-view :query :default-expansion />
    <template #footer>
      <output aria-live="polite">{{ where.row ? `현재 ${where.row}${where.columnID ? `의 ${labels[where.columnID]} 셀` : ''}` : '현재 셀 없음' }}, 펼친 그룹 {{ where.open }}개</output>
    </template>
  </InternalExample>
</template>
