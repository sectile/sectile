<script setup lang="ts">
import { defineComponentHandlers } from '@sectile/opus'
import { ref } from 'vue'

const { loadActivity } = defineProps<{ loadActivity: () => Promise<readonly string[]> }>()

const busy = ref(false)

const failed = ref(false)

const entries = ref<readonly string[]>(['배포 일정 공유', '검토 요청 접수'])

const refreshed = defineModel<boolean>('refreshed', { default: false })

const refreshHandlers = defineComponentHandlers('Button', {
  async click() {
    busy.value = true
    refreshed.value = false
    failed.value = false
    try {
      entries.value = await loadActivity()
      refreshed.value = true
    } catch (error) {
      // A cancelled request is not a failure the reader needs to see.
      if (error instanceof DOMException && error.name === 'AbortError') return
      failed.value = true
    } finally {
      busy.value = false
    }
  },
})
</script>

<template>
  <div>
    <div class="actions">
      <UIButton :disabled="busy" v-bind="refreshHandlers">새로 고침</UIButton>
      <div v-if="busy" class="status" role="status">
        <UISpinner variant="arc" /> 목록을 불러오는 중
      </div>
    </div>
    <p v-if="failed" role="alert">목록을 불러오지 못했습니다. 다시 새로 고쳐 주세요.</p>
    <ul :aria-busy="busy" aria-label="활동 목록">
      <li v-for="entry in entries" :key="entry">{{ entry }}</li>
    </ul>
  </div>
</template>

<style scoped>
.actions, .status {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--opus-space-sm);
}
</style>
