<script lang="ts">
export const placements = [
  { value: "top", label: "위" },
  { value: "right", label: "오른쪽" },
  { value: "bottom", label: "아래" },
  { value: "left", label: "왼쪽" },
] as const;
</script>

<script setup lang="ts">
import { computed } from "vue";

const selected = defineModel<string | null>("selected", { default: "bottom" });

const side = computed(() => placements.find(placement => placement.value === selected.value)?.value ?? "bottom");
</script>

<template>
  <UIPopover :side="side" :side-offset="10">
    <UIPopoverTrigger as-child><UIButton variant="outline">공유 범위 확인</UIButton></UIPopoverTrigger>
    <UIPopoverPortal>
      <UIPopoverContent>
        <UIPopoverArrow />
        <UIPopoverTitle>보고서 공유 범위</UIPopoverTitle>
        <UIPopoverDescription>정산팀 구성원만 보고서를 볼 수 있습니다.</UIPopoverDescription>
      </UIPopoverContent>
    </UIPopoverPortal>
  </UIPopover>
</template>
