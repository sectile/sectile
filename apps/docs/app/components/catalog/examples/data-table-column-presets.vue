<script setup lang="ts">
import { ref } from 'vue'
import Example from '../sources/data-table-column-presets.vue'

const views = [
  { value: 'shelf', label: '서가 위치' },
  { value: 'loan', label: '대출 현황' },
]

const view = ref('shelf')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalExampleControl v-slot="{ labelId }" label="열 프리셋">
        <UISelect v-model="view" :options="views" :aria-labelledby="labelId" size="sm" />
      </InternalExampleControl>
    </template>
    <Example v-model:view="view" />
    <template #footer>
      <output aria-live="polite">{{ view === 'shelf' ? '서가 위치 프리셋: 청구기호, 도서명, 분류, 소장 도서관' : '대출 현황 프리셋: 도서명, 대출 상태, 반납 예정일, 누적 대출' }}</output>
    </template>
  </InternalExample>
</template>
