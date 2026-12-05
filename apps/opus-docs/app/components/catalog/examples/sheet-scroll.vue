<template>
  <UISheet>
    <UISheetTrigger>긴 시트 열기</UISheetTrigger>
    <UISheetOverlay />
    <UISheetContent size="lg" class="scrolling-sheet">
      <UISheetTitle>긴 본문</UISheetTitle>
      <UISheetDescription>목록 끝까지 스크롤해 보세요.</UISheetDescription>
      <ul class="sheet-items">
        <li v-for="item in 16" :key="item">항목 {{ item }}</li>
      </ul>
      <template #actions>
        <UISheetClose as-child><UIButton variant="outline">닫기</UIButton></UISheetClose>
      </template>
    </UISheetContent>
  </UISheet>
</template>

<style scoped>
.scrolling-sheet { max-block-size: min(22rem, 80dvh); }

.sheet-items {
  display: grid;
  gap: var(--ui-space-xs);
  margin: 0;
  padding-inline-start: var(--ui-space-lg);
}
</style>
