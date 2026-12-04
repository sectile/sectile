<script setup lang="ts">
import { ref } from "vue";

const read = ref(false);
</script>

<template>
  <UISheet side="top" swipe-to-dismiss>
    <UISheetTrigger as-child><UIButton variant="outline">{{ read ? "확인한 공지 보기" : "점검 공지 보기" }}</UIButton></UISheetTrigger>
    <UISheetOverlay />
    <UISheetContent class="notice-sheet">
      <UISheetTitle>정산 화면 점검</UISheetTitle>
      <UISheetDescription>11월 24일 오전 2시부터 30분 동안 정산 내역을 조회할 수 없습니다.</UISheetDescription>
      <div class="example-actions example-actions--column-gap-md">
        <UISheetClose as-child><UIButton @click="read = true">확인했습니다</UIButton></UISheetClose>
      </div>
      <UISheetHandle />
    </UISheetContent>
  </UISheet>
</template>

<style scoped>
.notice-sheet {
  --ui-sheet-width: clamp(24rem, 55vi, 36rem);
}
</style>

<style scoped>
.example-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: var(--ui-space-sm);
}

.example-actions--column-gap-md {
  column-gap: var(--ui-space-md);
}
</style>
