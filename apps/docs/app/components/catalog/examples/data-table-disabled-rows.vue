<script setup lang="ts">
import { ref } from 'vue'
import { createInternalLibraryTitles } from '~/data/internal-subjects'
import { internalLeafRows } from '~/utils/internal-preview-harness'
import Example from '../sources/data-table-disabled-rows.vue'

// Five copies on the shelf and three that cannot be picked, in the order the catalog lists them.
const titles = createInternalLibraryTitles(60)
const onShelf = titles.filter(title => title.status === '대출 가능').slice(0, 5)
const unavailable = titles.filter(title => title.status !== '대출 가능').slice(0, 3)
const rows = internalLeafRows([onShelf[0]!, unavailable[0]!, onShelf[1]!, onShelf[2]!, unavailable[1]!, onShelf[3]!, unavailable[2]!, onShelf[4]!])
const selectedCount = ref(0)
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:selected-count="selectedCount" :rows />
    <template #footer>
      <output aria-live="polite">{{ rows.filter(row => row.cells.status === '대출 가능').length }}권 중 {{ selectedCount }}권을 예약 대상으로 선택했습니다</output>
    </template>
  </InternalExample>
</template>
