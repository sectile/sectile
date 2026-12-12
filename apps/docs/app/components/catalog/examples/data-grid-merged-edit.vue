<script setup lang="ts">
import { ref } from 'vue'
import { createInternalPlaylistTracks, internalPlaylistColumns } from '~/data/internal-subjects'
import { createInternalEditableView } from '~/utils/internal-subject-resolver'
import Example from '../sources/data-grid-merged-edit.vue'

// Three genres with three tracks each, listed together so equal genres sit in adjacent rows.
// The artist of one track is not known yet, so that track's title spans two columns.
const picked = ['어쿠스틱', '재즈', '시티팝'].flatMap(genre => createInternalPlaylistTracks().filter(track => track.genre === genre).slice(0, 3))
const tracks = picked.map((track, index) => index === 7 ? { ...track, artist: null } : track)
const columns = ['genre', 'title', 'artist'].map(id => internalPlaylistColumns.find(column => column.id === id)!)

const { resolve, initialView, query, harness, commit } = createInternalEditableView(tracks, columns, {
  overrides: {
    genre: { size: 104, capabilities: [], rowSpan: { kind: 'equal-adjacent' } },
    title: { grow: 1, minSize: 180, capabilities: ['edit'], colSpan: { kind: 'policy', policy: 'wide' } },
    artist: { size: 140, capabilities: ['edit'] },
  },
})
const message = ref('곡명이나 아티스트 셀에서 Enter를 눌러 보세요.')
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalPreviewControls :harness />
    </template>
    <Example v-model:message="message" :resolve :initial-view :query :commit />
    <template #footer>
      <output aria-live="polite">{{ message }}</output>
    </template>
  </InternalExample>
</template>
