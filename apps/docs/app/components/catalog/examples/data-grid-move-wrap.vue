<script setup lang="ts">
import { ref } from 'vue'
import { createInternalPlaylistTracks, internalPlaylistColumns } from '~/data/internal-subjects'
import { createInternalFlatView } from '~/utils/internal-subject-resolver'
import Example from '../sources/data-grid-move-wrap.vue'

const { resolve, initialView, query } = createInternalFlatView(createInternalPlaylistTracks(), internalPlaylistColumns, { visible: ['title', 'artist', 'genre', 'bpm', 'plays'] })
const labels = new Map<string, string>(internalPlaylistColumns.map(column => [column.id, column.label]))

const wrap = ref(true)
const columnID = ref<string>()
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="wrap" label="행 끝에서 이어서 이동" size="sm" variant="outline" />
    </template>
    <Example v-model:column-id="columnID" :resolve :initial-view :query :wrap />
    <template #footer>
      <output aria-live="polite">{{ columnID ? `현재 열 ${labels.get(columnID)}` : '셀을 선택한 뒤 ←와 →로 행의 끝까지 이동해 보세요' }}</output>
    </template>
  </InternalExample>
</template>
