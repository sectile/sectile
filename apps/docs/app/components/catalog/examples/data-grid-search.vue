<script setup lang="ts">
import { ref } from 'vue'
import { createInternalPlaylistTracks, internalPlaylistColumns } from '~/data/internal-subjects'
import { createInternalFlatView } from '~/utils/internal-subject-resolver'
import Example from '../sources/data-grid-search.vue'

const tracks = createInternalPlaylistTracks()
const { resolve, initialView, query } = createInternalFlatView(tracks, internalPlaylistColumns, { visible: ['title', 'artist', 'genre'] })

const search = ref('')
const enabled = ref(true)
const matching = ref<number>()
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UIInput v-model="search" type="search" label="곡 검색" size="sm" placeholder="곡명이나 아티스트" />
      <UISwitch v-model="enabled" label="검색 적용" size="sm" variant="outline" />
    </template>
    <Example v-model:matching="matching" :resolve :initial-view :query :search :enabled />
    <template #footer>
      <output aria-live="polite">{{ matching === undefined ? '' : search.trim() && enabled ? `${tracks.length}곡 중 ${matching}곡이 검색어와 맞습니다` : `${tracks.length}곡 모두 표시합니다` }}</output>
    </template>
  </InternalExample>
</template>
