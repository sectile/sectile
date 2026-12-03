<script setup lang="ts">
import type { ToastProviderSlotProps } from "@connextable/ui";
import { X } from "@lucide/vue";
import { ref } from "vue";

const closeOnEscape = ref(true);
let nextID = 0;

function showReviewNotice(toast: ToastProviderSlotProps["toast"]) {
  toast({ id: `keyboard-${++nextID}`, title: "새 검토 요청이 도착했습니다" });
}
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="closeOnEscape" variant="outline" size="sm">
        <template #label><kbd>Escape</kbd>로 닫기</template>
      </UISwitch>
    </template>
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
  </PlaygroundExample>
</template>
