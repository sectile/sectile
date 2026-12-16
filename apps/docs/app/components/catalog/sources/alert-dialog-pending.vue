<script setup lang="ts">
import { useOverlay, type AsyncWork } from '@sectile/opus'
import { ref } from 'vue'

const dialog = useOverlay()

const reviewed = ref(false)

const saveReview: AsyncWork<boolean, boolean> = async (next, { signal }) => {
  // 예제에서는 저장 요청을 흉내 냅니다.
  await new Promise<void>(resolve => setTimeout(resolve, 700))
  signal.throwIfAborted()
  return next
}

// 트리거를 비활성으로 두면 창이 닫힌 뒤 돌려받을 포커스가 사라지므로, 같은 트리거로 상태를 되돌릴 수 있게 둡니다.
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
    </UIAlertDialog>
  </div>
</template>

<style scoped>
.review-row { display: flex; flex-wrap: wrap; align-items: center; gap: var(--opus-space-sm); }
</style>
