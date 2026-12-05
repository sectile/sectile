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
    <UIPopoverTrigger as-child><UIButton variant="outline">팝오버 열기</UIButton></UIPopoverTrigger>
    <UIPopoverPortal>
      <UIPopoverContent>
        <UIPopoverArrow />
        <UIPopoverTitle>방향과 화살표</UIPopoverTitle>
        <UIPopoverDescription>화살표가 여는 버튼을 가리킵니다.</UIPopoverDescription>
        <WireframePlaceholder block size="sm" />
      </UIPopoverContent>
    </UIPopoverPortal>
  </UIPopover>
</template>
