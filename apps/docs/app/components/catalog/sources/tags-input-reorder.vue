<script setup lang="ts">
const stages = defineModel<readonly string[]>('stages', { default: () => ['기획', '디자인', '개발', '검수'] })
</script>

<template>
  <UITagsInput v-model="stages" reorderable label="진행 단계" placeholder="단계 추가" />
</template>
