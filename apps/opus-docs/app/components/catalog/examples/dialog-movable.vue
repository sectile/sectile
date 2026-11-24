<script setup lang="ts">
const props = defineProps<{ id: string; title: string }>();
</script>

<template>
  <PlaygroundExample v-bind="props">
    <UIDialog movable title="비교 메모" trigger-label="이동 가능한 메모 열기">
      <template #body>
        <p>이동 버튼을 끌거나, 눌러서 방향 버튼을 엽니다.</p>
        <UIInput label="비교 메모" />
      </template>
      <template #actions="{ close }">
        <UIButton @click="close()">확인</UIButton>
      </template>
    </UIDialog>
  </PlaygroundExample>
</template>
