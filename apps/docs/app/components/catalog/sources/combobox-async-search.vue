<script setup lang="ts">
import { createTextMatcher } from '@sectile/opus'
import { ref, shallowRef, watch } from 'vue'

// The service answers with candidate cities; the example matches them the way the combobox does.
const { loadCities } = defineProps<{
  loadCities: (query: string, context: { signal: AbortSignal }) => Promise<readonly string[]>
}>()

const status = defineModel<'loading' | 'ready' | 'empty' | 'failed'>('status', { default: 'loading' })

const query = ref('')
const options = shallowRef<{ value: string; label: string }[]>([])

// A newer query aborts the request still waiting, so only the last answer is shown.
watch(query, async (value, _, onCleanup) => {
  const controller = new AbortController()
  onCleanup(() => controller.abort())
  status.value = 'loading'
  try {
    const cities = await loadCities(value, { signal: controller.signal })
    const matcher = createTextMatcher(value)
    options.value = cities.filter(name => matcher.test(name)).map(name => ({ value: name, label: name }))
    status.value = options.value.length ? 'ready' : 'empty'
  } catch {
    if (controller.signal.aborted) return
    options.value = []
    status.value = 'failed'
  }
}, { immediate: true })
</script>

<template>
  <UICombobox
    v-model:input-value="query"
    :options="status === 'ready' ? options : []"
    :matches="false"
    label="도시 검색"
    placeholder="도시 입력"
    :empty-label="status === 'loading' ? '도시를 찾는 중' : status === 'failed' ? '도시를 불러오지 못했습니다.' : '일치하는 도시가 없습니다.'"
  />
</template>
