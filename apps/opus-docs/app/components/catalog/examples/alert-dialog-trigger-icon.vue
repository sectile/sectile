<script setup lang="ts">
import { Archive } from "@lucide/vue";
import { ref } from "vue";

const archived = ref(false);

function changeArchiveState(close: () => void) {
  archived.value = !archived.value;
  close();
}
</script>

<template>
  <div class="document-row">
    <strong>월간 보고서</strong>
    <UIBadge>{{ archived ? "보관됨" : "활성" }}</UIBadge>
    <UIAlertDialog
      :trigger-label="archived ? '보관 해제' : '보관'"
      :trigger-icon="Archive"
      :title="archived ? '보고서를 보관 해제할까요?' : '보고서를 보관할까요?'"
      :description="archived ? '보고서가 활성 목록으로 돌아갑니다.' : '보고서를 보관함으로 옮깁니다.'"
    >
      <template #actions="{ close }">
        <UIButton variant="outline" @click="close()">취소</UIButton>
        <UIButton @click="changeArchiveState(close)">확인</UIButton>
      </template>
    </UIAlertDialog>
  </div>
</template>

<style scoped>
.document-row { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-sm); }
</style>
