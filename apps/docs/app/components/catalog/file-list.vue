<script setup lang="ts">
import { ref } from 'vue'
import { fileListFiles } from '~/data/file-list-files'
import FileListExample from './sources/file-list.vue'

const layouts = [{ value: 'list', label: '목록' }, { value: 'grid', label: '갤러리' }]
const layout = ref<'list' | 'grid'>('list')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalExampleControl v-slot="{ labelID }" label="보기">
        <UISelect :model-value="layout" :options="layouts" size="sm" :aria-labelledby="labelID"
          @update:model-value="layout = $event === 'grid' ? 'grid' : 'list'" />
      </InternalExampleControl>
    </template>
    <FileListExample :items="fileListFiles" :layout="layout" />
  </InternalExample>
</template>
