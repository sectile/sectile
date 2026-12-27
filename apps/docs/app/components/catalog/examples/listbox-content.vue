<script setup lang="ts">
import { ref } from 'vue'

const events = [
  { value: 'saved', label: '초안 저장', time: '09:41', user: '김서연' },
  { value: 'shared', label: '검토 요청 전송', time: '09:52', user: '이준호' },
  { value: 'published', label: '문서 게시', time: '10:20', user: '김서연' },
]
const selected = ref<string | null>('shared')
</script>

<template>
  <UIListbox v-model="selected" :options="events" label="문서 기록">
    <template #option="{ option }">
      <time class="document-log__time">{{ option.time }}</time>
      <span class="document-log__event">{{ option.label }}<small>{{ option.user }}</small></span>
    </template>
  </UIListbox>
</template>

<style scoped>
.document-log__time {
  color: var(--opus-color-text-muted);
  font-variant-numeric: tabular-nums;
}

.document-log__event {
  display: grid;
}
</style>
