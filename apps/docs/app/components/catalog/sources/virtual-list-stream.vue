<script lang="ts">
export interface PlayedTrack {
  readonly id: string
  readonly title: string
  readonly artist: string
}

/** `done` means the last page was shorter than a full page (or empty), so there is nothing left to ask for. */
export type StreamStatus = 'idle' | 'loading' | 'failed' | 'done'
</script>

<script setup lang="ts">
import { defineComponentHandlers, useActionBinding } from '@sectile/opus'
import { onMounted, onScopeDispose, shallowRef, useTemplateRef } from 'vue'

// `readTracks` answers the page that starts at `offset`; a page shorter than `pageSize` is the last one.
const { readTracks, pageSize = 40 } = defineProps<{
  readTracks: (offset: number, signal: AbortSignal) => Promise<readonly PlayedTrack[]>
  pageSize?: number
}>()

const tracks = shallowRef<readonly PlayedTrack[]>([])

const status = defineModel<StreamStatus>('status', { default: 'idle' })

const loaded = defineModel<number>('loaded', { default: 0 })

const list = useTemplateRef('list')

let request: AbortController | undefined

async function loadMore() {
  if (status.value === 'loading' || status.value === 'done') return
  const controller = new AbortController()
  request = controller
  status.value = 'loading'
  try {
    const page = await readTracks(tracks.value.length, controller.signal)
    // A page that arrives after a reload belongs to the history that was cleared.
    if (controller.signal.aborted) return
    tracks.value = [...tracks.value, ...page]
    loaded.value = tracks.value.length
    status.value = page.length < pageSize ? 'done' : 'idle'
  } catch {
    if (!controller.signal.aborted) status.value = 'failed'
  }
}

// Start the history over: drop the waiting page and the loaded tracks, then ask for the first page again.
function reload() {
  request?.abort()
  tracks.value = []
  loaded.value = 0
  status.value = 'idle'
  return loadMore()
}

onMounted(reload)

// Which button's request is on its way, so that button shows it as its own work.
const working = shallowRef<'retry' | 'reload'>()

async function run(kind: 'retry' | 'reload', work: () => Promise<void>) {
  working.value = kind
  try {
    await work()
  } finally {
    working.value = undefined
  }
}

// Both buttons stay in place and only become unavailable, so a focused button keeps focus while its request runs.
const retry = useActionBinding({
  pending: () => working.value === 'retry',
  canInvoke: () => status.value === 'failed',
  invoke: () => run('retry', loadMore),
})

const restart = useActionBinding({
  pending: () => working.value === 'reload',
  canInvoke: () => status.value === 'done',
  invoke: () => run('reload', reload),
})

onScopeDispose(() => request?.abort())

function showLoadedEnd() {
  const last = tracks.value.at(-1)
  if (last) list.value?.scrollToID(last.id, 'end')
}

const listHandlers = defineComponentHandlers('VirtualList', {
  planChange({ placements }) {
    const last = placements.findLast(item => item.visible)
    // Ask for the next page while the last four rows come into view; a failed page waits for the retry button.
    if (last && status.value === 'idle' && tracks.value.slice(-4).some(track => track.id === last.id)) void loadMore()
  },
})
</script>

<template>
  <UIVirtualList
    ref="list"
    :items="tracks"
    :get-i-d="track => track.id"
    :item-size="40"
    :initial-viewport="{ x: 0, y: 0, width: 724, height: 286 }"
    :aria-busy="status === 'loading'"
    aria-label="최근 재생한 곡"
    v-bind="listHandlers"
  >
    <template #item="{ value }">
      <span class="track">
        <strong class="track__title">{{ value.title }}</strong>
        <span class="track__artist">{{ value.artist }}</span>
      </span>
    </template>
    <template #empty>
      <p class="track__empty">
        {{ status === 'loading' ? '재생 기록을 불러오는 중입니다.' : status === 'failed' ? '재생 기록을 불러오지 못했습니다.' : '재생 기록이 없습니다.' }}
      </p>
    </template>
  </UIVirtualList>
  <div class="history-actions">
    <UIButton size="sm" variant="outline" :action="retry">다시 불러오기</UIButton>
    <UIButton size="sm" variant="outline" :action="restart">처음부터 다시 불러오기</UIButton>
    <UIButton size="sm" variant="outline" :disabled="!tracks.length" @click="showLoadedEnd">불러온 끝으로 이동</UIButton>
  </div>
</template>

<style scoped>
.track {
  display: flex;
  align-items: baseline;
  gap: var(--opus-space-sm);
  min-inline-size: 0;
}

.track__title {
  min-inline-size: 0;
  overflow: hidden;
  font-weight: 650;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.track__artist,
.track__empty {
  color: var(--opus-color-text-muted);
}

.track__artist {
  flex: none;
}

.history-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--opus-space-sm);
  margin-block-start: var(--opus-space-sm);
}
</style>
