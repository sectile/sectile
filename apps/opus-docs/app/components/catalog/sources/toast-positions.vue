<script lang="ts">
export const positions = [
  { value: "top-start", label: "왼쪽 위" },
  { value: "top-center", label: "가운데 위" },
  { value: "top-end", label: "오른쪽 위" },
  { value: "bottom-start", label: "왼쪽 아래" },
  { value: "bottom-center", label: "가운데 아래" },
  { value: "bottom-end", label: "오른쪽 아래" },
] as const;
</script>

<script setup lang="ts">
import type { ToastProviderSlotProps } from "@connextable/ui";
import { computed } from "vue";

const selected = defineModel<string | null>("selected", { default: "bottom-end" });

const position = computed(() => positions.find(option => option.value === selected.value)?.value ?? "bottom-end");

let sequence = 0;

function showReviewNotice(toast: ToastProviderSlotProps["toast"]) {
  const number = ++sequence;
  toast({ id: `position-${number}`, title: `보고서 검토 요청 ${number}` });
}
</script>

<template>
  <UIToastProvider :hotkey="false" :max-visible="3" close-label="알림 닫기" v-slot="{ toasts, toast }">
    <UIButton @click="showReviewNotice(toast)">검토 알림 표시</UIButton>
    <UIToastPortal>
      <UIToastViewport :position="position" label="위치 비교 알림">
        <UIToast v-for="item in toasts" :key="item.id" :value="item.id">
          <UIToastTitle />
          <UIToastClose>닫기</UIToastClose>
        </UIToast>
      </UIToastViewport>
    </UIToastPortal>
  </UIToastProvider>
</template>
