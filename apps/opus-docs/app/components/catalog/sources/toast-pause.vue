<script lang="ts">
import type { ToastProviderSlotProps } from "@connextable/ui";

type ExampleResult = { count: number; paused: boolean };
</script>

<script setup lang="ts">
import { defineComponent, watch } from "vue";

const result = defineModel<ExampleResult>("result");

let nextID = 0;

function showTimedNotice(toast: ToastProviderSlotProps["toast"]) {
  toast({
    id: `pause-${++nextID}`,
    title: "브라우저에서 떠나면 알림을 잠시 멈춥니다.",
  });
}

const ReportResult = defineComponent(
  (props: ExampleResult) => {
    watch(
      () => [props.count, props.paused] as const,
      ([count, paused]) => { result.value = { count, paused }; },
      { immediate: true },
    );
    return () => null;
  },
  { props: ["count","paused"] },
);
</script>

<template>
  <UIToastProvider :default-duration-ms="5000" :hotkey="false" close-label="알림 닫기" pause-on-window-blur v-slot="{ toasts, paused, toast }">
      <UIButton @click="showTimedNotice(toast)">5초 알림 표시</UIButton>
        <ReportResult :count="toasts.length" :paused="paused" />
      <UIToastViewport label="자동 닫힘 예제 알림">
        <UIToast v-for="item in toasts" :key="item.id" :value="item.id">
          <UIToastTitle />
          <UIToastClose>닫기</UIToastClose>
        </UIToast>
      </UIToastViewport>
    </UIToastProvider>
</template>
