<script setup lang="ts">
import { ref } from "vue";

const portal = ref(true);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="portal" variant="outline" size="sm" label="페이지 포털 사용" />
    </template>
    <div class="project-card">
      <UIAlertDialog>
        <UIAlertDialogTrigger>프로젝트 삭제</UIAlertDialogTrigger>
        <UIAlertDialogPortal :disabled="!portal">
          <UIAlertDialogOverlay />
          <UIAlertDialogContent>
            <UIAlertDialogTitle>프로젝트를 삭제할까요?</UIAlertDialogTitle>
            <UIAlertDialogDescription>
              프로젝트와 배포 기록이 영구적으로 삭제됩니다.
            </UIAlertDialogDescription>
            <template #actions>
              <UIAlertDialogClose as-child><UIButton size="sm" variant="outline">취소</UIButton></UIAlertDialogClose>
              <UIAlertDialogClose as-child><UIButton size="sm">프로젝트 삭제</UIButton></UIAlertDialogClose>
            </template>
          </UIAlertDialogContent>
        </UIAlertDialogPortal>
      </UIAlertDialog>
    </div>
  </PlaygroundExample>
</template>

<style scoped>
.project-card {
  contain: paint;
  padding: var(--ui-space-md);
  border: 1px dashed var(--ui-color-border);
  border-radius: var(--ui-control-radius);
}
</style>
