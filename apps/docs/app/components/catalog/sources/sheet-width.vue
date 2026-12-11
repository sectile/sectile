<script setup lang="ts">
const block = defineModel<boolean>('block', { default: true })
</script>

<template>
  <UISheet>
    <UISheetTrigger>너비 비교용 시트 열기</UISheetTrigger>
    <UISheetPortal>
      <UISheetOverlay />
      <UISheetContent class="width-sheet" :block="block">
        <UISheetTitle>{{ block ? "전체 너비" : "지정한 너비" }}</UISheetTitle>
        <UISheetDescription>{{ block ? "시트가 화면을 가로로 채웁니다." : "30rem까지 넓어지고, 더 좁은 화면에서는 가용 너비에 맞춥니다." }}</UISheetDescription>
        <WireframePlaceholder block size="lg" />
        <template #actions>
          <UISheetClose as-child><UIButton variant="outline">닫기</UIButton></UISheetClose>
        </template>
      </UISheetContent>
    </UISheetPortal>
  </UISheet>
</template>

<style scoped>
.width-sheet {
  --opus-sheet-width: 30rem;
}
</style>
