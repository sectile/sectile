<script setup lang="ts">
import { ref } from 'vue'
import Example from '../sources/data-grid-details.vue'

const titles: Readonly<Record<string, string>> = { 'track-0001': '늦가을의 노래', 'track-0002': '우리가 걷던 거리', 'track-0003': '새벽 두 시의 골목' }
const queued = ref<readonly string[]>([])
</script>

<template>
  <InternalExample v-bind="$attrs as { id: string; title: string }">
    <Example @queue="id => { if (!queued.includes(id)) queued = [...queued, id] }" />
    <template #footer>
      <output aria-live="polite">{{ queued.length ? `다음에 재생할 곡: ${queued.map(id => titles[id]).join(', ')}` : '아직 대기열에 담은 곡이 없습니다.' }}</output>
    </template>
  </InternalExample>
</template>
