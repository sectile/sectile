<script setup lang="ts">
import { RefreshCw } from "@lucide/vue";
import { useActionBinding } from "@connextable/ui";
import { ref } from "vue";

const unread = defineModel<number>({ default: 3 });
const pending = ref(false);
const refresh = useActionBinding({
  pending,
  canInvoke: () => !pending.value,
  async invoke() {
    pending.value = true;
    try {
      await new Promise(resolve => setTimeout(resolve, 1200));
      unread.value += 1;
    } finally {
      pending.value = false;
    }
  },
});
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
  gap: var(--ui-space-sm);
}
</style>
