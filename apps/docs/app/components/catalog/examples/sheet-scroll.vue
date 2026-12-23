<template>
  <UISheet>
    <UISheetTrigger>긴 시트 열기</UISheetTrigger>
    <UISheetPortal>
      <UISheetOverlay />
      <UISheetContent size="lg" class="scrolling-sheet">
        <UISheetTitle>긴 본문</UISheetTitle>
        <UISheetDescription>마지막 구간까지 스크롤해 보세요.</UISheetDescription>
        <ol class="sheet-sections" role="list">
          <li v-for="section in 4" :key="section">
            구간 {{ section }}
            <WireframePlaceholder block size="lg" />
          </li>
        </ol>
        <template #actions>
          <UISheetClose as-child><UIButton variant="outline">닫기</UIButton></UISheetClose>
        </template>
      </UISheetContent>
    </UISheetPortal>
  </UISheet>
</template>

<style scoped>
.scrolling-sheet { max-block-size: min(22rem, 80dvh); }

.sheet-sections {
  display: grid;
  gap: var(--opus-space-md);
  margin: 0;
  padding: 0;
  list-style: none;
}

.sheet-sections > li { min-block-size: 8rem; }
</style>
