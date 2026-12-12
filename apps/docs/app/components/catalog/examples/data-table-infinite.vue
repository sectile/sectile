<script setup lang="ts">
import { ref } from 'vue'
import Example, { retained, type InfiniteReport, type TableStatus } from '../sources/data-table-infinite.vue'

const status = ref<TableStatus>('not-loaded')
const report = ref<InfiniteReport>({ end: 0, total: null, rows: 0 })
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:status="status" v-model:report="report" />
    <template #footer>
      <output aria-live="polite">
        {{ report.end }}번째 기록까지 요청했고,
        {{ report.total === null ? '전체 건수는 아직 모르며,' : `전체 ${report.total}건을 확인했고,` }}
        메모리에 {{ report.rows }}행 (최대 {{ retained }}행)
      </output>
    </template>
  </InternalExample>
</template>
