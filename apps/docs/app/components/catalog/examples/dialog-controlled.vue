<script setup lang="ts">
import { useOverlay } from '@sectile/opus'

const dialog = useOverlay()
const open = dialog.bind(() => undefined)
</script>

<template>
  <div class="dialog-triggers">
    <UIButton variant="outline" aria-haspopup="dialog" :action="open">첫 번째 버튼으로 열기</UIButton>
    <UIButton variant="outline" aria-haspopup="dialog" :action="open">두 번째 버튼으로 열기</UIButton>
  </div>
  <UIDialog :controller="dialog">
    <UIDialogPortal>
      <UIDialogOverlay />
      <UIDialogContent>
        <UIDialogTitle>외부에서 연 대화상자</UIDialogTitle>
        <WireframePlaceholder block size="lg" />
      </UIDialogContent>
    </UIDialogPortal>
  </UIDialog>
</template>

<style scoped>
.dialog-triggers {
  display: flex;
  flex-wrap: wrap;
  gap: var(--opus-space-sm);
}

</style>
