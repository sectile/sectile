<script setup lang="ts">
import { shallowRef } from 'vue'

const { overflow = 'wrap' } = defineProps<{ overflow?: 'wrap' | 'scroll' }>()

const skills = ['접근성', '디자인 시스템', '성능 최적화', '타입 안전성', '테스트 자동화', '문서화', '국제화']
const tags = shallowRef<readonly string[]>(skills)
</script>

<template>
  <UITagsInput v-model="tags" :overflow label="기술" placeholder="기술 추가" />
</template>
