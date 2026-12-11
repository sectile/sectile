<template>
  <UIDialog>
    <UIDialogTrigger>긴 대화상자 열기</UIDialogTrigger>
    <UIDialogPortal>
      <UIDialogOverlay />
      <UIDialogContent class="scrolling-dialog">
        <UIDialogTitle>긴 본문</UIDialogTitle>
        <UIDialogDescription>마지막 구간까지 스크롤해 보세요.</UIDialogDescription>
        <ol class="dialog-sections" role="list">
          <li v-for="section in 4" :key="section">
            구간 {{ section }}
            <WireframePlaceholder block size="lg" />
          </li>
        </ol>
        <template #actions>
          <UIDialogClose as-child><UIButton variant="outline">닫기</UIButton></UIDialogClose>
        </template>
      </UIDialogContent>
    </UIDialogPortal>
  </UIDialog>
</template>

<style scoped>
.scrolling-dialog { max-block-size: min(32rem, calc(100dvh - 2rem)); }

.dialog-sections {
  display: grid;
  gap: var(--opus-space-md);
  margin: 0;
  padding: 0;
  list-style: none;
}

.dialog-sections > li { min-block-size: 8rem; }
</style>
