<script setup lang="ts">
const portal = defineModel<boolean>('portal', { default: true })
</script>

<template>
  <div class="portal-boundary">
    <p class="portal-caption">
      {{ portal ? '포털 켜짐: 창이 페이지 전체 위에 표시됩니다.' : '포털 꺼짐: 창이 이 상자 안에 렌더링되어 상자 밖으로 나가지 못합니다.' }}
    </p>
    <UIAlertDialog>
      <UIAlertDialogTrigger>확인 창 열기</UIAlertDialogTrigger>
      <UIAlertDialogPortal :disabled="!portal">
        <UIAlertDialogOverlay />
        <UIAlertDialogContent>
          <UIAlertDialogTitle>이대로 계속할까요?</UIAlertDialogTitle>
          <UIAlertDialogDescription>확인 또는 취소를 선택해 창을 닫습니다.</UIAlertDialogDescription>
          <WireframePlaceholder block size="sm" />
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
  display: grid;
  place-items: center;
  gap: var(--opus-space-sm);
  align-content: center;
  inline-size: min(100%, 32rem);
  min-block-size: 18rem;
  padding: var(--opus-space-md);
  border: 1px dashed var(--opus-color-border);
  border-radius: var(--opus-control-radius);
}

.portal-caption {
  margin: 0;
  color: var(--opus-color-text-muted);
  font-size: 0.875rem;
  text-align: center;
}
</style>
