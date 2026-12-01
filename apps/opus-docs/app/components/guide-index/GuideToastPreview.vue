<script setup lang="ts">
const notice = { id: "saved", kind: "success", title: "변경사항 저장 완료" } as const;
</script>

<template>
  <UIToastProvider :initial-toasts="[notice]" :default-duration-ms="null" :hotkey="false" :dismiss-on-escape="false">
    <UIToastViewport class="guide-toast-preview" label="저장 알림">
      <UIToast :value="notice.id" />
    </UIToastViewport>
  </UIToastProvider>
</template>

<style scoped>
.guide-toast-preview {
  position: relative;
  inset: auto;
}
</style>
