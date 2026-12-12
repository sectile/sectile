<script setup lang="ts">
import { ref } from 'vue'
import Example, { statusLabels, type ReplyMode, type TableStatus } from '../sources/data-table-states.vue'

const mode = ref<ReplyMode>('ok')
const status = ref<TableStatus>('not-loaded')
const error = ref('')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:mode="mode" v-model:status="status" v-model:error="error" />
    <template #footer>
      <output data-example-status :data-status="status">
        {{ statusLabels[status] }}<template v-if="error && (status === 'error-initial' || status === 'error-refetch')"> ({{ error }})</template>
      </output>
    </template>
  </InternalExample>
</template>
