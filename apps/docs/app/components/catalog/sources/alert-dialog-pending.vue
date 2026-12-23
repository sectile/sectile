<script setup lang="ts">
import { useOverlay } from '@sectile/opus'
import { ref } from 'vue'

// Connect the request that stores the review state; it resolves with the saved state.
const { saveReview } = defineProps<{
  saveReview: (reviewed: boolean, context: { signal: AbortSignal }) => Promise<boolean>
}>()

const dialog = useOverlay()

const reviewed = ref(false)

// A disabled trigger could not take focus back after the dialog closes, so the same trigger reverts the state.
async function confirm() {
  const outcome = await dialog.closeAfter(saveReview, !reviewed.value)
  if (outcome.status === 'accepted') reviewed.value = outcome.data
}
</script>

<template>
  <div class="review-row">
    <strong>릴리스 문서</strong>
    <UIBadge :tone="reviewed ? 'success' : 'neutral'">{{ reviewed ? "검토 완료" : "검토 대기" }}</UIBadge>
    <UIAlertDialog :controller="dialog">
      <UIAlertDialogTrigger>{{ reviewed ? "검토 취소" : "검토 완료 처리" }}</UIAlertDialogTrigger>
      <UIAlertDialogPortal>
        <UIAlertDialogOverlay />
        <UIAlertDialogContent>
          <UIAlertDialogTitle>{{ reviewed ? "검토를 취소할까요?" : "검토를 완료할까요?" }}</UIAlertDialogTitle>
          <UIAlertDialogDescription>{{ reviewed ? "이 항목을 검토 대기 상태로 되돌립니다." : "이 항목을 검토 완료 상태로 표시합니다." }}</UIAlertDialogDescription>
          <template #footer-leading><span role="status">{{ dialog.pending.value ? '저장 중' : '' }}</span></template>
          <template #actions>
            <UIAlertDialogClose as-child><UIButton size="sm" variant="outline" :disabled="dialog.pending.value">취소</UIButton></UIAlertDialogClose>
            <UIButton size="sm" :loading="dialog.pending.value" @click="confirm">{{ reviewed ? "취소 처리" : "완료 처리" }}</UIButton>
          </template>
        </UIAlertDialogContent>
      </UIAlertDialogPortal>
    </UIAlertDialog>
  </div>
</template>

<style scoped>
.review-row { display: flex; flex-wrap: wrap; align-items: center; gap: var(--opus-space-sm); }
</style>
