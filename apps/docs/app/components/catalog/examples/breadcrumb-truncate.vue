<script setup lang="ts">
const places = [
  { label: '제주 올레길 사진 모음', to: '/components' },
  { label: '2026년 가을 여행', to: '/components' },
  { label: '성산일출봉에서 섭지코지까지' },
]
</script>

<template>
  <UIBreadcrumb :items="places" label="사진첩 위치" size="sm" truncate />
</template>
