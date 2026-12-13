<script setup lang="ts">
import { ref } from 'vue'
import type { TabularTransferOutcome } from '@sectile/opus'
import { createInternalPlaylistTracks } from '~/data/internal-subjects'
import { internalPlaylistGenres } from '~/data/internal-subject-playlist'
import Example from '../sources/data-grid-local-data.vue'

const tracks = createInternalPlaylistTracks().map(({ id, title, artist, genre, bpm, releasedOn, plays }) => ({ id, title, artist, genre, bpm, releasedOn, plays }))
const scopes = { 'view': '지금 보이는 행', 'selection': '선택한 행', 'all-matching': '조건에 맞는 모든 행' } as const

const outcome = ref<TabularTransferOutcome>()

function describe(value: TabularTransferOutcome | undefined) {
  if (!value) return '내보내기 메뉴나 복사 버튼을 눌러 보세요'
  if (value.kind === 'export') return value.ok ? `${scopes[value.scope]} ${value.rowCount}행을 ${value.fileName}로 내보냈습니다` : '내보내지 못했습니다'
  if (value.ok) return `${value.rowCount}행 ${value.columnCount}열을 복사했습니다`
  return value.reason === 'no-cell' ? '복사할 칸을 먼저 고르세요' : '복사하지 못했습니다'
}
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example v-model:outcome="outcome" :tracks :genres="internalPlaylistGenres" />
    <template #footer>
      <output aria-live="polite">{{ describe(outcome) }}</output>
    </template>
  </InternalExample>
</template>
