<script setup lang="ts">
import { useOverlay, type AsyncWork } from '@sectile/opus'
import { ref } from 'vue'

const dialog = useOverlay()

const reviewed = ref(false)

const markReviewed: AsyncWork<void, void> = async (_input, { signal }) => {
  // 예제에서는 저장 요청을 흉내 냅니다.
  await new Promise<void>(resolve => setTimeout(resolve, 700))
  signal.throwIfAborted()
}

async function confirm() {
  const outcome = await dialog.closeAfter(markReviewed)
  if (outcome.status === 'accepted') reviewed.value = true
}
</script>

<template>
  <div class="review-row">
    <strong>릴리스 문서</strong>
    <UIBadge :tone="reviewed ? 'success' : 'neutral'">{{ reviewed ? "검토 완료" : "검토 대기" }}</UIBadge>
    <UIAlertDialog :controller="dialog">
      <UIAlertDialogTrigger :disabled="reviewed">검토 완료 처리</UIAlertDialogTrigger>
      <UIAlertDialogOverlay />
      <UIAlertDialogContent>
        <UIAlertDialogTitle>검토를 완료할까요?</UIAlertDialogTitle>
        <UIAlertDialogDescription>이 항목을 검토 완료 상태로 표시합니다.</UIAlertDialogDescription>
        <template #footer-leading><span role="status">{{ dialog.pending.value ? '저장 중' : '' }}</span></template>
        <template #actions>
          <UIAlertDialogClose as-child><UIButton size="sm" variant="outline" :disabled="dialog.pending.value">취소</UIButton></UIAlertDialogClose>
          <UIButton size="sm" :loading="dialog.pending.value" @click="confirm">완료 처리</UIButton>
        </template>
      </UIAlertDialogContent>
    </UIAlertDialog>
  </div>
</template>

<style scoped>
.review-row { display: flex; flex-wrap: wrap; align-items: center; gap: var(--opus-space-sm); }
</style>
