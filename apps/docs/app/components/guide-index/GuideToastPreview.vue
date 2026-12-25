<script setup lang="ts">
// The thumbnail shows the notice the representative example raises, already open.
const notices = [
  { id: 'saved', kind: 'success', title: '변경사항 저장 완료' },
] as const
</script>

<template>
  <UIToastProvider :default-toasts="notices" :default-duration-ms="null" :hotkey="false" :close-on-escape="false">
    <UIToastViewport class="guide-toast-preview">
      <UIToast v-for="notice in notices" :key="notice.id" :value="notice.id" />
    </UIToastViewport>
  </UIToastProvider>
</template>

<style scoped>
/* A thumbnail has no screen edge, so the notice stays where the thumbnail puts it. */
.guide-toast-preview {
  position: static;
  inline-size: min(100%, 24rem);
  block-size: auto;
}
.guide-toast-preview :deep([data-part="root"]) { position: static; }
</style>
