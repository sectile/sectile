<script setup lang="ts">
const closeOnOutside = defineModel<boolean>("closeOnOutside", { default: false });
</script>

<template>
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
</template>
