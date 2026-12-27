<script setup lang="ts">
import { ref } from 'vue'

const nodes = [
  { id: 'design', parentID: null, label: '디자인' },
  { id: 'ui', parentID: 'design', label: '제품 디자인' },
  { id: 'brand', parentID: 'design', label: '브랜드' },
]
const team = ref<string | null>(null)
</script>

<template>
  <UITreeSelect v-model="team" :nodes="nodes" label="팀 검색" />
</template>
