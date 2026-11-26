<script setup lang="ts">
import { ref } from "vue";

const portal = ref(true);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="portal" variant="outline" size="sm" label="페이지 포털 사용" />
    </template>
    <div class="permission-card">
      <UIPopover side="bottom" align="center">
        <UIPopoverTrigger as-child><UIButton variant="outline">편집 권한 확인</UIButton></UIPopoverTrigger>
        <UIPopoverPortal :disabled="!portal">
          <UIPopoverContent>
            <UIPopoverArrow />
            <UIPopoverTitle>편집 권한</UIPopoverTitle>
            <UIPopoverDescription>프로젝트 구성원만 배포 일정을 수정할 수 있습니다.</UIPopoverDescription>
            <UIPopoverClose as-child><UIButton size="sm" variant="outline">닫기</UIButton></UIPopoverClose>
          </UIPopoverContent>
        </UIPopoverPortal>
      </UIPopover>
    </div>
  </PlaygroundExample>
</template>

<style scoped>
.permission-card {
  contain: paint;
  padding: var(--ui-space-md);
  border: 1px dashed var(--ui-color-border);
  border-radius: var(--ui-control-radius);
}
</style>
