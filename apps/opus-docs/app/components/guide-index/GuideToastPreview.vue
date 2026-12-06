<script setup lang="ts">
import { CircleAlert } from "@lucide/vue";

const notices = [
  { id: "saved", kind: "success", title: "변경사항을 저장했습니다." },
  { id: "upload", kind: "error", title: "파일 크기가 25 MB를 초과합니다." },
] as const;
</script>

<template>
  <UIToastProvider :initial-toasts="notices" :default-duration-ms="null" :hotkey="false" :dismiss-on-escape="false">
    <div class="guide-toast-preview">
      <UIToast v-for="notice in notices" :key="notice.id" :value="notice.id"
        :icon="notice.kind === 'error' ? CircleAlert : undefined" />
    </div>
  </UIToastProvider>
</template>

<style scoped>
.guide-toast-preview {
  display: grid;
  gap: var(--ui-space-sm);
  inline-size: min(100%, 24rem);
}
</style>
