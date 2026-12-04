<script setup lang="ts">
import { ref } from "vue";

const portal = defineModel<boolean>("portal", { default: true });

const archived = ref(false);
</script>

<template>
  <div class="project-card">
    <strong>웹사이트 개편</strong>
    <UIBadge>{{ archived ? "보관됨" : "활성" }}</UIBadge>
    <UIAlertDialog>
      <UIAlertDialogTrigger>{{ archived ? "보관 해제" : "보관" }}</UIAlertDialogTrigger>
      <UIAlertDialogPortal :disabled="!portal">
        <UIAlertDialogOverlay />
        <UIAlertDialogContent>
          <UIAlertDialogTitle>{{ archived ? "프로젝트를 보관 해제할까요?" : "프로젝트를 보관할까요?" }}</UIAlertDialogTitle>
          <UIAlertDialogDescription>
            {{ archived ? "프로젝트가 활성 목록으로 돌아갑니다." : "프로젝트를 보관함으로 옮깁니다." }}
          </UIAlertDialogDescription>
          <template #actions>
            <UIAlertDialogClose as-child><UIButton size="sm" variant="outline">취소</UIButton></UIAlertDialogClose>
            <UIAlertDialogClose as-child><UIButton size="sm" @click="archived = !archived">확인</UIButton></UIAlertDialogClose>
          </template>
        </UIAlertDialogContent>
      </UIAlertDialogPortal>
    </UIAlertDialog>
  </div>
</template>

<style scoped>
.project-card {
  contain: paint;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--ui-space-sm);
  padding: var(--ui-space-md);
  border: 1px dashed var(--ui-color-border);
  border-radius: var(--ui-control-radius);
}
</style>
