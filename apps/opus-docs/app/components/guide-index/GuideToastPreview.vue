<script setup lang="ts">
const notices = [
  { id: "saved", kind: "success", title: "변경사항 저장 완료", description: "새 버전이 변경 내역에 추가됐습니다." },
  { id: "upload", kind: "error", title: "첨부 파일을 저장하지 못했습니다", description: "파일 크기가 25 MB를 초과합니다." },
] as const;
</script>

<template>
  <UIToastProvider :initial-toasts="notices" :default-duration-ms="null" :hotkey="false" :dismiss-on-escape="false">
    <UIToastViewport class="guide-toast-preview" label="작업 알림">
      <UIToast v-for="notice in notices" :key="notice.id" :value="notice.id" />
    </UIToastViewport>
  </UIToastProvider>
</template>

<style scoped>
.guide-toast-preview {
  position: relative;
  inset: auto;
  display: grid;
  gap: var(--ui-space-sm);
  inline-size: min(100%, 24rem);
  block-size: auto;
}

.guide-toast-preview :deep([data-scope="toast"][data-part="root"]) {
  position: relative;
  inset: auto;
  transform: none;
}
</style>
