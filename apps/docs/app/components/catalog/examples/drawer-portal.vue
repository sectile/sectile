<template>
  <div class="portal-boundary">
    <UIDrawer side="left">
      <UIDrawerTrigger>드로어 열기</UIDrawerTrigger>
      <UIDrawerPortal>
        <UIDrawerOverlay />
        <UIDrawerContent>
          <UIDrawerTitle>포털에 표시할 드로어</UIDrawerTitle>
          <WireframePlaceholder block size="lg" />
        </UIDrawerContent>
      </UIDrawerPortal>
    </UIDrawer>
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
