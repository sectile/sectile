<script setup lang="ts">
import { ref } from 'vue'
import { createInternalPlaylistTracks, internalPlaylistColumns } from '~/data/internal-subjects'
import { createInternalFlatView } from '~/utils/internal-subject-resolver'
import Example from '../sources/data-grid-merged-cells.vue'

// Three genres with three tracks each, listed together so equal genres sit in adjacent rows.
// The artist of one track is not known yet, so that track's title spans two columns.
const picked = ['어쿠스틱', '재즈', '시티팝'].flatMap(genre => createInternalPlaylistTracks().filter(track => track.genre === genre).slice(0, 3))
const tracks = picked.map((track, index) => index === 7 ? { ...track, artist: null } : track)
const columns = ['genre', 'title', 'artist', 'durationSeconds'].map(id => internalPlaylistColumns.find(column => column.id === id)!)

const { resolve, initialView, query } = createInternalFlatView(tracks, columns, {
  overrides: {
    genre: { size: 104, rowSpan: { kind: 'equal-adjacent' } },
    title: { grow: 1, minSize: 180, colSpan: { kind: 'policy', policy: 'wide' } },
    artist: { size: 140 },
    durationSeconds: { size: 88 },
  },
})

const semantics = ref<'visual' | 'merged'>('visual')
const options = [
  { value: 'visual', label: '시각 병합' },
  { value: 'merged', label: '의미 병합' },
]
const notes = {
  visual: '시각 병합: 가려진 셀도 접근성 트리에 남깁니다',
  merged: '의미 병합: 가려진 셀을 빼고 aria-rowspan과 aria-colspan으로 안내합니다',
}
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalExampleControl v-slot="{ labelID }" label="접근성 트리">
        <UISelect v-model="semantics" :options size="sm" :aria-labelledby="labelID" />
      </InternalExampleControl>
    </template>
    <Example :key="semantics" :resolve :initial-view :query :semantics />
    <template #footer>
      <output aria-live="polite">{{ notes[semantics] }}</output>
    </template>
  </InternalExample>
</template>
