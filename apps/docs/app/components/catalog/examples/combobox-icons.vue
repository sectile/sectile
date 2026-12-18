<script setup lang="ts">
import { FlaskConical, Server } from '@lucide/vue'
import { ref } from 'vue'

const options = [
  { value: 'production', label: '운영', icon: Server },
  { value: 'staging', label: '검증', icon: FlaskConical },
]
const environment = ref<string | null>(null)
</script>

<template>
  <UICombobox v-model="environment" :options="options" label="실행 환경" placeholder="환경 검색" />
</template>
