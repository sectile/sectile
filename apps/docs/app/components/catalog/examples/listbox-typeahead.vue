<script setup lang="ts">
import { ref } from 'vue'

const options = [
  { value: 'production', label: '운영 (Production)' },
  { value: 'staging', label: '검증 (Staging)' },
  { value: 'development', label: '개발 (Development)' },
]

const selected = ref<string | null>('production')
</script>

<template>
  <UIListbox v-model="selected" :options="options" :text-value="id => id" label="실행 환경" />
</template>
