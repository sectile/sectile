<script setup lang="ts">
import type { ToastProviderSlotProps } from "@connextable/ui";

let nextID = 0;

function showTimedNotice(toast: ToastProviderSlotProps["toast"]) {
  toast({
    id: `pause-${++nextID}`,
    title: "브라우저에서 떠나면 알림을 잠시 멈춥니다.",
  });
}
</script>

<template>
  <UIToastProvider :default-duration-ms="5000" :hotkey="false" close-label="알림 닫기" pause-on-window-blur v-slot="{ toasts, paused, toast }">
    <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
      <UIButton @click="showTimedNotice(toast)">5초 알림 표시</UIButton>
      <template #footer>
        <output><template v-if="toasts.length">{{ paused ? "자동 닫힘 일시 정지" : "자동 닫힘 진행 중" }}</template></output>
      </template>
    </PlaygroundExample>
    <UIToastViewport label="자동 닫힘 예제 알림">
      <UIToast v-for="item in toasts" :key="item.id" :value="item.id">
        <UIToastTitle />
        <UIToastClose>닫기</UIToastClose>
      </UIToast>
    </UIToastViewport>
  </UIToastProvider>
</template>
