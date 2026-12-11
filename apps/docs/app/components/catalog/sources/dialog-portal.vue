<script setup lang="ts">
const usePortal = defineModel<boolean>('usePortal', { default: true })
</script>

<template>
  <div class="portal-boundary">
    <UIDialog>
      <UIDialogTrigger>대화상자 열기</UIDialogTrigger>
      <UIDialogPortal :disabled="!usePortal">
        <UIDialogOverlay />
        <UIDialogContent>
          <UIDialogTitle>포털에 표시할 대화상자</UIDialogTitle>
          <WireframePlaceholder block size="lg" />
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
  inline-size: min(100%, 22rem);
  min-block-size: 9rem;
  padding: var(--opus-space-md);
  border: 1px solid var(--opus-color-divider);
  border-radius: var(--opus-control-radius);
  background: var(--opus-color-surface-muted);
}
</style>
