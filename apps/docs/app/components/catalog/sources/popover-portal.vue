<script setup lang="ts">
const portal = defineModel<boolean>('portal', { default: true })
</script>

<template>
  <div class="portal-boundary">
    <UIPopover side="bottom" align="center">
      <UIPopoverTrigger as-child><UIButton variant="outline">팝오버 열기</UIButton></UIPopoverTrigger>
      <UIPopoverPortal :disabled="!portal">
        <UIPopoverContent>
          <UIPopoverArrow />
          <UIPopoverTitle>포털 배치</UIPopoverTitle>
          <WireframePlaceholder block size="sm" />
          <template #actions>
            <UIPopoverClose as-child><UIButton size="sm" variant="outline">닫기</UIButton></UIPopoverClose>
          </template>
        </UIPopoverContent>
      </UIPopoverPortal>
    </UIPopover>
  </div>
</template>

<style scoped>
.portal-boundary {
  contain: paint;
  padding: var(--opus-space-md);
  border: 1px dashed var(--opus-color-border);
  border-radius: var(--opus-control-radius);
}
</style>
