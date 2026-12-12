<script setup lang="ts">
import { ref } from 'vue'
import Example, { isFailed, isLoading, total, type TableStatus } from '../sources/data-table-infinite.vue'

const status = ref<TableStatus>('not-loaded')
const rowCount = ref(0)


</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:status="status" v-model:row-count="rowCount" />
    <template #footer>
        <output aria-live="polite">
          {{ rowCount }} / {{ total }}건
          {{ isLoading(status) ? '(불러오는 중)' : isFailed(status) ? '(요청 실패)' : rowCount === total ? '(끝)' : '' }}
        </output>
      </template>
  </InternalExample>
</template>
