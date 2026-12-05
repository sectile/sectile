<script setup lang="ts">
const closeOnOutside = defineModel<boolean>("closeOnOutside", { default: false });
</script>

<template>
  <UIPopover side="bottom" align="center" :close-on-interact-outside="closeOnOutside">
    <UIPopoverTrigger as-child><UIButton variant="outline">팝오버 열기</UIButton></UIPopoverTrigger>
    <UIPopoverPortal>
      <UIPopoverContent>
        <UIPopoverArrow />
        <UIPopoverTitle>팝오버 본문</UIPopoverTitle>
        <WireframePlaceholder block size="sm" />
        <UIPopoverClose as-child><UIButton size="sm" variant="ghost">닫기</UIButton></UIPopoverClose>
      </UIPopoverContent>
    </UIPopoverPortal>
  </UIPopover>
</template>
