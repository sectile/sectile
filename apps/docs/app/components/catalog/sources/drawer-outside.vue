<script setup lang="ts">
const { closeOnOutside = false } = defineProps<{ closeOnOutside?: boolean }>()
</script>

<template>
  <UIDrawer side="right" :close-on-interact-outside="closeOnOutside">
    <UIDrawerTrigger>드로어 열기</UIDrawerTrigger>
    <UIDrawerPortal>
      <UIDrawerOverlay />
      <UIDrawerContent>
        <UIDrawerTitle>바깥을 눌러 닫기</UIDrawerTitle>
        <WireframePlaceholder block size="lg" />
      </UIDrawerContent>
    </UIDrawerPortal>
  </UIDrawer>
</template>
