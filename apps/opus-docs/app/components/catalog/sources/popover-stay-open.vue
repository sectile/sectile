<script setup lang="ts">
const dismissible = defineModel<boolean>("dismissible", { default: false });
</script>

<template>
  <UIPopover side="bottom" align="center" :dismissible="dismissible">
    <UIPopoverTrigger as-child><UIButton variant="outline">팝오버 열기</UIButton></UIPopoverTrigger>
    <UIPopoverPortal>
      <UIPopoverContent close-button close-label="팝오버 닫기">
        <UIPopoverArrow />
        <UIPopoverTitle>팝오버 본문</UIPopoverTitle>
        <WireframePlaceholder block size="sm" />
      </UIPopoverContent>
    </UIPopoverPortal>
  </UIPopover>
</template>
