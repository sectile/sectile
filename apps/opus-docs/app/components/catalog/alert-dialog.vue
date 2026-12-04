<script setup lang="ts">
import { ref } from "vue";

const archived = ref(false);

function changeArchiveState(close: () => void) {
  archived.value = !archived.value;
  close();
}
</script>

<template>
  <div class="document-row">
    <strong>주간 회의록</strong>
    <UIBadge>{{ archived ? "보관됨" : "활성" }}</UIBadge>
    <UIAlertDialog
      :trigger-label="archived ? '보관 해제' : '보관'"
      :title="archived ? '회의록을 보관 해제할까요?' : '회의록을 보관할까요?'"
      :description="archived ? '회의록이 활성 목록으로 돌아갑니다.' : '회의록을 보관함으로 옮깁니다.'"
    >
      <template #actions="{ close }">
        <UIButton size="sm" variant="outline" @click="close">취소</UIButton>
        <UIButton size="sm" @click="changeArchiveState(close)">확인</UIButton>
      </template>
    </UIAlertDialog>
  </div>
</template>

<style scoped>
.document-row { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-sm); }
</style>
