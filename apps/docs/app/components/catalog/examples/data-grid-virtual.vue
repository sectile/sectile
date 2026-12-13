<script setup lang="ts">
import { ref } from 'vue'
import { createInternalPreviewHarness, type InternalPreviewTabularRequest } from '~/utils/internal-preview-harness'
import { internalEmptyView } from '~/utils/internal-subject-resolver'
import { internalTabularStatusLabels, type InternalTabularStatus } from '~/utils/internal-tabular-status'
import Example, { columns, headers, months, number, total } from '../sources/data-grid-virtual.vue'

const genres = ['발라드', '인디', '힙합', 'R&B', '록', '재즈', '일렉트로닉', '어쿠스틱', '시티팝']
const heads = ['새벽 두 시의', '여름밤의', '네가 없는', '우리가 걷던', '조용히 켜진', '비 오는 날의', '늦가을의', '마지막 계절의', '오래된 필름 속', '낯선 도시의']
const tails = ['골목', '노래', '불빛', '편지', '바다', '라디오', '정류장', '기억', '하늘', '안부', '산책', '거리', '속삭임', '밤하늘']

// Saved titles; the rest of the 100,000 tracks are made when a block is requested.
const titles = new Map<string, string>()

// The harness is the playlist service: it answers a block of tracks after its response time, fails or finds none.
const harness = createInternalPreviewHarness((request: InternalPreviewTabularRequest) => {
  const { start, count } = request.access.kind === 'window' ? request.access : { start: 0, count: 100 }
  const rows = Array.from({ length: Math.max(0, Math.min(count, total - start)) }, (_, offset) => {
    const index = start + offset
    const cells: Record<string, string | number> = {
      code: `TR-${String(index + 1).padStart(6, '0')}`,
      genre: genres[Math.floor(index / 7) % genres.length]!,
      title: titles.get(String(index)) ?? `${heads[index % heads.length]} ${tails[Math.floor(index / heads.length) % tails.length]}`,
    }
    let sum = 0
    for (let month = 0; month < months.length; month += 1) {
      const value = ((index + 1) * (month + 3)) % 997
      cells[months[month]!] = value
      sum += value
    }
    cells['sum'] = sum
    return { kind: 'leaf' as const, id: String(index), cells }
  })
  return {
    ...request, rows, viewRevision: request.requestID,
    matchingLeafCount: { kind: 'known' as const, value: total },
    visibleRowCount: { kind: 'known' as const, value: total },
    columnSchema: { revision: request.columnSchemaRevision, columns, headers },
    removedRowIDs: [],
  }
}, { settings: { delayMs: 600 }, empty: internalEmptyView })

function save(rowID: string, title: string) {
  titles.set(rowID, title)
}

const rowCount = ref(0)
const position = ref(0)
const status = ref<InternalTabularStatus>('not-loaded')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISlider label="스크롤 위치" size="sm" min="0" max="100" step="1" :model-value="String(position)" @update:model-value="value => { position = Number(value) }" />
      <InternalPreviewControls :harness />
    </template>
    <Example v-model:row-count="rowCount" v-model:position="position" v-model:status="status" :source="harness.read" :save />
    <template #footer>
      <output aria-live="polite">총 {{ number.format(total) }}행 중 {{ rowCount }}개 항목 렌더링, 스크롤 위치 {{ position }}%. {{ internalTabularStatusLabels[status] }}</output>
    </template>
  </InternalExample>
</template>
