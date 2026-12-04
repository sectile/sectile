<script setup lang="ts">
import ToastDemo from "../sources/toast-update.vue";

let firstRequest = true;
async function createReport(signal: AbortSignal) {
  await new Promise<void>(resolve => setTimeout(resolve, 900));
  signal.throwIfAborted();
  if (firstRequest) {
    firstRequest = false;
    throw new Error("보고서 서버 응답이 지연됐습니다.");
  }
  return [{ channel: "온라인", count: 96 }, { channel: "매장", count: 32 }];
}
</script>

<template>
  <ToastDemo :create-report="createReport" />
</template>
