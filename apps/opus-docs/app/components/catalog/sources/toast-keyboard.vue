<script setup lang="ts">
import type { ToastProviderSlotProps } from "@connextable/ui";
import { X } from "@lucide/vue";

const closeOnEscape = defineModel<boolean>("closeOnEscape", { default: true });

let nextID = 0;

function showReviewNotice(toast: ToastProviderSlotProps["toast"]) {
  toast({ id: `keyboard-${++nextID}`, title: "새 검토 요청이 도착했습니다" });
}
</script>

<template>
  <UIToastProvider :hotkey="['F9']" :dismiss-on-escape="closeOnEscape" :default-duration-ms="null"
    :max-visible="1" close-label="검토 알림 닫기" v-slot="{ toasts, toast }"
  >
    <UIButton @click="showReviewNotice(toast)">검토 알림 표시</UIButton>
    <UIToastViewport label="검토 알림">
      <UIToast v-for="item in toasts" :key="item.id" :value="item.id">
        <UIToastTitle />
        <UIToastClose><X aria-hidden="true" /></UIToastClose>
      </UIToast>
    </UIToastViewport>
  </UIToastProvider>
</template>
