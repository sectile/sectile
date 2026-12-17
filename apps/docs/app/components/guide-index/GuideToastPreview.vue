<script setup lang="ts">
// The thumbnail shows the notice the representative example raises, already open.
const notices = [
  { id: 'saved', kind: 'success', title: '변경사항 저장 완료' },
] as const
</script>

<template>
  <UIToastProvider :initial-toasts="notices" :default-duration-ms="null" :hotkey="false" :dismiss-on-escape="false">
    <div class="guide-toast-preview">
      <UIToast v-for="notice in notices" :key="notice.id" :value="notice.id" />
    </div>
  </UIToastProvider>
</template>

<style scoped>
.guide-toast-preview {
  display: grid;
  gap: var(--opus-space-sm);
  inline-size: min(100%, 24rem);
}
</style>
