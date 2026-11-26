<script setup lang="ts">
import { ref } from "vue";

const closeOnOutside = ref(false);
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <template #header>
      <UISwitch v-model="closeOnOutside" variant="outline" size="sm" label="바깥 클릭으로 닫기" />
    </template>
    <UIDrawer side="right" :close-on-interact-outside="closeOnOutside">
      <UIDrawerTrigger>정산 안내 열기</UIDrawerTrigger>
      <UIDrawerPortal>
        <UIDrawerOverlay />
        <UIDrawerContent>
          <UIDrawerTitle>11월 정산 안내</UIDrawerTitle>
          <UIDrawerDescription>11월 30일까지 지급이 완료된 거래는 12월 5일에 정산됩니다.</UIDrawerDescription>
        </UIDrawerContent>
      </UIDrawerPortal>
    </UIDrawer>
  </PlaygroundExample>
</template>
