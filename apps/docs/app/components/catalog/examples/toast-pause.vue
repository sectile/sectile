<script setup lang="ts">
let nextID = 0

function timedNotice() {
  return { id: `pause-${++nextID}`, title: '브라우저에서 떠나면 알림을 잠시 멈춥니다' }
}
</script>

<template>
  <UIToastProvider :default-duration-ms="5000" :hotkey="false" close-label="알림 닫기" pause-on-window-blur
    v-slot="{ toasts, paused, toast }">
    <UIButton @click="toast(timedNotice())">5초 알림 표시</UIButton>
    <UIToastViewport label="자동 닫힘 예제 알림">
      <UIToast v-for="item in toasts" :key="item.id" :value="item.id">
        <div>
          <UIToastTitle />
          <!-- The viewport announces the notice, so the countdown stays out of the announcement. -->
          <span class="toast-countdown" aria-hidden="true">{{ paused ? '자동 닫힘 일시 정지' : '자동 닫힘 진행 중' }}</span>
        </div>
        <UIToastClose>닫기</UIToastClose>
      </UIToast>
    </UIToastViewport>
  </UIToastProvider>
</template>

<style scoped>
.toast-countdown {
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-caption);
}
</style>
