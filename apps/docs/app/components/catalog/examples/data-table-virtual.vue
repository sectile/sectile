<script setup lang="ts">
import { ref } from 'vue'
import { createInternalLibraryTitles } from '~/data/internal-subjects'
import Example, { number, total, type ScrollPosition } from '../sources/data-table-virtual.vue'

const titles = createInternalLibraryTitles()
const positions = [
  { value: 'start', label: '처음' },
  { value: 'near-start', label: '15,000번째 근처' },
  { value: 'end', label: '끝' },
]

const rowCount = ref(0)
const position = ref<ScrollPosition>('start')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalExampleControl v-slot="{ labelId }" label="이동할 위치">
        <UISelect v-model="position" :options="positions" :aria-labelledby="labelId" size="sm" />
      </InternalExampleControl>
    </template>
    <Example v-model:row-count="rowCount" :titles :position />
    <template #footer>
      <output>소장 자료 {{ number.format(total) }}건 중 {{ rowCount }}행 렌더링</output>
    </template>
  </InternalExample>
</template>
