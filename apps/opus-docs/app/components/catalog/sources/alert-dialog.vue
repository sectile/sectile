<script setup lang="ts">
import { CircleAlert } from "@lucide/vue";

const count = defineModel<number>("count", { default: 0 });

function accept(close: () => void) {
  count.value++;
  close();
}
</script>

<template>
  <UIAlertDialog
    trigger-label="확인창 열기"
    :trigger-icon="CircleAlert"
    title="횟수를 늘릴까요?"
    description="확인하면 횟수가 1 늘어납니다."
  >
    <template #actions="{ close }">
      <UIButton variant="outline" @click="close()">취소</UIButton>
      <UIButton @click="accept(close)">확인</UIButton>
    </template>
  </UIAlertDialog>
</template>
