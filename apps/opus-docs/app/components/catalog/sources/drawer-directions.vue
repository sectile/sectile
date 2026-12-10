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
    <UIDrawerTrigger>선택한 방향으로 열기</UIDrawerTrigger>
    <UIDrawerPortal>
      <UIDrawerOverlay />
      <UIDrawerContent>
        <UIDrawerTitle>방향을 지정한 드로어</UIDrawerTitle>
        <UIDrawerDescription>패널이 어느 가장자리에 표시되는지 확인합니다.</UIDrawerDescription>
        <WireframePlaceholder block size="lg" />
      </UIDrawerContent>
    </UIDrawerPortal>
  </UIDrawer>
</template>
