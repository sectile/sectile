<script setup lang="ts">
const { narrow = '36rem' } = defineProps<{ narrow?: string }>()
</script>

<template>
  <UIAppProvider :screens="{ narrow }">
    <UIPopover sheet trigger-label="배송 메모" title="배송 메모">
      <template #body>
        <UITextField label="배송 메모" placeholder="예: 문 앞에 놓아 주세요" multiline :rows="3" />
      </template>
      <template #actions="{ close }">
        <UIButton size="sm" @click="close">저장</UIButton>
      </template>
    </UIPopover>
  </UIAppProvider>
</template>
