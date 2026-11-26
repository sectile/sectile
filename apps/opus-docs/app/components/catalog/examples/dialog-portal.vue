<script setup lang="ts">
import { ref } from "vue";

const usePortal = ref(true);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="usePortal" variant="outline" size="sm" label="페이지 포털 사용" />
    </template>
    <div class="attachment-example">
      <div class="attachment-card">
        <strong>11월 정산 보고서</strong>
        <UIDialog>
          <UIDialogTrigger>지급 확인서 미리보기</UIDialogTrigger>
          <UIDialogPortal :disabled="!usePortal">
            <UIDialogOverlay />
            <UIDialogContent class="attachment-dialog">
              <UIDialogTitle>11월 지급 확인서</UIDialogTitle>
              <UIDialogDescription>온라인 스토어 정산 번호 ST-1107</UIDialogDescription>
              <p>12월 5일에 <strong>₩2,480,000</strong> 지급 예정</p>
              <UIDialogClose as-child><UIButton variant="outline">미리보기 닫기</UIButton></UIDialogClose>
            </UIDialogContent>
          </UIDialogPortal>
        </UIDialog>
      </div>
    </div>
  </PlaygroundExample>
</template>

<style scoped>
.attachment-example { inline-size: min(100%, 22rem); display: grid; gap: var(--ui-space-sm); }
.attachment-card {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: var(--ui-space-sm);
  contain: paint;
  min-block-size: 9rem;
  padding: var(--ui-space-md);
  border: 1px solid var(--ui-color-divider);
  border-radius: var(--ui-control-radius);
  background: var(--ui-color-surface-muted);
}
.attachment-dialog { text-align: center; }
</style>
