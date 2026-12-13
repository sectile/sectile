<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'

type Status = 'idle' | 'loading' | 'ready' | 'empty' | 'failed'

const props = defineProps<{
  find: (query: string, context: { signal: AbortSignal }) => Promise<readonly string[]>
}>()

const status = defineModel<Status>('status', { default: 'idle' })

const reason = defineModel<string>('reason', { default: '' })

const query = ref('')

const stations = ref<readonly string[]>([])

let pending: AbortController | undefined

// A newer search aborts the one still waiting, so an old answer never replaces a newer one.
async function search({ query: text, reason: why }: { query: string; reason: string }) {
  pending?.abort()
  reason.value = why
  const trimmed = text.trim()
  if (!trimmed) {
    stations.value = []
    status.value = 'idle'
    return
  }
  const current = new AbortController()
  pending = current
  status.value = 'loading'
  try {
    const found = await props.find(trimmed, { signal: current.signal })
    stations.value = found
    status.value = found.length ? 'ready' : 'empty'
  } catch {
    if (current.signal.aborted) return
    stations.value = []
    status.value = 'failed'
  }
}

onBeforeUnmount(() => pending?.abort())
</script>

<template>
  <div class="station-search">
    <UISearchField
      v-model="query"
      label="역 검색"
      placeholder="역 이름"
      :debounce="300"
      :loading="status === 'loading'"
      @search="search"
    />
    <div role="region" aria-label="검색 결과" :aria-busy="status === 'loading'">
      <p v-if="status === 'idle'" class="station-search__note">역 이름을 입력하면 잠시 뒤 찾아 줍니다.</p>
      <p v-else-if="status === 'empty'" class="station-search__note">일치하는 역이 없습니다.</p>
      <p v-else-if="status === 'failed'" class="station-search__note" role="alert">역을 찾지 못했습니다. 다시 입력해 보세요.</p>
      <ul v-else-if="status === 'ready'" class="station-search__list">
        <li v-for="station in stations" :key="station">{{ station }}</li>
      </ul>
    </div>
  </div>
</template>

<style scoped>
.station-search {
  display: grid;
  gap: var(--opus-space-sm);
}

.station-search__note {
  margin: 0;
  color: var(--opus-color-text-muted);
}

.station-search__list {
  display: grid;
  gap: var(--opus-space-xs);
  margin: 0;
  padding: 0;
  list-style: none;
}
</style>
