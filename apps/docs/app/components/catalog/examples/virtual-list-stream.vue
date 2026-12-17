<script setup lang="ts">
import { computed, ref } from 'vue'
import { createInternalPlaylistTracks } from '~/data/internal-subjects'
import { createInternalPreviewHarness } from '~/utils/internal-preview-harness'
import Example, { type PlayedTrack, type StreamStatus } from '../sources/virtual-list-stream.vue'

const pageSize = 40
const total = 480
const tracks = createInternalPlaylistTracks(total)

// The harness is the streaming service: it answers each page after its response time, fails it or finds none.
const harness = createInternalPreviewHarness<number, readonly PlayedTrack[]>(
  offset => tracks.slice(offset, offset + pageSize).map(({ id, title, artist }) => ({ id, title, artist })),
  { settings: { delayMs: 600 }, empty: () => [] },
)
const readTracks = (offset: number, signal: AbortSignal) => harness.read(offset, { signal })

const loaded = ref(0)
const status = ref<StreamStatus>('idle')

const summary = computed(() => {
  if (status.value === 'loading') return loaded.value ? `${loaded.value}곡을 불러왔고, 다음 곡을 불러오는 중입니다.` : '재생 기록을 불러오는 중입니다.'
  if (status.value === 'failed') return loaded.value ? '다음 곡을 불러오지 못했습니다. 다시 불러올 수 있습니다.' : '재생 기록을 불러오지 못했습니다. 다시 불러올 수 있습니다.'
  // The empty answer restarts the list (see the key below), so tracks only end here at the last page of the history.
  if (status.value === 'done') return loaded.value ? `재생 기록 ${loaded.value}곡을 끝까지 불러왔습니다.` : '재생 기록이 없습니다.'
  return `${total}곡 중 ${loaded.value}곡을 불러왔습니다.`
})
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <InternalPreviewControls :harness />
    </template>
    <!-- Switching the empty answer starts the history over, so its first request already answers empty. -->
    <Example :key="String(harness.settings.empty)" v-model:loaded="loaded" v-model:status="status"
      :read-tracks="readTracks" :page-size />
    <template #footer>
      <!-- Every scroll loads a page, so the summary stays silent and only a failure is announced. -->
      <output aria-live="off">{{ summary }}</output>
      <span role="status" class="stream-announcement">{{ status === 'failed' ? summary : '' }}</span>
    </template>
  </InternalExample>
</template>

<style scoped>
.stream-announcement {
  position: absolute;
  inline-size: 1px;
  block-size: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
</style>
