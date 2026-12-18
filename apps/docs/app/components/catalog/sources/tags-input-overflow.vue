<script setup lang="ts">
import { shallowRef } from 'vue'

const skills = ['접근성', '디자인 시스템', '성능 최적화', '타입 안전성', '테스트 자동화', '문서화', '국제화']
const wrapped = shallowRef<readonly string[]>(skills)
const scrolled = shallowRef<readonly string[]>(skills)
</script>

<template>
  <div class="example-fields">
    <UITagsInput v-model="wrapped" label="여러 줄로 표시" placeholder="기술 추가" />
    <UITagsInput v-model="scrolled" overflow="scroll" label="한 줄에서 스크롤" placeholder="기술 추가" />
  </div>
</template>

<style scoped>
.example-fields {
  display: grid;
  gap: var(--opus-space-md);
}
</style>
