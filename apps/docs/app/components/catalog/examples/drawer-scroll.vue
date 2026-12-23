<template>
  <UIDrawer side="right">
    <UIDrawerTrigger>긴 드로어 열기</UIDrawerTrigger>
    <UIDrawerPortal>
      <UIDrawerOverlay />
      <UIDrawerContent>
        <UIDrawerTitle>긴 본문</UIDrawerTitle>
        <UIDrawerDescription>마지막 구간까지 스크롤해 보세요.</UIDrawerDescription>
        <ol class="drawer-sections" role="list">
          <li v-for="section in 5" :key="section">
            구간 {{ section }}
            <WireframePlaceholder block size="lg" />
          </li>
        </ol>
      </UIDrawerContent>
    </UIDrawerPortal>
  </UIDrawer>
</template>

<style scoped>
.drawer-sections {
  display: grid;
  gap: var(--opus-space-md);
  margin: 0;
  padding: 0;
  list-style: none;
}

.drawer-sections > li { min-block-size: 22dvh; }
</style>
