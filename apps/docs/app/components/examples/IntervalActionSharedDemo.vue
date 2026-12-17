<script setup lang="ts">
import { RefreshCw } from '@lucide/vue'
import { useActionBinding } from '@sectile/opus'
import { ref } from 'vue'

const { countUnread } = defineProps<{ countUnread: () => Promise<number> }>()

const unread = defineModel<number>({ default: 3 })
const pending = ref(false)
const refresh = useActionBinding({
  pending,
  canInvoke: () => !pending.value,
  async invoke() {
    pending.value = true
    try {
      unread.value = await countUnread()
    } finally {
      pending.value = false
    }
  },
})
</script>

<template>
  <div class="notification-toolbar">
    <UIIntervalActionButton label="알림 자동 조회" :icon="RefreshCw" :interval="10" :action="refresh" variant="ghost" />
    <UIButton :action="refresh" variant="outline">알림 지금 조회</UIButton>
  </div>
</template>

<style scoped>
.notification-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--opus-space-sm);
}
</style>
