<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui";
import { ref } from "vue";

const open = ref(false);

const pending = ref(false);

const reviewed = ref(false);

const confirmHandlers = defineComponentHandlers("Button", {
  async click() {
    if (pending.value) return;
    pending.value = true;
    try {
      await new Promise<void>(resolve => setTimeout(resolve, 700));
      reviewed.value = true;
      open.value = false;
    } finally {
      pending.value = false;
    }
  },
});
</script>

<template>
  <div class="review-row">
    <strong>릴리스 문서</strong>
    <UIBadge :tone="reviewed ? 'success' : 'neutral'">{{ reviewed ? "검토 완료" : "검토 대기" }}</UIBadge>
    <UIAlertDialog v-model:open="open" :close-on-escape="!pending">
      <UIAlertDialogTrigger :disabled="reviewed">검토 완료 처리</UIAlertDialogTrigger>
      <UIAlertDialogOverlay />
      <UIAlertDialogContent>
        <UIAlertDialogTitle>검토를 완료할까요?</UIAlertDialogTitle>
        <UIAlertDialogDescription>이 항목을 검토 완료 상태로 표시합니다.</UIAlertDialogDescription>
        <template #footer-leading><span role="status">{{ pending ? '저장 중' : '' }}</span></template>
        <template #actions>
          <UIAlertDialogClose as-child><UIButton size="sm" variant="outline" :disabled="pending">취소</UIButton></UIAlertDialogClose>
          <UIButton size="sm" :loading="pending" :disabled="pending" v-bind="confirmHandlers">완료 처리</UIButton>
        </template>
      </UIAlertDialogContent>
    </UIAlertDialog>
  </div>
</template>

<style scoped>
.review-row { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-sm); }
</style>
