<script setup lang="ts">
const { dismissible = false } = defineProps<{ dismissible?: boolean }>()
</script>

<template>
  <UIPopover side="bottom" align="center" :close-on-escape="dismissible" :close-on-interact-outside="dismissible">
    <UIPopoverTrigger as-child><UIButton variant="outline">팝오버 열기</UIButton></UIPopoverTrigger>
    <UIPopoverPortal>
      <UIPopoverContent show-close close-label="팝오버 닫기">
        <UIPopoverArrow />
        <UIPopoverTitle>팝오버 본문</UIPopoverTitle>
        <WireframePlaceholder block size="sm" />
      </UIPopoverContent>
    </UIPopoverPortal>
  </UIPopover>
</template>
