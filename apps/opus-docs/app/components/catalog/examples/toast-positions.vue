<script setup lang="ts">
import { computed, ref } from "vue";

const positions = [
  { value: "top-start", label: "왼쪽 위" },
  { value: "top-center", label: "가운데 위" },
  { value: "top-end", label: "오른쪽 위" },
  { value: "bottom-start", label: "왼쪽 아래" },
  { value: "bottom-center", label: "가운데 아래" },
  { value: "bottom-end", label: "오른쪽 아래" },
] as const;
const selected = ref<string | null>("bottom-end");
const position = computed(() => positions.find(option => option.value === selected.value)?.value ?? "bottom-end");
let sequence = 0;
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <PlaygroundExampleControl v-slot="{ labelId }" label="화면 위치">
        <UISelect v-model="selected" :options="positions" size="sm" :aria-labelledby="labelId" />
      </PlaygroundExampleControl>
    </template>
    <UIToastProvider :hotkey="false" :max-visible="3" close-label="알림 닫기" v-slot="{ toasts, toast }">
      <UIButton @click="toast({ id: `position-${++sequence}`, title: `보고서 검토 요청 ${sequence}` })">검토 알림 표시</UIButton>
      <UIToastPortal>
        <UIToastViewport :position="position" label="위치 비교 알림">
          <UIToast v-for="item in toasts" :key="item.id" :value="item.id">
            <UIToastTitle />
            <UIToastClose>닫기</UIToastClose>
          </UIToast>
        </UIToastViewport>
      </UIToastPortal>
    </UIToastProvider>
  </PlaygroundExample>
</template>
