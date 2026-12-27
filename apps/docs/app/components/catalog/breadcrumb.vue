<script setup lang="ts">
import { Home } from '@lucide/vue'

const places = [
  { label: '홈', to: '/', icon: Home },
  { label: '식물', to: '/components' },
  { label: '실내 식물', to: '/components' },
  { label: '몬스테라' },
]
</script>

<template>
  <UIBreadcrumb :items="places" />
</template>
