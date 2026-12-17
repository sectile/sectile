<script lang="ts">
export const initialTags = ['Vue', 'DOM', '접근성']
</script>

<script setup lang="ts">
import { computed } from 'vue'

const tags = defineModel<readonly string[]>('tags', { default: () => [...initialTags] })

const { reorderable = false } = defineProps<{ reorderable?: boolean }>()

const attributes = computed(() => ({
  label: '프로젝트 기술',
  placeholder: '기술 추가',
  reorderable: reorderable || undefined,
}))
</script>

<template>
  <UITagsInput v-model="tags" v-bind="attributes" />
</template>
