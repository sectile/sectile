<script setup lang="ts">
const invalid = 'data:image/png;base64,AA=='
</script>

<template>
  <UIImage :src="invalid" alt="프로젝트 이미지" :width="192" :height="128" />
</template>
