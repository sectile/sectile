<script lang="ts">
export const durations = [
  { value: "short", label: "2초", durationMs: 2000 },
  { value: "long", label: "8초", durationMs: 8000 },
  { value: "manual", label: "직접 닫기", durationMs: null },
] as const;
</script>

<script setup lang="ts">
import type { ToastProviderSlotProps } from "@connextable/ui";
import { computed } from "vue";

const selected = defineModel<string | null>("selected", { default: "short" });

const duration = computed(() => durations.find(option => option.value === selected.value) ?? durations[0]);

let sequence = 0;

function showSavedNotice(toast: ToastProviderSlotProps["toast"]) {
  toast({
    id: `duration-${++sequence}`,
    title: "변경사항을 저장했습니다",
    durationMs: duration.value.durationMs,
  });
}
</script>

<template>
  <UIToastProvider :hotkey="false" :max-visible="1" close-label="알림 닫기" v-slot="{ toasts, toast }">
    <UIButton @click="showSavedNotice(toast)">저장 알림 표시</UIButton>
    <UIToastViewport label="표시 시간 비교 알림">
      <UIToast v-for="item in toasts" :key="item.id" :value="item.id">
        <UIToastTitle />
        <UIToastClose>닫기</UIToastClose>
      </UIToast>
    </UIToastViewport>
  </UIToastProvider>
</template>
