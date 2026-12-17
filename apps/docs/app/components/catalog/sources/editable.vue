<script lang="ts">
export const initialValue = '제목 없음'
</script>

<script setup lang="ts">
import { computed } from 'vue'

const text = defineModel<string>('text', { default: initialValue })

const { readonly = false, submitOnBlur = false } = defineProps<{ readonly?: boolean; submitOnBlur?: boolean }>()

const attributes = computed(() => ({
  label: '이름',
  placeholder: '이름 입력',
  readonly: readonly || undefined,
  submitOnBlur: submitOnBlur || undefined,
}))
</script>

<template>
  <p>이름 <UIEditable v-model="text" v-bind="attributes" /></p>
</template>
