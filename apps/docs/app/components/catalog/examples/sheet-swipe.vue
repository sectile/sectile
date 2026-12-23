<template>
  <UISheet side="bottom">
    <UISheetTrigger>끌어서 닫는 시트 열기</UISheetTrigger>
    <UISheetPortal>
      <UISheetOverlay />
      <UISheetContent>
        <UISheetHandle />
        <UISheetTitle>손잡이로 닫기</UISheetTitle>
        <UISheetDescription>손잡이를 화면 아래쪽으로 끌어 보세요.</UISheetDescription>
        <WireframePlaceholder block size="lg" />
        <template #actions><UISheetClose>닫기</UISheetClose></template>
      </UISheetContent>
    </UISheetPortal>
  </UISheet>
</template>
