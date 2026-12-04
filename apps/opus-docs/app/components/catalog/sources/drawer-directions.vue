<script lang="ts">
export const directions = [
  { value: "left", label: "왼쪽" },
  { value: "right", label: "오른쪽" },
  { value: "top", label: "위" },
  { value: "bottom", label: "아래" },
] as const;
</script>

<script setup lang="ts">
import { computed } from "vue";

const selected = defineModel<string | null>("selected", { default: "right" });

const side = computed(() => directions.find(direction => direction.value === selected.value)?.value ?? "right");
</script>

<template>
  <UIDrawer :side="side" :swipe-to-dismiss="false">
    <UIDrawerTrigger>보고서 요약 열기</UIDrawerTrigger>
    <UIDrawerPortal>
      <UIDrawerOverlay />
      <UIDrawerContent>
        <UIDrawerTitle>11월 정산 보고서</UIDrawerTitle>
        <UIDrawerDescription>온라인 스토어의 지급 완료 거래는 148건입니다. 환불 금액을 검토 중인 2건은 다음 정산에 반영합니다.</UIDrawerDescription>
      </UIDrawerContent>
    </UIDrawerPortal>
  </UIDrawer>
</template>
