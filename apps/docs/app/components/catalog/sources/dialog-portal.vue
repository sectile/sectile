<script setup lang="ts">
const usePortal = defineModel<boolean>('usePortal', { default: true })
</script>

<template>
  <div class="portal-boundary">
    <p class="portal-caption">
      {{ usePortal ? '포털 켜짐: 창이 페이지 전체 위에 표시됩니다.' : '포털 꺼짐: 창이 이 상자 안에 렌더링되어 상자 밖으로 나가지 못합니다.' }}
    </p>
    <UIDialog>
      <UIDialogTrigger>대화상자 열기</UIDialogTrigger>
      <UIDialogPortal :disabled="!usePortal">
        <UIDialogOverlay />
        <UIDialogContent>
          <UIDialogTitle>포털에 표시할 대화상자</UIDialogTitle>
          <WireframePlaceholder block size="sm" />
        </UIDialogContent>
      </UIDialogPortal>
    </UIDialog>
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
  border: 1px solid var(--opus-color-divider);
  border-radius: var(--opus-control-radius);
  background: var(--opus-color-surface-muted);
}

.portal-caption {
  margin: 0;
  color: var(--opus-color-text-muted);
  font-size: 0.875rem;
  text-align: center;
}
</style>
