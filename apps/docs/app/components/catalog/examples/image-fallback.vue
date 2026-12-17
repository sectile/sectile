<script setup lang="ts">
const invalid = 'data:image/png;base64,AA=='
</script>

<template>
  <UIImage class="image" :src="invalid" alt="프로젝트 이미지" />
</template>

<style scoped>
.image {
  inline-size: 12rem;
  block-size: 8rem;
}
</style>
