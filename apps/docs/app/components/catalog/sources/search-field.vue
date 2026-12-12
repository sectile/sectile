<script setup lang="ts">
import { ref } from 'vue'

const search = defineModel<{ query: string; reason: 'enter' | 'debounce' | 'clear' } | null>('search', { default: null })

const query = ref('')
</script>

<template>
  <UISearchField v-model="query" label="역 검색" placeholder="역 이름" @search="search = $event" />
</template>
