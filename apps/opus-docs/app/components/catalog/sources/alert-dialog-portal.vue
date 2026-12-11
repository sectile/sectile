<script setup lang="ts">
const portal = defineModel<boolean>('portal', { default: true })
</script>

<template>
  <div class="portal-boundary">
    <UIAlertDialog>
      <UIAlertDialogTrigger>확인 창 열기</UIAlertDialogTrigger>
      <UIAlertDialogPortal :disabled="!portal">
        <UIAlertDialogOverlay />
        <UIAlertDialogContent>
          <UIAlertDialogTitle>이대로 계속할까요?</UIAlertDialogTitle>
          <UIAlertDialogDescription>확인 또는 취소를 선택해 창을 닫습니다.</UIAlertDialogDescription>
          <WireframePlaceholder block size="lg" />
          <template #actions>
            <UIAlertDialogClose as-child><UIButton size="sm" variant="outline">취소</UIButton></UIAlertDialogClose>
            <UIAlertDialogClose as-child><UIButton size="sm">확인</UIButton></UIAlertDialogClose>
          </template>
        </UIAlertDialogContent>
      </UIAlertDialogPortal>
    </UIAlertDialog>
  </div>
</template>

<style scoped>
.portal-boundary {
  contain: paint;
  padding: var(--opus-space-md);
  border: 1px dashed var(--opus-color-border);
  border-radius: var(--opus-control-radius);
}
</style>
